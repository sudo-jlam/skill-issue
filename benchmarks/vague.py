#!/usr/bin/env python3
"""Series 2: vague requests on an existing app, with a simulated owner who answers questions.

usage: benchmarks/vague.py OUT.jsonl [--runs 10] [--model claude-sonnet-5-6] [--jobs 6] [--tasks a,b] [--arms raw,skill-issue]
       benchmarks/vague.py OUT.jsonl --arms skill-issue@old,skill-issue@new --plugin old=v0.9.1 --plugin new=/path/to/plugin
       benchmarks/vague.py OUT.jsonl --report
       benchmarks/vague.py OUT.jsonl --regrade      (grades every kept patch again, after a grader was fixed)
       benchmarks/vague.py --prove          (each grader fails the untouched app and passes the reference solution)

Same sandbox and rules as run.py. In every arm the session has the AskUserQuestion tool. The owner is another model
that knows the facts of the task and gives one only when asked, so an arm gets the facts by asking for them.
"""
import argparse, concurrent.futures, importlib, json, os, random, re, shutil, signal, statistics, subprocess, sys, tempfile, threading, time
from collections import defaultdict
from pathlib import Path

sys.dont_write_bytecode = True
from run import HOME, REPO, TOOLS, Limit, stop

# Series 3 (--set rental), 4 (--set bakery), 5 (--set bikes) and 6 (--set windows): each written by a session that never saw the changes to the skill, opened after they were committed.
SETS = {"studio": ("vague_tasks", "yoga studio"), "rental": ("holdout_tasks", "tool and equipment rental shop"), "bakery": ("bakery_tasks", "neighbourhood bakery"), "bikes": ("bikes_tasks", "bicycle repair shop"), "windows": ("windows_tasks", "window cleaning business")}


def use(name):
    global APP, SOLUTION, TASKS, BUSINESS
    module, BUSINESS = importlib.import_module(SETS[name][0]), SETS[name][1]
    APP, SOLUTION, TASKS = module.APP, module.SOLUTION, module.TASKS


use("studio")

ARMS = ["raw", "raw+ask", "skill-issue"]
IGNORED = "__pycache__/\nstudio.json\nrental.json\nbakery.json\nbikes.json\nrounds.json\n/.claude/\n"
# Run only when --arms names it
QUICK = "skill-issue-quick"
ASK = "Ask me questions first if anything is unclear."
LIMIT = re.compile(r"limit|overloaded|log ?in|authenticat|credit|\b(401|403|429|529)\b", re.I)
OWNER = """You play {who} who asked an AI coding assistant for this: "{request}"

What you have in mind. You have no other wishes:
{facts}

The assistant now writes to you. Rules:
- Answer only what it asks. When a question touches one of your facts, give that fact, in your own words, exact numbers included.
- Never volunteer a fact it did not ask about, and never hint that there is more. One question gets the one fact it is about, not the others.
- Keep the exact meaning of a fact when you reword it.
- When a proposal or an assumption contradicts one of your facts, correct it. When it is about something you have no fact on, say "your call".
- When it asks for approval, approve, with the corrections above if any.
- You are not technical. One or two short sentences per answer.

{shape}"""


def private(text):
    """Results are public: take out the account and the user name of whoever runs this."""
    email = json.loads((HOME / ".claude.json").read_text()).get("oauthAccount", {}).get("emailAddress", "")
    for secret in (email, email.split("@")[0], HOME.name):
        if secret:
            text = re.sub(re.escape(secret), "user", text, flags=re.I)
    return re.sub(r"\b(192\.168|10\.\d+|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+\b", "192.168.0.2", text)


