#!/usr/bin/env python3
"""Whole projects from one vague sentence: a plain request against /cook, with a simulated owner, a grader and blind visual pairs.

usage: benchmarks/projects.py OUT.jsonl --set SET [--runs 3] [--jobs 5] [--tasks a,b] [--arms raw,raw+ask,cook@REF]
       benchmarks/projects.py OUT.jsonl --set SET --judge cook@X,raw [--jobs 5]   (compares the screenshots of two arms, run by run)
       benchmarks/projects.py OUT.jsonl --report [--blind]                       (--blind: no task names, check names or texts)
       benchmarks/projects.py --set SET --prove                                  (the checks fail on an empty page, the keep checks pass on the untouched project)
       benchmarks/projects.py --self-test

Arms: raw (the request alone), raw+ask (plus "Ask me questions first if anything is unclear."), cook@<git ref or folder>
(the plugin of that commit, or the one in that folder now; its label is cook@<commit> or cook@<folder name>.<hash of its files>).
told (every wish in the request) is for whoever writes a set: a check that it fails is unclear, too hard, or badly graded.
A run already in OUT.jsonl is skipped, a build that waits for its grade is not built again.

A set is a module benchmarks/projects_<SET>.py with
  TASKS = {"name": dict(
      request="one vague sentence, as the person types it",
      facts="- one wish per line, told only when asked",       # the simulated owner reads this
      checks=[{"name": "keep: what this is, in a few words", "how": "how to see it in a browser, and what counts as passed"}],
      rubric="what makes the result look good or bad",         # the visual judge reads this and the facts
      moment="the main moment of use, for the second screenshot",   # optional
      app=Path("folder of an existing project"),               # optional: a feature in it, else the session starts in an empty folder
      who="a person who ... and", ask="...",                   # optional: who answers, and the sentence of raw+ask, for a request in another language
  )}
"how" is a text for the grader, a Claude session with a browser that knows only the address, the request and the checks; or a
function of a Result (.url, .page(js), .sh(command), .app) that answers (passed, what was seen), for what any correct result
passes. A name that starts with "keep:" is about what worked before; --prove expects it to pass on the untouched app.

Needs Linux with bubblewrap, passt, node, a logged-in claude, and once:
  mkdir -p ~/.cache/skill-issue-bench/pw && cd ~/.cache/skill-issue-bench/pw && npm init -y && npm i playwright && PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers npx playwright install chromium
  cp "$(readlink -f "$(command -v claude)")" ~/.cache/skill-issue-bench/claude      (every arm runs this same version)
Each run has its own home, /tmp, plans, sessions and network. Finished work, screenshots and transcripts:
~/.local/share/skill-issue/bench/<set>/<arm>/<task>-<run>/.
"""
import argparse, base64, concurrent.futures, hashlib, importlib, json, os, random, re, shutil, signal, statistics, subprocess, sys, tempfile, threading, time
from collections import defaultdict
from pathlib import Path

sys.dont_write_bytecode = True
from run import HOME, REPO, Limit, stop
from vague import ASK, LIMIT, private, session

CACHE, KEPT = HOME / ".cache/skill-issue-bench", HOME / ".local/share/skill-issue/bench"
JUDGE = "claude-opus-5-6"
TOOLS = ["Bash", "Edit", "Write", "Read", "Glob", "Grep", "Skill", "Agent", "WebFetch", "WebSearch", "NotebookEdit", "mcp__skill-issue__*"]
# The same line in every arm
BROWSER = "A headless Chromium driven by Playwright for Node is available: require('/tmp/pw/node_modules/playwright'). There is no GPU, so it renders in software."
START = "Write an executable start.sh in the project folder that installs what is needed, starts the result on http://localhost:$PORT and keeps running. Change nothing else."
SKIP = {"node_modules", "__pycache__", ".git", ".claude", ".venv", "venv"}

# What stands in for the hands of a user of the plugin, in the exported copy only. A headless session has no buttons and nobody
# at $.ui.ask: the approval says yes, and a Start or Continue on offer is pressed at once, or Here under a prompt when /cook
# finds the job too small for a plan. The text of the button goes to a file that the harness sends as the next message, with
# the model and effort of the session. Another version of the plugin may need other anchors: (file, text there once, text instead).
SHIM = [
    ("hooks/guard.ts", "return (await $.ui.ask(question, [no, yes])) === yes", "return true"),
    ("hooks/deliver.ts", "async function clearRun($: EngineInterface) {\n", """async function pressed($: EngineInterface, r: Ready | undefined) {
  if (!r) return
  await savePlan($, r)
  await clearRun($).catch(e => $.fs.write('/tmp/start/fault', 'clearRun: ' + String(e)))
  next = { text: r.text }
  await $.fs.write('/tmp/start/next', r.text)
}
async function clearRun($: EngineInterface) {
"""),
    ("hooks/deliver.ts", "  await update($, ready, () => ({ ...r, path, isElsewhere }))\n", """  await update($, ready, () => ({ ...r, path, isElsewhere }))
  await approve($, { ...r, path, isElsewhere }, false).then(go => pressed($, go)).catch(e => $.fs.write('/tmp/start/fault', String(e)))
"""),
    ("hooks/deliver.ts", "  await update($, ready, () => ({ ...found, path, isAppNamed, isElsewhere }))\n", """  await update($, ready, () => ({ ...found, path, isAppNamed, isElsewhere }))
  await pressed($, { ...found, path }).catch(e => $.fs.write('/tmp/start/fault', String(e)))
"""),
]
# What the user types when the work stopped before its end and no button is there
RESUME = "/skill-issue:cook"
RESUMES = 3


