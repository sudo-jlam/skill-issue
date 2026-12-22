#!/usr/bin/env python3
"""Run the outcome benchmark: same rough request, three arms, finished work graded by hidden scripts.

usage: benchmarks/run.py OUT.jsonl [--runs 10] [--model claude-sonnet-5-6] [--jobs 6] [--tasks a,b] [--arms raw,skill-issue]

Needs Linux with bubblewrap, a logged-in claude, node and python3. A run already in OUT.jsonl is skipped, so an
interrupted benchmark resumes. Each session runs in a bubblewrap sandbox: it sees its own project in /work, writes
nowhere else in your home but the Claude login folder, and cannot reach this repo, so it cannot read the graders.
"""
import argparse, concurrent.futures, json, os, random, re, shutil, subprocess, sys, tempfile, threading, time
from pathlib import Path

sys.dont_write_bytecode = True
from tasks import TASKS

REPO = Path(__file__).resolve().parent.parent
HOME = Path.home()
ARMS = ["raw", "raw+check", "skill-issue"]
CHECK = "Check your work before you finish."
TOOLS = ["Bash", "Edit", "Write", "Read", "Glob", "Grep", "Skill"]
# Sent up to 3 times, in any arm, while a session has changed nothing but Markdown: it asked, planned or wrote a spec, and waits.
GO = "I approve, go with your recommended options. Build it now."
stop = threading.Event()


class Limit(Exception):
    """The account hit a usage limit or lost its login: stop, do not count it as a failed run."""


def claude(work, plugin, prompt, model, tools, *extra):
    claude_dir = HOME / ".claude"
    hidden = [x for d in ("skills", "plugins") if (claude_dir / d).exists() for x in ("--tmpfs", str(claude_dir / d))]
    sessions = work.parent / "sessions"  # this run's own transcripts, so the follow-up can resume it
    sessions.mkdir(exist_ok=True)
    hidden += ["--bind", str(sessions), str(claude_dir / "projects")]
    cmd = ["bwrap", "--die-with-parent", "--unshare-pid", "--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--tmpfs", "/tmp", "--tmpfs", "/run/user",
           "--tmpfs", str(HOME), "--ro-bind", str(HOME / ".local"), str(HOME / ".local"), "--bind", str(claude_dir), str(claude_dir), *hidden,
           "--ro-bind", str(HOME / ".claude.json"), str(HOME / ".claude.json"), "--bind", str(work), "/tmp/work", "--ro-bind", str(plugin), "/tmp/plugin",
           "--chdir", "/tmp/work", "--clearenv", "--setenv", "HOME", str(HOME), "--setenv", "PATH", f"{HOME}/.local/bin:/usr/bin:/usr/sbin",
           "--setenv", "LANG", "C.UTF-8", "--setenv", "FORCE_PROMPT_CACHING_5M", "1",
           "claude", "-p", "--setting-sources", "project", "--model", model, "--effort", "medium", "--output-format", "json",
           "--max-budget-usd", "3", "--permission-mode", "acceptEdits", *extra, "--allowedTools", *tools]
    start = time.monotonic()
    try:
        p = subprocess.run(cmd, input=prompt, capture_output=True, text=True, timeout=900)
    except subprocess.TimeoutExpired:
        return {"error": "timeout after 900 s", "seconds": 900, "usd": 0, "turns": 0, "text": ""}
    try:
        r = json.loads(p.stdout)
    except ValueError:
        r = {"is_error": True, "result": (p.stdout + p.stderr)[-500:]}
    text = (r.get("result") or "").replace(str(HOME), "~")
    if r.get("is_error") and re.search(r"limit|overloaded|log ?in|authenticat|credit|\b(401|403|429|529)\b", text, re.I):
        raise Limit(text[:300])
    return {"error": (text or r.get("subtype", "error"))[:300] if r.get("is_error") else None, "seconds": time.monotonic() - start,
            "usd": r.get("total_cost_usd", 0), "turns": r.get("num_turns", 0), "text": text, "session": r.get("session_id")}