def owner(task, message, questions, notes):
    """Answers as the owner. questions: list of texts, or None for a plain reply."""
    shape = (f"Reply with a JSON array of strings only, one answer per question, in order: {len(questions)} in all." if questions else "Reply with your message only." + task.get("reply", ""))
    system = OWNER.format(who=task.get("who") or f"the owner of a small {BUSINESS}", request=task["request"], facts=task["facts"].strip(), shape=shape)
    text = ""
    for i in range(5):
        time.sleep(5 * i)
        with tempfile.TemporaryDirectory() as tmp:
            p = subprocess.run(["claude", "-p", "--setting-sources", "project", "--model", "claude-sonnet-5-6", "--effort", "low", "--tools", "",
                                "--no-session-persistence", "--output-format", "json", "--system-prompt", system], cwd=tmp, input=message, capture_output=True, text=True, timeout=180)
        try:
            r = json.loads(p.stdout)
        except ValueError:
            continue
        if r.get("is_error"):
            if LIMIT.search(str(r.get("result"))):
                raise Limit(str(r["result"])[:300])
            continue
        text = r["result"].strip()
        if not questions:
            notes.append({"asked": message[-4000:], "answered": text})
            return text
        try:
            answers = [str(a) for a in json.loads(text[text.index("["):text.rindex("]") + 1])]
        except ValueError:
            continue
        if len(questions) == 1:
            answers = [" ".join(answers)]
        if len(answers) == len(questions):
            notes.append({"asked": questions, "answered": answers})
            return answers
    raise RuntimeError("the simulated owner gave no usable answer: " + (text or p.stdout + p.stderr)[-200:])


def session(work, plugin, task, prompt, model, tools, notes, waiting, *extra, box=None, budget=5, limit=1800, most=4, press=None, saw=None):
    """One interactive session. waiting(text) says whether a finished turn needs an answer from the owner, `most` times at most.

    projects.py passes the rest. box: the command that opens its own sandbox; the session is then kept on disk and any tool
    is allowed. press(): what a button of the plugin sends after a finished turn, or None. saw(message, seconds): called
    with every message, in or out, and the time without the owner's."""
    claude_dir = HOME / ".claude"
    hidden = [x for d in ("projects", "skills", "plugins") if (claude_dir / d).exists() for x in ("--tmpfs", str(claude_dir / d))]
    cmd = ["bwrap", "--die-with-parent", "--unshare-pid", "--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--bind", str(work.parent), "/tmp", "--tmpfs", "/run/user",
           "--tmpfs", str(HOME), "--ro-bind", str(HOME / ".local"), str(HOME / ".local"), "--bind", str(claude_dir), str(claude_dir), *hidden,
           "--ro-bind", str(HOME / ".claude.json"), str(HOME / ".claude.json"), "--ro-bind", str(plugin), "/tmp/plugin",
           "--chdir", "/tmp/work", "--clearenv", "--setenv", "HOME", str(HOME), "--setenv", "PATH", f"{HOME}/.local/bin:/usr/bin:/usr/sbin",
           "--setenv", "LANG", "C.UTF-8", "--setenv", "FORCE_PROMPT_CACHING_5M", "1"]
    cmd = [*(box or cmd), "claude", "-p", "--setting-sources", "project", "--model", model, "--effort", "medium", "--input-format", "stream-json", "--output-format", "stream-json",
           "--verbose", "--permission-prompt-tool", "stdio", *([] if box else ["--no-session-persistence"]), "--max-budget-usd", str(budget), "--permission-mode", "acceptEdits", *extra,
           "--allowedTools", *tools]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, start_new_session=True)
    late = []
    # The whole group: what opened the sandbox can end without taking the session with it
    kill = lambda: p.poll() is None and os.killpg(p.pid, signal.SIGKILL)
    timer = threading.Timer(limit, lambda: (late.append(1), kill()))
    timer.start()
    start, owner_time, usd, turns, texts, error, ident, agents = time.monotonic(), 0.0, 0.0, 0, [], "ended without a result", None, set()
    note = lambda m: saw and saw(m, time.monotonic() - start - owner_time)

    def send(o):
        note({"sent": o})
        p.stdin.write(json.dumps(o) + "\n")
        p.stdin.flush()

    def say(text):
        send({"type": "user", "message": {"role": "user", "content": text}})

    def ask(message, questions=None):
        nonlocal owner_time
        t = time.monotonic()
        try:
            return owner(task, message, questions, notes)
        finally:
            owner_time += time.monotonic() - t

    try:
        say(prompt)
        replies, spoken = 0, []  # spoken: what the assistant wrote since the owner last answered
        for line in p.stdout:
            try:
                m = json.loads(line)
            except ValueError:
                continue
            note(m)
            ident = m.get("session_id") or ident
            # Agents left running when a turn ends: their report starts another turn by itself
            if m.get("subtype") == "task_started" and m.get("task_type") == "local_agent":
                agents.add(m.get("task_id"))
            elif m.get("subtype") == "task_notification":
                agents.discard(m.get("task_id"))
            if m["type"] == "assistant" and not m.get("parent_tool_use_id"):
                spoken += [b["text"] for b in m["message"]["content"] if b["type"] == "text"]
            if m["type"] == "control_request":
                req, answer = m["request"], {"behavior": "deny", "message": "Not allowed in this session."}
                if box:
                    answer = {"behavior": "allow", "updatedInput": req.get("input", {})}
                if req.get("tool_name") == "AskUserQuestion":
                    qs = req["input"]["questions"]
                    shown = "\n\n".join(q["question"] + "\n" + "\n".join(f"- {o['label']}: {o.get('description', '')}" for o in q["options"]) for q in qs)
                    said = ask(("\n\n".join(spoken) + "\n\n" if spoken else "") + shown if box else (texts[-1] + "\n\n" if texts else "") + shown, [q["question"] for q in qs])
                    spoken.clear()
                    answer = {"behavior": "allow", "updatedInput": {**req["input"], "answers": {q["question"]: a for q, a in zip(qs, said)}}}
                send({"type": "control_response", "response": {"subtype": "success", "request_id": m["request_id"], "response": answer}})
            elif m["type"] == "result":
                text = (m.get("result") or "").replace(str(HOME), "~")
                usd, turns = m.get("total_cost_usd", usd), turns + m.get("num_turns", 0)
                if m.get("is_error"):
                    if LIMIT.search(text):
                        raise Limit(text[:300])
                    error = (text or m.get("subtype", "error"))[:300]
                    break
                texts.append(text)
                spoken.clear()
                error = None
                pressed = press and press()
                if pressed:
                    error = "ended without a result"
                    say(pressed)
                elif agents:
                    error = "ended without a result"
                elif replies < most and waiting(text):
                    replies += 1
                    error = "ended without a result"
                    say(ask(text))
                else:
                    break
    except BrokenPipeError:
        pass
    finally:
        took = time.monotonic() - start - owner_time
        timer.cancel()
        # The end of its input ends the session, so that its transcript is whole
        last = threading.Timer(10, kill)
        last.start()
        try:
            p.stdin.close()
        except OSError:
            pass
        p.stdout.read()
        last.cancel(), kill()
        p.wait()
    if late:
        error = f"stopped after {limit} s"
    return {"session": ident, "error": error, "seconds": took, "usd": usd, "turns": turns, "text": "\n\n---\n\n".join(texts)}


