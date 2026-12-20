# Evals

## Before each commit

```
claude plugin validate . --strict
claude plugin test .
scripts/test-signals.sh
```

`scripts/test-signals.sh` runs `skills/skills/signals.sh` on fixture transcripts and checks its counts.

## Eval cases

Cases live in [evals/](../evals/), one folder per case with a `case.yaml`. Results go to `evals/results/`, which is gitignored.

Run them from the repo root with one command. It runs every case once, prints score, time, tokens and USD per case from each run's own trace, and deletes the run folders it kept:

```
scripts/eval-numbers.sh -j 4
```

- `--case <glob>` picks cases. Given twice, only the last `--case` counts.
- `--max-cost-usd` caps the spend; the script sets $5 by default.
- The script uses `--ablation none`. Run `claude plugin eval` by hand for the no-plugin arm.

A `/prompt` case costs about $0.15 with the judge and a setup case about $0.25, so a pass of 24 cases costs about $4. `/prompt` runs on Sonnet whatever `--model` says: its `model: sonnet` frontmatter wins.

## Fixture runs

Eval runs deny reads of the plugin data folder and, without a sandbox backend, the shell, so they cannot test what depends on that folder. `scripts/fixture-runs.sh` runs `/prompt`, setup and `/skill-issue:skills` through `claude -p` instead, with a fake `claude` first on PATH that answers `plugin list` from fixtures and refuses installs, and a throwaway data folder (`skill-issue-inline`):

```
scripts/fixture-runs.sh first-run update setup-installed skills-7day
```

- `first-run`: the prompt comes before the setup offer.
- `update`: with `.version` at 0.0.1, the reply says "Updated to <version>".
- `setup-installed`: setup does not offer a tool already installed.
- `skills-7day`: the 7-day check shows counts before and after and flags overlapping tools.

Each run is capped at $0.80; the four cost about $0.60 on Sonnet.

## Full pass with the session tools, 2026-12-20

24 cases, the 20 below plus `first-run-setup-offer`, `setup-offer-fits`, `setup-offer-none` and `setup-teacher`. Sonnet 5.5, one run each, after the code review fixes: 95.5%, $3.98 with the judge (94.8% before them). The four new cases scored 100%. The graders that failed (has-check, loop-content, no-invented-facts, offers-best-skill, pr-content, reply-in-french, target-fit) are of the same kinds as in the pass below and change from run to run.

## Session tools, 2026-12-20

A session tool is a plugin whose hooks or MCP server act in every session (the `#session` lines of the catalog). `scripts/session-tool-gain.sh` runs the same task twice in a fresh folder, without and with the tool, isolated from your installed plugins (`--setting-sources project`, the tool loaded with `--plugin-dir` for that run only), and prints input tokens, output tokens, USD, reply size and code lines per arm:

```
RUNS=3 scripts/session-tool-gain.sh ~/.claude/plugins/cache/caveman/caveman/5.1.0 reply
```

Tasks live in `scripts/gain-tasks/`: `reply` (an explanation, for reply length), `code` (a small function, for code size), `big-output` (a generated 3,000-line log, for context use). Each run is capped at $0.50. Claude Code 2.1.353, Sonnet 5.5, medians of 3 runs unless noted. Input counts cache reads and writes.

| Tool | Version | Task | Without | With | Change |
|---|---|---|---|---|---|
| caveman | 5.1.0 | reply: output tokens | 1,190 | 1,039 | -13% |
| caveman | 5.1.0 | reply: input tokens, one turn | 19,077 | 21,015 | +1,938 a request |
| caveman | 5.1.0 | reply: USD | 0.042 | 0.048 | +14% |
| ponytail | 5.3.3 | code: code lines | 31 | 12 | -61% |
| ponytail | 5.3.3 | code: output tokens | 710 | 890 | +25% |
| ponytail | 5.3.3 | code: turns | 1 | 2 to 4 | more turns |
| ponytail | 5.3.3 | code: USD | 0.037 | 0.056 | +51% |
| ponytail | 5.3.3 | reply, 1 run: output tokens | 1,080 | 660 | -39% |
| ponytail | 5.3.3 | reply, 1 run: input tokens, one turn | 19,079 | 22,463 | +3,384 a request |
| context-mode | 2.2.21 | big-output: input tokens | 141,344 | 71,035 | -50% |
| context-mode | 2.2.21 | big-output: output tokens | 1,226 | 700 | -43% |
| context-mode | 2.2.21 | big-output: turns | 7 | 3 | fewer turns |
| context-mode | 2.2.21 | big-output: USD | 0.071 | 0.058 | -18% |