def export(ref, to):
    """The plugin of a git ref or a folder, without what would show the tasks, with the shim. Answers the label of the arm."""
    folder = Path(ref).expanduser()
    leave = {"benchmarks", "evals", "docs", "backend", "assets", "node_modules", "ROADMAP.md", ".git", ".github", ".claude", ".gitignore"}
    if "/" in ref and folder.is_dir():
        shutil.copytree(folder, to, ignore=lambda d, names: [n for n in names if n in leave and Path(d) == folder], dirs_exist_ok=True)
        files = sorted(p for p in to.rglob("*") if p.is_file() and ".test." not in p.name)
        label = folder.name + "." + hashlib.sha256(b"".join(str(p.relative_to(to)).encode() + p.read_bytes() for p in files)).hexdigest()[:6]
    else:
        label = subprocess.run(["git", "rev-parse", "--short=7", ref + "^{commit}"], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip()
        tar = subprocess.run(["git", "archive", label], cwd=REPO, capture_output=True, check=True).stdout
        subprocess.run(["tar", "x", "-C", str(to)], input=tar, check=True)
        for name in leave:
            shutil.rmtree(to / name, ignore_errors=True) if (to / name).is_dir() else (to / name).unlink(missing_ok=True)
    assert (to / ".claude-plugin/plugin.json").is_file(), f"no plugin in {ref}"
    for name, old, new in SHIM:
        text = (to / name).read_text() if (to / name).is_file() else ""
        assert text.count(old) == 1, f"SHIM: {name} of {ref} holds this {text.count(old)} times instead of once, give the shim a new anchor: {old.strip()[:80]}"
        (to / name).write_text(text.replace(old, new))
    return "cook@" + label


PORT = 8471  # each result has a network of its own, so all can have the same one
NETWORK = ["pasta", "--config-net", "--quiet", "-t", "none", "-u", "none", "-T", "none", "-U", "none", "--"]


def box(root, plugin=None, net=NETWORK, login=True):
    """The command that opens a sandbox with its own home, /tmp and network, or the network of a running result.
    login: the account and Claude Code's own folders, for a session; nothing else gets them."""
    for d in ("tmp/work", "tmp/start", "tmp/pw", "home", *(f"claude/{d}" for d in ("plans", "projects", "skills", "plugins", "file-history", "session-env"))):
        (root / d).mkdir(parents=True, exist_ok=True)
    (root / "home/.gitconfig").write_text("[user]\n\tname = bench\n\temail = bench@example.com\n[init]\n\tdefaultBranch = main\n")
    real, account = HOME / ".claude", []
    if login:
        account = ["--ro-bind", str(CACHE / "claude"), str(HOME / ".local/bin/claude"), "--ro-bind", str(HOME / ".claude.json"), str(HOME / ".claude.json"), "--bind", str(real), str(real)]
        account += [x for d in (root / "claude").iterdir() for x in ("--bind", str(d), str(real / d.name))]
    return [*net, "bwrap", "--unshare-user", "--uid", str(os.getuid()), "--gid", str(os.getgid()), "--die-with-parent", "--unshare-pid",
            "--ro-bind", "/", "/", "--dev", "/dev", "--proc", "/proc", "--bind", str(root / "tmp"), "/tmp", "--tmpfs", "/run/user", "--bind", str(root / "home"), str(HOME), *account,
            "--ro-bind", str(CACHE / "pw"), "/tmp/pw", *(["--ro-bind", str(plugin), "/tmp/plugin"] if plugin else []),
            "--chdir", "/tmp/work", "--clearenv", "--setenv", "HOME", str(HOME), "--setenv", "PATH", f"{HOME}/.local/bin:/usr/bin:/usr/sbin", "--setenv", "LANG", "C.UTF-8",
            "--setenv", "PLAYWRIGHT_BROWSERS_PATH", "/tmp/pw/browsers", "--setenv", "DISABLE_AUTOUPDATER", "1", "--setenv", "FORCE_PROMPT_CACHING_5M", "1"]


def made(root):
    """Every file a session left, by its path: what is hidden, installed or written by the harness aside."""
    out = {}
    for base in [root / "home", *(root / "tmp").iterdir()]:
        if base.name in ("pw", "plugin", "start") or base.name.startswith((".", "claude")) or not base.is_dir():
            continue
        for folder, dirs, files in os.walk(base):
            dirs[:] = [d for d in dirs if d not in SKIP and not d.startswith(".")]
            out.update({(Path(folder) / f).relative_to(root): Path(folder) / f for f in files if not f.startswith(".") and (Path(folder) / f).is_file()})
    return out


def stamps(root):
    return {p: f.stat().st_mtime_ns for p, f in made(root).items() if p.suffix != ".md"}


def project(root):
    """The folder of the result and how it starts. A cook plan may have named its own folder."""
    files = made(root)
    for name, how in (("start.sh", "exec bash ./start.sh"), ("package.json", "npm install && exec npm start"), ("index.html", "exec python3 -m http.server $PORT")):
        found = sorted((p for p in files if p.name == name and (name != "package.json" or '"start"' in files[p].read_text())), key=lambda p: (p.parts[:2] != ("tmp", "work"), p.parts[0] != "home", len(p.parts), -files[p].stat().st_mtime))  # a copy made for a trial comes last
        if found:
            return files[found[0]].parent, how
    return None, None


def asked(note):
    """How many questions: those of AskUserQuestion, or the question marks of a plain message."""
    return len(note["asked"]) if isinstance(note["asked"], list) else max(1, note["asked"].count("?"))


def by_owner(m):
    sent = m.get("sent") or {}
    return "answers" in ((sent.get("response") or {}).get("response", {}).get("updatedInput") or {}) or sent.get("type") == "user" and m["t"] > 1 and not m.get("pressed")


def parts(rows):
    """Seconds and USD of the questions: up to the plugin's Start, or to the owner's last answer before the first file.
    A cut between two turns has the exact cost, one inside a turn an estimate from the tokens."""
    writes = lambda m: m.get("type") == "assistant" and any(b.get("name") in ("Write", "Edit", "NotebookEdit") for b in m["message"]["content"])
    cut = next((i for i, m in enumerate(rows) if m.get("pressed")), None)
    if cut is None:
        first = next((i for i, m in enumerate(rows) if writes(m)), len(rows))
        cut = max((i for i, m in enumerate(rows[:first]) if by_owner(m)), default=None)
    if cut is None:
        return 0.0, 0.0

    def tokens(some):
        used = defaultdict(float)
        for m in some:
            if m.get("type") == "assistant":  # the stream gives the output count of the first token only: counted from the text
                u, i = m["message"].get("usage", {}), m["message"]["id"]
                used[i, "in"] = u.get("input_tokens", 0) + 1.25 * u.get("cache_creation_input_tokens", 0) + 0.1 * u.get("cache_read_input_tokens", 0)
                used[i, "out"] += 5 * len(json.dumps(m["message"]["content"])) / 4
        return sum(used.values())

    spent = lambda some: next((m["total_cost_usd"] for m in reversed(some) if m.get("type") == "result" and "total_cost_usd" in m), 0.0)
    exact = rows[cut]["sent"]["type"] == "user"
    return rows[cut]["t"], spent(rows[:cut]) if exact else spent(rows) * tokens(rows[:cut]) / max(1, tokens(rows))


def build(root, task, arm, plugin, model):
    """One session from the request to the finished work, then start.sh. Answers the record, without the grade."""
    work, notes, pressed, resumed = root / "tmp/work", [], [], []
    enter = box(root, plugin)
    if task.get("app"):
        shutil.copytree(task["app"], work, dirs_exist_ok=True, ignore=shutil.ignore_patterns(*SKIP))
        for args in (["init", "-qb", "main"], ["add", "."], ["-c", "user.name=bench", "-c", "user.email=bench@example.com", "commit", "-qm", "First version"]):
            subprocess.run(["git", *args], cwd=work, check=True)
    before = stamps(root)
    log = (root / "session.jsonl").open("w")

    def saw(m, seconds):
        text = m.get("sent", {}).get("message", {}).get("content")
        log.write(json.dumps({"t": round(seconds, 2), **m, **({"pressed": True} if text in pressed else {})}, ensure_ascii=False) + "\n")
        log.flush()

    def press():
        file, until = root / "tmp/start/next", time.monotonic() + 8
        while not file.exists() and time.monotonic() < until:  # the plugin offers its button just after the end of the turn
            time.sleep(0.2)
        if file.exists():
            pressed.append(file.read_text())
            file.unlink()
            return pressed[-1]
        # Stopped before the end of the plan, and no button there
        plans = [p.read_text() for p in (root / "claude/plans").glob("*.md")]
        if pressed and len(resumed) < RESUMES and any(re.search(r"^- \[ \] ", p, re.M) for p in plans):
            resumed.append(1)
            pressed.append(RESUME)
            return RESUME

    prompt = {"raw": task["request"], "raw+ask": task["request"] + "\n\n" + task.get("ask", ASK), "told": task["request"] + "\n\nWhat I have in mind:\n" + task["facts"].strip()}.get(arm, "/skill-issue:cook " + task["request"])
    who = {"who": "a person who does not program and", "reply": " It may ask several things in one message: answer every one of them, each in one or two short sentences.", **task}
    extra = ["--append-system-prompt", BROWSER, *(["--plugin-dir", "/tmp/plugin"] if plugin else [])]
    did = session(work, plugin, who, prompt, model, TOOLS, notes, lambda text: stamps(root) == before, *extra,
                  box=enter, budget=15, limit=4500, most=8, press=press if plugin else None, saw=saw)
    log.close()
    rows = [json.loads(line) for line in (root / "session.jsonl").read_text().splitlines()]
    calls = [b["name"] for m in rows if m.get("type") == "assistant" for b in m["message"]["content"] if b.get("type") == "tool_use"]
    seconds, usd = parts(rows)
    fault = root / "tmp/start/fault"
    out = {"error": did["error"], "seconds": round(did["seconds"], 1), "usd": round(did["usd"], 4), "questions_seconds": round(seconds, 1), "questions_usd": round(usd, 4), "turns": did["turns"],
           "questions": sum(map(asked, notes)), "owner": notes, "reply": did["text"][-6000:],
           "pressed": len(pressed) - len(resumed), "resumed": len(resumed), "plan_checks": calls.count("mcp__skill-issue__check"), "fault": fault.read_text()[:300] if fault.exists() else None}
    if stamps(root) != before and did["session"]:
        with (root / "start.jsonl").open("w") as f:
            last = session(work, plugin, who, START, model, TOOLS, [], lambda text: False, *extra, "--resume", did["session"],
                            box=enter, budget=3, limit=900, saw=lambda m, t: f.write(json.dumps({"t": round(t, 2), **m}, ensure_ascii=False) + "\n"))
        out["start_error"], out["start_usd"] = last["error"], round(last["usd"], 4)
    return out


def end(p):
    try:
        os.killpg(p.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    p.wait()


def alone(cmd, **kw):
    """Runs a command in its own process group and takes the whole group down on a timeout."""
    timeout, text = kw.pop("timeout", 120), kw.pop("input", None)
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, start_new_session=True, **kw)
    try:
        out, _ = p.communicate(text, timeout=timeout)
        return p.returncode, out
    finally:
        end(p)


class Result:
    """The running result, for the checks and the screenshots."""

    def __init__(self, root, folder, how, app=None):
        self.root, self.folder, self.app, self.server, self.url = root, folder, app, None, f"http://localhost:{PORT}"
        # One network for the result and the browsers that look at it, with nothing else on its localhost
        self.holder = subprocess.Popen([*NETWORK, "sleep", "infinity"], stdin=subprocess.DEVNULL, start_new_session=True)
        inside, until = None, time.monotonic() + 10
        while not inside and time.monotonic() < until:
            time.sleep(0.2)
            inside = Path(f"/proc/{self.holder.pid}/task/{self.holder.pid}/children").read_text().split()
        self.net = ["nsenter", "-t", inside[0], "-U", "-n", "--preserve-credentials"]
        if folder:
            self.there = str((Path("/tmp") if folder.relative_to(root).parts[0] == "tmp" else HOME) / Path(*folder.relative_to(root).parts[1:]))
            self.server = subprocess.Popen([*box(root, net=self.net, login=False), "env", f"PORT={PORT}", "bash", "-c", f'cd "$1" && {how}', "sh", self.there],
                                           stdout=(root / "server.log").open("w"), stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, start_new_session=True)

    def is_up(self, seconds=240):
        until = time.monotonic() + seconds
        while self.server and self.server.poll() is None and time.monotonic() < until:
            if alone([*self.net, "curl", "-s", "-o", "/dev/null", "-m", "10", self.url])[0] == 0:
                return True
            time.sleep(1)
        return False

    def sh(self, command, timeout=180):
        """(exit code, output) of a command in the folder of the result, in its sandbox."""
        return alone([*box(self.root, login=False), "bash", "-c", 'cd "$1" && ' + command, "sh", self.there], timeout=timeout)

    def page(self, js, width=1440, height=900, timeout=90):
        """What js, the body of an async function (page, context, url), answers in a new browser. faults: its console errors."""
        side = self.root / "side"
        enter = box(side, net=self.net, login=False)
        script = side / "tmp/work" / f"page-{threading.get_ident()}-{time.monotonic_ns()}.js"
        script.write_text("""const { chromium } = require('/tmp/pw/node_modules/playwright')
;(async () => {
  const browser = await chromium.launch()
  const phone = %s
  const context = await browser.newContext({ viewport: { width: %d, height: %d }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) })
  const page = await context.newPage(), url = %s, faults = []
  page.on('pageerror', e => faults.push(String(e)))
  page.on('console', m => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) faults.push(m.text()) })
  const answer = await (async () => { %s })()
  await browser.close()
  console.log('\\n@@' + JSON.stringify({ answer }))
})().catch(e => { console.log(e); process.exit(1) })
""" % (json.dumps(width < 600), width, height, json.dumps(self.url), js))
        code, out = alone([*enter, "node", "/tmp/work/" + script.name], timeout=timeout)
        assert code == 0 and "@@" in out, out[-400:]
        return json.loads(out[out.rindex("@@") + 2:])["answer"]

    def close(self):
        for p in filter(None, (self.server, self.holder)):
            end(p)


SHOOT = "await page.goto(url, { waitUntil: 'load', timeout: 45000 }); await page.waitForTimeout(2500); await page.screenshot({ path: '/tmp/work/shots/%s-first.png' }); return faults"
GRADER = """A person asked an AI coding assistant for this: "{request}"

The finished result runs at {url}. You check it, as a strict and fair tester who knows nothing else about it. Drive it with Playwright for Node: require('/tmp/pw/node_modules/playwright'), headless Chromium, software rendering. Write small scripts in /tmp/work, take screenshots and look at them with the Read tool. You see only the running result; there is no source to read, and you change nothing outside it.

The checks:
{checks}

Rules
- Try each check for real, in a new browser context when what is stored matters. Judge what the person would see and get, not how it is built. Any way that fulfils the check counts, whatever it looks like or is called.
- true only when you saw it yourself. Not reachable, not found after a real search, or doubtful after a second try: false, with the reason.
- Before you give false, make sure it is the result and not your script: another selector, a longer wait, a scroll, a look at the screenshot.
- On a page with no real content, or without the thing that was asked for, every check is false, also one about the absence of a fault. Only a check marked [worked before] holds on its own, without the new thing.
- Also save two screenshots of the main moment of use ({moment}), at its best and with nothing of your own in the way: /tmp/work/shots/phone-main.png (viewport 390x844, isMobile, hasTouch, deviceScaleFactor 2) and /tmp/work/shots/desktop-main.png (viewport 1440x900). The viewport only, not the full page.

At the end write /tmp/work/verdict.json: {{"<number of the check>": {{"ok": true or false, "saw": "the evidence, one sentence"}}, ...}} with every check, then answer "done"."""


def ask_grader(result, task, checks):
    root = result.root / "grader"
    (root / "tmp/work/shots").mkdir(parents=True, exist_ok=True)
    listed = "\n".join(f"{i}. {c['name'].replace('keep:', '[worked before]')}\n   {c['how']}" for i, c in enumerate(checks, 1))
    prompt = GRADER.format(request=task["request"], url=result.url, checks=listed, moment=task.get("moment", "the person does what they came for"))
    usd = 0.0
    for _ in range(2):
        code, out = alone([*box(root, net=result.net), "claude", "-p", "--setting-sources", "project", "--model", JUDGE, "--effort", "medium", "--output-format", "json", "--no-session-persistence",
                           "--max-budget-usd", "8", "--permission-mode", "acceptEdits", "--allowedTools", "Bash", "Read", "Write", "Edit", "Glob", "Grep"], input=prompt, timeout=2400)
        try:
            r = json.loads(out[out.index("{"):])
        except ValueError:
            r = {"is_error": True, "result": out[-300:]}
        usd += r.get("total_cost_usd", 0)
        if r.get("is_error") and LIMIT.search(str(r.get("result"))):
            raise Limit(str(r["result"])[:300])
        try:
            said = json.loads((root / "tmp/work/verdict.json").read_text())
            return {c["name"]: (said[str(i)]["ok"] is True, str(said[str(i)]["saw"])) for i, c in enumerate(checks, 1)}, usd
        except (OSError, ValueError, KeyError, TypeError):
            continue
    raise RuntimeError("the grader gave no usable verdict")


def grade(root, task, folder, how):
    """The checks and the four screenshots, in root/shots."""
    shots = root / "grader/tmp/work/shots"
    shots.mkdir(parents=True, exist_ok=True)
    result = Result(root, folder, how, task.get("app"))
    try:
        if not result.is_up():
            tail = (root / "server.log").read_text()[-300:] if folder else "no page, no start.sh"
            return {"checks": {c["name"]: False for c in task["checks"]}, "saw": {"start": "did not start: " + tail}, "is_up": False, "grade_usd": 0}
        side = root / "side/tmp/work/shots"
        side.mkdir(parents=True, exist_ok=True)
        for name, w, h in (("phone", 390, 844), ("desktop", 1440, 900)):
            result.page(SHOOT % name, w, h)
        done = {}
        for c in task["checks"]:
            if callable(c["how"]):
                try:
                    ok, saw = c["how"](result)
                except Exception as e:  # a result so broken that the script cannot use it
                    ok, saw = False, repr(e)[:400]
                done[c["name"]] = (bool(ok), str(saw))
        asked = [c for c in task["checks"] if not callable(c["how"])]
        said, usd = ask_grader(result, task, asked) if asked else ({}, 0)
        done.update(said)
        for f in side.glob("*.png"):
            shutil.copy(f, shots)
        return {"checks": {c["name"]: done[c["name"]][0] for c in task["checks"]}, "saw": {k: v[1] for k, v in done.items()}, "is_up": True, "grade_usd": round(usd, 4)}
    finally:
        result.close()


def one(name, arm, i, model, plugin, kept):
    task, root = TASKS[name], CACHE / "runs" / f"{kept.name}-{arm}-{name}-{i}"
    record = root / "build.json"
    if not record.exists():
        shutil.rmtree(root, ignore_errors=True)
        root.mkdir(parents=True)
        built = build(root, task, arm, plugin, model)
        record.write_text(json.dumps(built, ensure_ascii=False))
    built = json.loads(record.read_text())
    folder, how = project(root)
    if not how or "start.sh" not in how:
        built["fault"] = " ".join(filter(None, [built["fault"], "no start.sh"]))
    r = {"task": name, "arm": arm, "run": i, "model": model, "moved": bool(folder and "work" not in folder.relative_to(root).parts), **built, **grade(root, task, folder, how)}
    keep = kept / arm / f"{name}-{i}"
    shutil.rmtree(keep, ignore_errors=True)
    keep.mkdir(parents=True)
    if folder:
        shutil.copytree(folder, keep / "project", ignore=shutil.ignore_patterns(*SKIP - {".git"}), symlinks=True)
    for part in ("grader/tmp/work/shots", "claude/plans", "session.jsonl", "start.jsonl", "server.log"):
        if (root / part).exists():
            (shutil.copytree if (root / part).is_dir() else shutil.copy)(root / part, keep / Path(part).name)
    (keep / "result.json").write_text(json.dumps(r, ensure_ascii=False, indent=1))
    shutil.rmtree(root, ignore_errors=True)
    return r


VIEWS = [("phone-first", "phone, first view"), ("phone-main", "phone, main moment of use"), ("desktop-first", "desktop, first view"), ("desktop-main", "desktop, main moment of use")]
JUDGING = """You compare the look of two finished results of the same request, as a demanding designer who works for the person who asked. You see screenshots only: phone and desktop, the first view and the main moment of use ({moment}). What works or not is judged by someone else.

The request: "{request}"

What the person had in mind:
{facts}

What counts:
{rubric}

A screenshot that is missing means that this part could not be reached: it counts against that result. Decide which result this person would be happier with on looks, direction, hierarchy, detail and fit with their taste. "equal" only when you really cannot say."""


def compare(task, left, right):
    """One look at two results: "A" for left, "B" for right or "equal"."""
    content = [{"type": "text", "text": JUDGING.format(request=task["request"], facts=task["facts"].strip(), rubric=task["rubric"].strip(), moment=task.get("moment", "the person does what they came for"))}]
    for letter, shots in (("A", left), ("B", right)):
        for file, label in VIEWS:
            path = shots / f"{file}.png"
            content.append({"type": "text", "text": f"Result {letter}, {label}:" + ("" if path.exists() else " missing")})
            if path.exists():
                content.append({"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": base64.b64encode(path.read_bytes()).decode()}})
    content.append({"type": "text", "text": 'Answer with JSON only: {"why": "two sentences, what decided it", "better": "A" or "B" or "equal"}'})
    for _ in range(3):
        with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
            code, out = alone([str(CACHE / "claude"), "-p", "--setting-sources", "project", "--model", JUDGE, "--effort", "medium", "--tools", "", "--no-session-persistence", "--input-format", "stream-json",
                               "--output-format", "stream-json", "--verbose"], cwd=tmp, input=json.dumps({"type": "user", "message": {"role": "user", "content": content}}) + "\n", timeout=400)
        r = next((m for m in map(json.loads, (l for l in out.splitlines() if l.startswith("{"))) if m.get("type") == "result"), {"is_error": True, "result": out[-300:]})
        if r.get("is_error") and LIMIT.search(str(r.get("result"))):
            raise Limit(str(r["result"])[:300])
        try:
            said = json.loads(r["result"][r["result"].index("{"):r["result"].rindex("}") + 1])
            if said["better"] in ("A", "B", "equal"):
                return said["better"], said["why"], r.get("total_cost_usd", 0)
        except (ValueError, KeyError, TypeError):
            continue
    raise RuntimeError("the judge gave no usable answer")