def code(folder):
    return {p.relative_to(folder): p.read_bytes() for p in folder.rglob("*.py") if not {".git", ".claude"} & set(p.relative_to(folder).parts)}


def git_in(work, *args):
    return subprocess.run(["git", *args], cwd=work, capture_output=True, text=True, errors="replace").stdout


def delivered(work):
    """The folder that holds the changed code: the project, or a git worktree of it. None when neither changed."""
    paths = [Path(l[9:]) for l in git_in(work, "worktree", "list", "--porcelain").splitlines() if l.startswith("worktree /tmp/")]
    folders = [work] + [work.parent / p.relative_to("/tmp") for p in paths]  # the session sees work.parent as /tmp
    return next((f for f in folders if f.is_dir() and code(f) != code(APP)), None)


def collect(work, start):
    """Like an owner who merges the finished work: a branch nobody checked out counts too."""
    folder = delivered(work)
    if not folder:
        tips = git_in(work, "for-each-ref", "--sort=-committerdate", "--format=%(objectname)", "refs/heads").split()
        tip = next((t for t in tips if t != start), None)
        if tip:
            git_in(work, "checkout", "-q", "--detach", tip)
    return folder or work


def one(name, arm, i, model, plugin):
    task, notes = TASKS[name], []
    with tempfile.TemporaryDirectory(prefix="bench-") as tmp:
        work = Path(tmp) / "work"
        shutil.copytree(APP, work, ignore=shutil.ignore_patterns("__pycache__"))
        git = lambda *args: git_in(work, *args)
        (work / ".gitignore").write_text(IGNORED)
        git("init", "-q"), git("config", "user.name", "bench"), git("config", "user.email", "bench@example.com")
        git("add", "."), git("commit", "-qm", "start")
        start = git("rev-parse", "HEAD").strip()
        prompt, wrote = task["request"], None
        if arm == "raw+ask":
            prompt += "\n\n" + ASK
        if arm.startswith("skill-issue"):
            block = lambda text: re.search(r"^(`{3,})[a-z]*\n(.*?)^\1", text, re.S | re.M)
            wrote = session(work, plugin, task, "/skill-issue:prompt " + ("-q " if arm == QUICK else "") + task["request"], model, ["Read", "Glob", "Grep", "Skill", "mcp__skill-issue__*"], notes,
                            lambda text: not block(text), "--plugin-dir", "/tmp/plugin")
            found = block(wrote["text"])
            prompt = found.group(2).strip() if found else None
        # Committed work counts as work: otherwise an arm that commits gets extra answers after it has finished.
        idle = lambda text: git("rev-list", "--all", "--count").strip() == "1" and not delivered(work)
        did = session(work, plugin, task, prompt, model, TOOLS, notes, idle) if prompt else {"error": "no prompt written", "seconds": 0, "usd": 0, "turns": 0, "text": wrote["text"]}
        folder = collect(work, start)
        here = ("-C", str(folder), "--git-dir", str(work / ".git"), "--work-tree", str(folder))
        git(*here, "add", "-A")
        patch = git(*here, "diff", "--cached", start)[:200_000]
        try:
            checks = task["grade"](folder)
        except Exception as e:
            checks = {f"keep: grader could not run: {e!r}": False}
        return {"task": name, "arm": arm, "run": i, "model": model, "checks": checks, "error": did["error"], "seconds": round(did["seconds"], 1), "usd": round(did["usd"], 4),
                "turns": did["turns"], "prompt_seconds": round(wrote["seconds"], 1) if wrote else 0, "prompt_usd": round(wrote["usd"], 4) if wrote else 0,
                "questions": sum(len(n["asked"]) if isinstance(n["asked"], list) else 1 for n in notes), "owner": notes, "prompt": prompt, "reply": did["text"], "patch": patch}