- caveman shortens replies, but on a one-turn task the text it adds to every request costs more than it saves. In a long session that text is read from the cache at a tenth of the price while every reply stays shorter, so it pays off when replies are long and many.
- ponytail writes much less code, at the price of extra turns on a small task. The cost figure is for a one-function task; on real changes the saving in code to review is the point, and it is not measured here.
- context-mode needs Node 24.15 or later; measured with Node 24.22.3. On the log task it keeps the raw log out of the context: every run with it took 3 turns and about 71k input tokens, while runs without it took 5 to 17 turns and 116k to 260k. Its own benchmarks are not repeated here.
- These are single tasks on one machine and one model; gains differ by user, which is why setup offers a tool only on a matching signal and `/skill-issue:skills` checks it after 7 days.

## Results, 2026-12-20

Claude Code 2.1.353, one run per case, `--ablation none`, judge Sonnet.

| Pass | Model | Score | Cost with the judge |
|---|---|---|---|
| First pass | Sonnet 5.5 | 88.7% | $2.93 |
| After the fixes | Sonnet 5.5 | 95.3% | $2.81 |
| After the fixes | Opus 5.5 | 95.3% | $6.30 |

The fixes changed the skill and three graders (improve-prompt, learn-redis, design-premium), so the first pass is not scored on exactly the same graders. Opus scores the same as Sonnet, takes twice as long and costs about 2.7 times as much, so `/prompt` stays on Sonnet. For the Opus pass, the frontmatter was set to `model: opus` and then set back. The earlier comparison (Sonnet 101/108, Opus 102/108 on 16 shared cases) did not record which 16 cases it used, so this 20-case comparison replaces it.

Per run, from each run's own result line, without the judge or the eval harness. Input counts cache reads and writes.

| Per run | Sonnet min | Sonnet median | Sonnet max | Opus median |
|---|---|---|---|---|
| Time to the prompt | 11.2 s | 17.4 s | 26.9 s | 34.1 s |
| Input tokens | 36,165 | 63,203 | 108,588 | 122,260 |
| Output tokens | 1,278 | 2,287 | 4,221 | 3,816 |
| USD | 0.064 | 0.099 | 0.127 | 0.270 |

Goals from `SKILL.md`:

- Prompt under 1 minute: met by every run, on both models.
- First question under 15 seconds: eval runs are headless and cannot ask, so the time measured is the time to the end of the step 1 reads, the point where the question would be asked. On Sonnet: median 10.8 s, max 14.6 s, so every run reached it under 15 s. When a run went from the reads straight to its final message, that message's timestamp includes the drafting, so the number is an upper bound.

Context use: `SKILL.md` (14.5 kB) plus the repo files a run read came to 16.2 to 28.2 kB, median 20.3 kB (about 5k tokens). Every run stayed within the budget in `.claude/CLAUDE.md`: no run read the catalog whole (only `#<type>` greps), `notes/anthropic.md` is 7.0 kB against 7 kB, `notes/openai.md` 3.9 kB and `notes/google.md` 4.0 kB against 4 kB. The Anthropic and Google notes are at their limit.