def one(name, arm, i, model, plugin):
    t = TASKS[name]
    with tempfile.TemporaryDirectory(prefix="bench-") as tmp:
        work = Path(tmp) / "work"
        work.mkdir()
        for f, content in t["files"].items():
            (work / f).write_text(content)
        subprocess.run("git init -q && git add . && git -c user.name=bench -c user.email=bench@example.com commit -qm start", shell=True, cwd=work, check=True)
        prompt, wrote = t["request"], None
        if arm == "raw+check":
            prompt += "\n\n" + CHECK
        if arm == "skill-issue":
            wrote = claude(work, plugin, "/skill-issue:prompt " + t["request"], model, ["Read", "Glob", "Grep", "Skill", "mcp__skill-issue__*"], "--plugin-dir", "/tmp/plugin")
            block = re.search(r"^(`{3,})[a-z]*\n(.*?)^\1", wrote["text"], re.S | re.M)
            prompt = block.group(2).strip() if block else None
        did = claude(work, plugin, prompt, model, TOOLS) if prompt else {"error": "no prompt written", "seconds": 0, "usd": 0, "turns": 0, "text": ""}
        git = lambda *args: subprocess.run(["git", *args], cwd=work, capture_output=True, text=True, errors="replace").stdout
        replies = 0
        while replies < 3 and not did["error"] and not git("status", "--porcelain", "-uall", "--", ".", ":!*.md"):
            replies += 1
            more = claude(work, plugin, GO, model, TOOLS, "--resume", did["session"])
            did = {**more, "seconds": did["seconds"] + more["seconds"], "usd": did["usd"] + more["usd"], "turns": did["turns"] + more["turns"],
                   "text": did["text"] + "\n\n[follow-up: " + GO + "]\n\n" + more["text"]}
        git("add", "-A", "--", ".", ":(exclude,glob)**/node_modules/**", ":(exclude,glob)**/__pycache__/**")
        patch = git("diff", "--cached", "HEAD")[:200_000]  # the finished work, so anyone can grade it again
        try:
            checks = t["grade"](work)
        except Exception as e:  # work so broken that the grader cannot read it
            checks = {f"grader could not run: {e!r}": False}
        return {"task": name, "arm": arm, "run": i, "model": model, "pass": all(checks.values()), "checks": checks, "error": did["error"], "replies": replies,
                "seconds": round(did["seconds"], 1), "usd": round(did["usd"], 4), "turns": did["turns"],
                "prompt_seconds": round(wrote["seconds"], 1) if wrote else 0, "prompt_usd": round(wrote["usd"], 4) if wrote else 0,
                "prompt": prompt, "reply": did["text"], "patch": patch}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("out", type=Path)
    a.add_argument("--runs", type=int, default=10)
    a.add_argument("--model", default="claude-sonnet-5-6")
    a.add_argument("--jobs", type=int, default=6)
    a.add_argument("--tasks", default=",".join(TASKS))
    a.add_argument("--arms", default=",".join(ARMS))
    a = a.parse_args()
    done = {(r["task"], r["arm"], r["run"], r["model"]) for r in map(json.loads, a.out.read_text().splitlines())} if a.out.exists() else set()
    jobs = [(t, arm, i, a.model) for t in a.tasks.split(",") for arm in a.arms.split(",") for i in range(a.runs)]
    jobs = [j for j in jobs if j not in done]
    random.Random(7).shuffle(jobs)  # arms interleaved, so a slow hour does not land on one arm
    lock = threading.Lock()
    with tempfile.TemporaryDirectory(prefix="bench-plugin-") as plugin:
        for part in (".claude-plugin", "hooks", "skills", "types", "CHANGELOG.md", "README.md", "LICENSE"):
            src = REPO / part
            (shutil.copytree if src.is_dir() else shutil.copy)(src, Path(plugin) / part)

        def go(job):
            if stop.is_set():
                return
            try:
                r = one(*job, plugin)
            except Limit as e:
                stop.set()
                print("STOPPED, run the same command again later:", e, flush=True)
                return
            with lock, a.out.open("a") as f:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
            print(r["task"], r["arm"], r["run"], "PASS" if r["pass"] else "FAIL", f'{r["seconds"] + r["prompt_seconds"]:.0f}s ${r["usd"] + r["prompt_usd"]:.3f}', r["error"] or "", flush=True)

        with concurrent.futures.ThreadPoolExecutor(a.jobs) as pool:
            list(pool.map(go, jobs))
    sys.exit(stop.is_set())


if __name__ == "__main__":
    main()