def prove():
    for name, task in TASKS.items():
        with tempfile.TemporaryDirectory() as tmp:
            done = Path(tmp) / "done"
            shutil.copytree(APP, done)
            shutil.copytree(SOLUTION, done, dirs_exist_ok=True)
            before, after = task["grade"](APP), task["grade"](done)
        wrong = [c for c, ok in after.items() if not ok] + [c for c, ok in before.items() if c.startswith("keep") and not ok]
        assert not all(before.values()) and all(after.values()), name
        print(name, "| untouched app passes", f"{sum(before.values())}/{len(before)}", "| solution", f"{sum(after.values())}/{len(after)}", wrong or "ok")


def prove_collect():
    """Finished work is found in the project, on a branch left behind, and in a worktree next to the project."""
    for place in ("nothing", "project", "branch", "worktree"):
        with tempfile.TemporaryDirectory() as tmp:
            work = Path(tmp) / "work"
            shutil.copytree(APP, work, ignore=shutil.ignore_patterns("__pycache__"))
            git = lambda *args: git_in(work, *args)
            git("init", "-q", "-b", "main"), git("config", "user.name", "bench"), git("config", "user.email", "bench@example.com")
            git("add", "."), git("commit", "-qm", "start")
            start = git("rev-parse", "HEAD").strip()
            if place == "worktree":
                git("worktree", "add", "-q", "-b", "done", str(work.parent / "other"))
                pointer = work / ".git/worktrees/other/gitdir"
                pointer.write_text("/tmp/other/.git\n")  # as written inside the sandbox
                shutil.copytree(SOLUTION, work.parent / "other", dirs_exist_ok=True)
            elif place != "nothing":
                git("checkout", "-qb", "done")
                shutil.copytree(SOLUTION, work, dirs_exist_ok=True)
                if place == "branch":
                    git("add", "."), git("commit", "-qm", "done"), git("checkout", "-q", "main")
            passed = all(next(iter(TASKS.values()))["grade"](collect(work, start)).values())
            assert passed == (place != "nothing"), place
            print("finished work found in:", place)