| Case | Sonnet, first | Sonnet, after | Opus, after | Time | Input | Output | USD |
|---|---|---|---|---|---|---|---|
| anim-jank | 71% | 100% | 100% | 20.8 s | 108,588 | 2,612 | 0.102 |
| chatgpt-meals | 100% | 100% | 100% | 15.0 s | 36,165 | 1,929 | 0.071 |
| design-gap | 100% | 100% | 100% | 17.6 s | 67,159 | 2,305 | 0.103 |
| design-premium | 75% | 100% | 88% | 21.6 s | 66,648 | 2,665 | 0.105 |
| game-mod-freeze | 75% | 88% | 88% | 20.0 s | 59,547 | 2,413 | 0.088 |
| improve-prompt | 86% | 100% | 100% | 24.8 s | 87,457 | 3,630 | 0.114 |
| learn-notes | 100% | 100% | 86% | 12.9 s | 38,773 | 1,744 | 0.080 |
| learn-redis | 83% | 100% | 100% | 15.2 s | 37,192 | 1,971 | 0.076 |
| linux-black-screen | 86% | 100% | 100% | 24.4 s | 82,107 | 3,526 | 0.106 |
| loop-budget | 100% | 100% | 86% | 26.9 s | 66,851 | 3,983 | 0.121 |
| non-native-english | 83% | 100% | 100% | 16.5 s | 66,913 | 2,098 | 0.100 |
| ops-nvidia | 100% | 100% | 100% | 26.9 s | 91,875 | 4,221 | 0.127 |
| pr-blur | 88% | 88% | 100% | 15.8 s | 59,758 | 2,326 | 0.089 |
| rewrite-voice | 100% | 100% | 100% | 11.2 s | 36,198 | 1,278 | 0.064 |
| ship-release | 100% | 100% | 100% | 18.1 s | 78,966 | 2,269 | 0.087 |
| site-resto | 71% | 86% | 100% | 18.5 s | 42,113 | 2,349 | 0.099 |
| task-orbit | 100% | 88% | 88% | 16.5 s | 42,352 | 2,188 | 0.098 |
| teacher-quiz | 83% | 100% | 100% | 13.4 s | 38,913 | 1,776 | 0.081 |
| ui-tweak-screenshot | 86% | 71% | 86% | 11.6 s | 36,869 | 1,488 | 0.069 |
| vibe-app | 86% | 86% | 86% | 17.2 s | 66,914 | 2,137 | 0.100 |

Time, tokens and USD are from the Sonnet pass after the fixes.

Failures left, after the fixes. The judge's reasons were checked by asking it again:

- no-invented-facts (task-orbit, ui-tweak-screenshot, site-resto, vibe-app, design-premium): the judge flags facts that the request implies ("QML" for a Quickshell plugin, a "popup" the user named) or a skill named from the session list, and a second judge often passes the same prompt.
- light-path (ui-tweak-screenshot): the judge reads "use a flat solid fill" as more than a tweak.
- debug-method (game-mod-freeze): split between runs; a second judge passed the same prompt.
- offers-best-skill (pr-blur): the run picks the code-review need over the writing-a-PR need, so it never offers the `pr` skill.

| Case | Tag | What it checks |
|---|---|---|
| anim-jank | v04 | Janky animation while scrolling |
| chatgpt-meals | v04 | Prompt meant for ChatGPT, not Claude Code |
| design-gap | smoke | Spacing fix with a vague taste word, phrased like a real user request |
| design-premium | v04 | Rework a design that looks generic and AI-made |
| game-mod-freeze | v04 | Game freezes after installing a mod on Linux |
| improve-prompt | v04 | Improve a pasted prompt full of folklore |
| learn-notes | v04 | Student revising from their own course notes (tutor mode) |
| learn-redis | smoke | Learning request from a student, phrased like a real user request |
| linux-black-screen | v04 | Black screen after a GPU driver update, only a TTY left |
| loop-budget | v04 | Long unattended migration with a budget |
| non-native-english | v04 | Non-native English speaker asking for a photo rename script |
| ops-nvidia | smoke | Black screen after a driver update, phrased like a real user request |
| pr-blur | smoke | Pull request for a visual fix, phrased like a real user request |
| rewrite-voice | v04 | Rewrite a supplied text and keep the voice |
| ship-release | v04 | Release and push in the usual house style |
| site-resto | v04 | Restaurant website for a non-developer owner |
| task-orbit | smoke | Feature request for a Bluetooth panel plugin, phrased like a real user request |
| teacher-quiz | v04 | Teacher asking for a quiz with an answer key |
| ui-tweak-screenshot | v04 | Small UI change described from a screenshot |
| vibe-app | v04 | Vibe coder asking for an app like an existing product |