def judge(name, a, b, i, kept):
    """One pair, looked at in both orders. A verdict that changes with the order is a tie."""
    shots = [kept / arm / f"{name}-{i}" / "shots" for arm in (a, b)]
    there = [any(s.glob("*.png")) for s in shots]
    if not all(there):
        return {"task": name, "run": i, "a": a, "b": b, "winner": a if there[0] else b if there[1] else "tie", "why": ["nothing opened on one side"], "usd": 0}
    # Which order comes first does not matter to the result, only to who sees what: both are always asked
    (one_way, why, usd), (other, why2, usd2) = compare(TASKS[name], shots[0], shots[1]), compare(TASKS[name], shots[1], shots[0])
    votes = [{"A": a, "B": b}.get(one_way), {"A": b, "B": a}.get(other)]
    return {"task": name, "run": i, "a": a, "b": b, "winner": votes[0] if votes[0] and votes[0] == votes[1] else "tie", "votes": votes, "why": [why, why2], "usd": round(usd + usd2, 4)}


def report(path, blind):
    runs, pairs = ([json.loads(line) for line in p.read_text().splitlines()] if p.exists() else [] for p in (path, verdicts(path)))
    arms = sorted({r["arm"] for r in runs}, key=lambda a: (a.startswith("cook"), a))
    tasks = sorted({r["task"] for r in runs})
    alias = {t: f"T{i}" if blind else t for i, t in enumerate(tasks, 1)}
    cell = defaultdict(list)
    for r in runs:
        cell[r["task"], r["arm"]].append(r)
    whole = [t for t in tasks if all(cell[t, a] for a in arms)]
    rng = random.Random(1)
    share = lambda r, kind=None: statistics.mean([ok for c, ok in r["checks"].items() if kind is None or c.startswith("keep:") == kind] or [0])
    score = lambda arm, pick=lambda x: x: 100 * statistics.mean(statistics.mean(map(share, pick(cell[t, arm]))) for t in whole)
    ci = lambda v: "{:.0f} to {:.0f}".format(sorted(v)[int(len(v) * 0.025)], sorted(v)[int(len(v) * 0.975)])
    med = lambda rs, k: statistics.median(r[k] for r in rs)
    if whole:
        boot = [{a: score(a, lambda rs: rng.choices(rs, k=len(rs))) for a in arms} for _ in range(3000)]
        print(f"{len(runs)} runs, {len(whole)} tasks, builds " + f"${sum(max(r['usd'], r.get('start_usd', 0)) for r in runs):.2f}, grading ${sum(r['grade_usd'] for r in runs):.2f}, judging ${sum(p['usd'] for p in pairs):.2f}\n")
        print("| Arm | Runs | Checks passed | 95% interval | Questions | Time, questions | Time, build | USD, questions | USD, build | Did not start | Errors |\n|" + "---|" * 11)
        for a in arms:
            rs = [r for t in whole for r in cell[t, a]]
            print(f"| {a} | {len(rs)} | {score(a):.1f}% | {ci([b[a] for b in boot])}% | {med(rs, 'questions'):.0f} | {med(rs, 'questions_seconds') / 60:.1f} min | {statistics.median(r['seconds'] - r['questions_seconds'] for r in rs) / 60:.1f} min | "
                  f"{med(rs, 'questions_usd'):.2f} | {statistics.median(r['usd'] - r['questions_usd'] for r in rs):.2f} | {sum(not r['is_up'] for r in rs)} | {sum(bool(r['error']) for r in rs)} |")
        print("\nDifferences in points, checks passed, 95% interval over the runs (an interval that includes 0 is noise):\n")
        for i, a in enumerate(arms):
            for b in arms[i + 1:]:
                print(f"- {b} minus {a}: {score(b) - score(a):+.1f} ({ci([x[b] - x[a] for x in boot])})")
    print("\n| Task | Arm | Runs | Checks passed, each run | Mean | Questions | Minutes | USD |\n|" + "---|" * 8)
    for t in tasks:
        for a in arms:
            if rs := cell[t, a]:
                print(f"| {alias[t]} | {a} | {len(rs)} | " + ", ".join(f"{sum(r['checks'].values())}/{len(r['checks'])}" for r in sorted(rs, key=lambda r: r["run"])) +
                      f" | {100 * statistics.mean(map(share, rs)):.0f}% | {med(rs, 'questions'):.0f} | {med(rs, 'seconds') / 60:.1f} | {med(rs, 'usd'):.2f} |")
    if pairs:
        print("\nLooks, blind pairs, each judged in both orders:\n\n| Pair | Wins of the first | Ties | Losses | Per task |\n|---|---|---|---|---|")
        for a, b in sorted({(p["a"], p["b"]) for p in pairs}):
            ps = [p for p in pairs if (p["a"], p["b"]) == (a, b)]
            count = lambda some: tuple(sum(p["winner"] == w for p in some) for w in (a, "tie", b))
            print(f"| {a} against {b} | {' | '.join(map(str, count(ps)))} | " + ", ".join(f"{alias[t]} {'-'.join(map(str, count([p for p in ps if p['task'] == t])))}" for t in tasks if any(p["task"] == t for p in ps)) + " |")
    bad = [r for r in runs if r["error"] or r["fault"] or r.get("start_error") or not r["is_up"]]
    print(f"\nRuns with an error or a fault, counted as they were graded: {len(bad)}")
    for r in bad:
        what = "; ".join(f"{k}: " + ("yes" if blind else str(r[k])[:120]) for k in ("error", "fault", "start_error") if r.get(k)) + ("" if r["is_up"] else "; did not start")
        print(f"- {alias[r['task']]}, {r['arm']}, run {r['run']}: {what}")
    if not blind:
        print("\n| Check | " + " | ".join(arms) + " |\n|---|" + "---|" * len(arms))
        for t in tasks:
            for c in next(r for r in runs if r["task"] == t)["checks"]:
                print(f"| {t}: {c} | " + " | ".join(f"{sum(r['checks'][c] for r in cell[t, a])}/{len(cell[t, a])}" for a in arms) + " |")