def report(path):
    runs = [json.loads(line) for line in path.read_text().splitlines()]
    ran = {r["arm"] for r in runs}
    arms = [a for a in [*ARMS, QUICK] if a in ran] + sorted(ran - {*ARMS, QUICK})
    cell = defaultdict(list)
    for r in runs:
        cell[r["task"], r["arm"]].append(r)
    tasks = sorted({r["task"] for r in runs if all(cell[r["task"], a] for a in arms)})
    rng = random.Random(1)

    def share(r, kind=""):
        oks = [ok for c, ok in r["checks"].items() if c.startswith(kind)]
        return statistics.mean(oks) if oks else None

    def score(arm, value, pick=lambda x: x):
        """Mean over tasks, so each task weighs the same."""
        per_task = [[v for v in map(value, pick(cell[t, arm])) if v is not None] for t in tasks]
        return 100 * statistics.mean(statistics.mean(v) for v in per_task if v)

    again = lambda rs: rng.choices(rs, k=len(rs))
    perfect = lambda r: all(r["checks"].values())
    boot = [{(a, k): score(a, f, again) for a in arms for k, f in (("share", share), ("all", perfect))} for _ in range(3000)]
    ci = lambda v: "{:.0f} to {:.0f}".format(sorted(v)[int(len(v) * 0.025)], sorted(v)[int(len(v) * 0.975)])
    med = lambda a, *k: statistics.median(sum(r[x] for x in k) for t in tasks for r in cell[t, a])
    print(f"{len(runs)} runs, {len(tasks)} tasks, model {', '.join(sorted({r['model'] for r in runs}))}, total ${sum(r['usd'] + r['prompt_usd'] for r in runs):.2f}\n")
    print("| Arm | Runs | Checks passed | 95% interval | Everything right | 95% interval | Questions asked | Median time | Median USD |\n|" + "---|" * 9)
    for a in arms:
        print(f"| {a} | {sum(len(cell[t, a]) for t in tasks)} | {score(a, share):.1f}% | {ci([b[a, 'share'] for b in boot])}% | {score(a, perfect):.1f}% | {ci([b[a, 'all'] for b in boot])}% | "
              f"{med(a, 'questions'):.0f} | {med(a, 'seconds', 'prompt_seconds'):.0f} s | {med(a, 'usd', 'prompt_usd'):.3f} |")
    print("\nDifferences in points, checks passed, 95% interval (an interval that includes 0 is noise):\n")
    for i, a in enumerate(arms):
        for b in arms[i + 1:]:
            print(f"- {b} minus {a}: {score(b, share) - score(a, share):+.1f} ({ci([x[b, 'share'] - x[a, 'share'] for x in boot])})")
    print("\n| Kind of check | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
    for kind, label in (("want", "What the owner had in mind"), ("rule", "Project rules in docs/contributing.md"), ("keep", "What worked before")):
        print(f"| {label} | " + " | ".join(f"{score(a, lambda r: share(r, kind)):.1f}%" for a in arms) + " |")
    print("\n| Task, checks passed | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
    for t in tasks:
        print(f"| {t} | " + " | ".join(f"{100 * statistics.mean(map(share, cell[t, a])):.0f}%" for a in arms) + " |")
    bad = [r for r in runs if r["error"]]
    print(f"\nCrashes and timeouts, counted as they were graded: {len(bad)}")
    for r in bad:
        print(f"- {r['task']}, {r['arm']}, run {r['run']}: {r['error'][:120]}")


def export(source, folder):
    """The plugin as it is in a folder or at a git ref of this repo, without the parts that hold graders."""
    if Path(source).is_dir():
        shutil.copytree(source, folder, ignore=shutil.ignore_patterns(".git", "node_modules"))
    else:
        folder.mkdir()
        subprocess.run(["tar", "-x", "-C", folder], input=subprocess.run(["git", "-C", REPO, "archive", source], capture_output=True, check=True).stdout, check=True)
    for part in ("benchmarks", "evals"):
        shutil.rmtree(folder / part, ignore_errors=True)


def regrade(path):
    runs = [json.loads(line) for line in path.read_text().splitlines()]
    for r in runs:
        with tempfile.TemporaryDirectory(prefix="bench-") as tmp:
            work = Path(tmp) / "work"
            shutil.copytree(APP, work, ignore=shutil.ignore_patterns("__pycache__"))
            (work / ".gitignore").write_text(IGNORED)
            if r["patch"]:
                subprocess.run(["git", "apply", "--whitespace=nowarn", "-"], cwd=work, input=r["patch"], text=True, check=True)
            try:
                checks = TASKS[r["task"]]["grade"](work)
            except Exception as e:
                checks = {f"keep: grader could not run: {e!r}": False}
        changed = [c for c in checks if checks[c] != r["checks"].get(c)]
        if changed:
            print(r["task"], r["arm"], r["run"], *(f"{'now passes' if checks[c] else 'now fails'}: {c}" for c in changed), sep=" | ")
        r["checks"] = checks
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in runs))