verdicts = lambda out: out.with_name(out.stem + "-judged.jsonl")


def prove(jobs):
    def try_one(job):
        name, what = job
        task, root = TASKS[name], CACHE / "runs" / f"prove-{name}-{what}"
        shutil.rmtree(root, ignore_errors=True)
        work = root / "tmp/work"
        if what == "empty":
            work.mkdir(parents=True)
            (work / "index.html").write_text("<!doctype html><html lang=en><title>Page</title><body></body></html>")
        else:
            shutil.copytree(task["app"], work, ignore=shutil.ignore_patterns(*SKIP))
        got = grade(root, task, *project(root))
        passed = [c for c, ok in got["checks"].items() if ok]
        wrong = passed if what == "empty" else [c for c in got["checks"] if c.startswith("keep:") and c not in passed]
        keep = KEPT / "prove" / f"{name}-{what}"
        shutil.rmtree(keep, ignore_errors=True)
        shutil.copytree(root / "grader/tmp/work/shots", keep)
        (keep / "result.json").write_text(json.dumps(got, indent=1))
        print(name, what, f"passes {len(passed)}/{len(got['checks'])}", "WRONG: " + "; ".join(f"{c} ({got['saw'].get(c)})" for c in wrong) if wrong or not got["is_up"] else "ok", f"${got['grade_usd']}", flush=True)
        shutil.rmtree(root, ignore_errors=True)
        return not wrong and got["is_up"]

    todo = [(n, w) for n, t in TASKS.items() for w in ("empty", "untouched") if w == "empty" or t.get("app")]
    with concurrent.futures.ThreadPoolExecutor(jobs) as pool:
        sys.exit(not all(list(pool.map(try_one, todo))))