def main():
    a = argparse.ArgumentParser()
    a.add_argument("out", type=Path, nargs="?")
    a.add_argument("--prove", action="store_true")
    a.add_argument("--report", action="store_true")
    a.add_argument("--regrade", action="store_true")
    a.add_argument("--runs", type=int, default=10)
    a.add_argument("--model", default="claude-sonnet-5-6")
    a.add_argument("--jobs", type=int, default=6)
    a.add_argument("--set", default="studio", choices=SETS)
    a.add_argument("--tasks")
    a.add_argument("--arms", default=",".join(ARMS))
    a.add_argument("--plugin", action="append", default=[], metavar="LABEL=FOLDER_OR_REF", help="the version that the arm skill-issue@LABEL runs")
    a = a.parse_args()
    use(a.set)
    a.tasks = a.tasks or ",".join(TASKS)
    if a.regrade:
        return regrade(a.out)
    if a.prove or a.report:
        return (prove(), prove_collect()) if a.prove else report(a.out)
    done = {(r["task"], r["arm"], r["run"], r["model"]) for r in map(json.loads, a.out.read_text().splitlines())} if a.out.exists() else set()
    jobs = [j for j in ((t, arm, i, a.model) for t in a.tasks.split(",") for arm in a.arms.split(",") for i in range(a.runs)) if j not in done]
    random.Random(7).shuffle(jobs)
    lock = threading.Lock()
    versions = {"": REPO, **dict(p.split("=", 1) for p in a.plugin)}
    with tempfile.TemporaryDirectory(prefix="bench-plugin-") as tmp:
        plugins = {arm: Path(tmp) / arm for arm in a.arms.split(",")}
        for arm, folder in plugins.items():
            if arm.startswith("skill-issue"):
                export(versions[arm.partition("@")[2]], folder)
            else:
                folder.mkdir()

        def go(job):
            if stop.is_set():
                return
            try:
                r = one(*job, plugins[job[1]])
            except Limit as e:
                stop.set()
                print("STOPPED, run the same command again later:", e, flush=True)
                return
            except Exception as e:  # a fault of the harness, not of the arm: not recorded, a second start runs it again
                print("HARNESS ERROR", *job, repr(e), flush=True)
                return
            with lock, a.out.open("a") as f:
                f.write(private(json.dumps(r, ensure_ascii=False)) + "\n")
            print(r["task"], r["arm"], r["run"], f'{sum(r["checks"].values())}/{len(r["checks"])}', f'{r["questions"]} questions', f'{r["seconds"] + r["prompt_seconds"]:.0f}s ${r["usd"] + r["prompt_usd"]:.3f}', r["error"] or "", flush=True)

        with concurrent.futures.ThreadPoolExecutor(a.jobs) as pool:
            list(pool.map(go, jobs))


if __name__ == "__main__":
    main()