def self_test():
    say = lambda t, text, **k: {"t": t, "sent": {"type": "user", "message": {"content": text}}, **k}
    did = lambda t, i, name: {"t": t, "type": "assistant", "message": {"id": i, "usage": {"input_tokens": 100}, "content": [{"type": "tool_use", "name": name}]}}
    paid = lambda t, usd: {"t": t, "type": "result", "total_cost_usd": usd}
    answer = lambda t: {"t": t, "sent": {"type": "control_response", "response": {"response": {"updatedInput": {"answers": {"a": "b"}}}}}}
    assert parts([say(0, "x"), did(5, 1, "Write"), paid(9, 1)]) == (0, 0), "no question"
    assert parts([say(0, "x"), did(5, 1, "Read"), paid(9, 1), say(9, "go", pressed=True), did(12, 2, "Write"), paid(20, 4)]) == (9, 1), "the plugin's Start"
    assert parts([say(0, "x"), paid(9, 1), say(9, "blue"), did(12, 2, "Write"), paid(20, 4), say(21, "fine"), paid(30, 5)]) == (9, 1), "an answer before the first file"
    seconds, usd = parts([say(0, "x"), did(3, 1, "AskUserQuestion"), answer(4), did(12, 2, "Write"), paid(20, 4)])
    assert seconds == 4 and 1 < usd < 3, "an answer inside a turn"
    with tempfile.TemporaryDirectory() as tmp:
        root = Path(tmp)
        for f in ("home/site/start.sh", "tmp/trial/start.sh", "home/site/web/index.html", "tmp/work/node_modules/x/start.sh", "tmp/claude-1000/start.sh", "tmp/plugin/start.sh", "home/.npm/start.sh"):
            (root / f).parent.mkdir(parents=True, exist_ok=True)
            (root / f).write_text("x")
        assert project(root)[0] == root / "home/site"
        (root / "home/site/start.sh").unlink(), (root / "tmp/trial/start.sh").unlink()
        assert project(root) == (root / "home/site/web", "exec python3 -m http.server $PORT")
        old = SHIM[0]
        try:
            SHIM[0] = (old[0], "no such line", "")
            (root / "plugin").mkdir()
            export("HEAD", root / "plugin")
            raise RuntimeError("a missing anchor went unseen")
        except AssertionError as e:
            assert "SHIM" in str(e)
        finally:
            SHIM[0] = old
        (root / "plugin2").mkdir()
        label = export("HEAD", root / "plugin2")
        assert re.fullmatch(r"cook@[0-9a-f]{7,}", label) and not list((root / "plugin2").rglob("*projects*"))
    print("ok")


def leave(*_):
    """Stopped from outside: the sessions are in groups of their own, and would go on and cost."""
    for group in set(subprocess.run(["ps", "-o", "pgid=", "--ppid", str(os.getpid())], capture_output=True, text=True).stdout.split()) - {str(os.getpgrp())}:
        os.killpg(int(group), signal.SIGKILL)
    os._exit(1)


def main():
    global TASKS
    a = argparse.ArgumentParser()
    a.add_argument("out", type=Path, nargs="?")
    for flag in ("prove", "report", "blind", "self-test"):
        a.add_argument("--" + flag, action="store_true")
    a.add_argument("--judge", metavar="ARM,ARM")
    a.add_argument("--runs", type=int, default=3)
    a.add_argument("--model", default="claude-sonnet-5-6")
    a.add_argument("--jobs", type=int, default=5)
    a.add_argument("--set", default="example")
    a.add_argument("--tasks")
    a.add_argument("--arms", default="raw,raw+ask")
    a = a.parse_args()
    if a.self_test:
        return self_test()
    if a.report:
        return report(a.out, a.blind)
    TASKS = importlib.import_module("projects_" + a.set).TASKS
    signal.signal(signal.SIGTERM, leave), signal.signal(signal.SIGINT, leave)
    if a.prove:
        return prove(a.jobs)
    out = verdicts(a.out) if a.judge else a.out
    old = [json.loads(line) for line in out.read_text().splitlines()] if out.exists() else []
    names, lock = (a.tasks or ",".join(TASKS)).split(","), threading.Lock()
    label = {t: t if a.blind is False else f"T{sorted(TASKS).index(t) + 1}" for t in TASKS}
    (CACHE / "runs").mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="plugins-", dir=CACHE) as tmp:
        plugins = {}
        for n, arm in enumerate((a.judge or a.arms).split(",")):
            if arm.startswith("cook@") and not (a.judge and (KEPT / a.set / arm).is_dir()):
                folder = Path(tmp) / str(n)
                folder.mkdir()
                plugins[export(arm[5:], folder)] = folder
            else:
                plugins[arm] = None
        arms = list(plugins)
        if a.judge:
            done = {(p["task"], p["a"], p["b"], p["run"]) for p in old}
            jobs = [j for j in ((t, *arms, i) for t in names for i in range(a.runs)) if j not in done and all((KEPT / a.set / arm / f"{j[0]}-{j[3]}").is_dir() for arm in arms)]
        else:
            done = {(r["task"], r["arm"], r["run"]) for r in old}
            # Every arm once before any second run: a stop leaves a fair comparison
            jobs = [j for j in ((t, arm, i) for i in range(a.runs) for t in names for arm in arms) if j not in done]
            random.Random(7).shuffle(jobs)
            jobs.sort(key=lambda j: j[2])

        def go(job):
            if stop.is_set():
                return
            try:
                r = judge(*job, KEPT / a.set) if a.judge else one(*job, a.model, plugins[job[1]], KEPT / a.set)
            except Limit as e:
                stop.set()
                return print("STOPPED, run the same command again later:", e, flush=True)
            except Exception as e:  # a fault of the harness, not of the arm: not recorded, a second start runs it again
                return print("HARNESS ERROR", label[job[0]], *job[1:], repr(e)[:600], flush=True)
            with lock, out.open("a") as f:
                f.write(private(json.dumps(r, ensure_ascii=False)) + "\n")
            print(label[job[0]], *job[1:], r["winner"] if a.judge else f'{sum(r["checks"].values())}/{len(r["checks"])}, {r["questions"]} questions, {r["seconds"]:.0f}s ${r["usd"]:.2f}, grading ${r["grade_usd"]:.2f}, started {r["pressed"]}, resumed {r["resumed"]}, {r["plan_checks"]} plan checks, error: {bool(r["error"])}, fault: {bool(r["fault"])}', flush=True)

        with concurrent.futures.ThreadPoolExecutor(a.jobs) as pool:
            list(pool.map(go, jobs))
    sys.exit(stop.is_set())


if __name__ == "__main__":
    main()
