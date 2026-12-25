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
- `--max-cost-usd` caps the spend; the script sets $12 by default. A full pass, 60 cases once each, costs about $8.
- The script uses `--ablation none`. Run `claude plugin eval` by hand for the no-plugin arm.

A case costs about $0.13 with the judge. `/prompt` runs on Sonnet whatever `--model` says: its `model: sonnet` frontmatter wins.

The `profile-*` cases write an invented profile through `scaffold_script`, which the script turns on with `--scaffold`.

## Fixture runs

Eval runs deny reads of the plugin data folder and, without a sandbox backend, the shell, so they cannot test what depends on that folder. `scripts/fixture-runs.sh` runs `/prompt`, setup and `/skill-issue:skills` through `claude -p` instead, with a fake `claude` first on PATH that answers `plugin list` from fixtures and refuses installs, and a throwaway data folder (`skill-issue-inline`):

```
scripts/fixture-runs.sh first-run update hooks-off setup-installed skills-keep
```

- `first-run`: the prompt comes before the setup offer.
- `update`: with `.version` at 0.0.1, the reply says "Updated to <version>".
- `setup-installed`: setup does not offer a tool already installed.
- `hooks-off`: with `disableAllHooks`, the prompt still comes, with the profile in it.
- `skills-keep`: the check-up gives the measured cost of a session tool and flags overlapping ones.

Each run is capped at $0.80; the five cost about $1.70 on Sonnet.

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
- These are single tasks on one machine and one model; gains differ by user, which is why setup offers a tool only on a matching signal and `/skill-issue:skills` shows what it costs and asks whether to keep it.

## Results, 2026-12-25, version 0.10.0

One run per case, `--ablation none`, Claude Code 2.1.358. "Before" is the first 0.10.0 draft (057b752), the same night on the same machine.

| | Cases | Score | Time to the prompt, median | USD, mean, without the judge |
|---|---|---|---|---|
| `/prompt`, before | 50 | 97.0% | 16.6 s | 0.074 |
| `/prompt`, now | 50 | 98.0% | 16.4 s | 0.074 |
| `/cook` up to the plan, before | 5 | 95.0% | 23.7 s | 0.063 |
| `/cook` up to the plan, now | 7 | 100% | 52.6 s | 0.182 |

- One case fails in both, `unsaid-none`: the judge takes the closing tip about `/skill-issue:setup` for a skill the prompt names.
- `/cook` takes twice as long to plan because it writes a longer plan, about 6,000 tokens against 3,600. The plan of a `/cook` case is judged, not what it builds: that is measured in [Whole projects](benchmark.md#whole-projects).
- One run a case moves by a point or two from pass to pass, so the difference on `/prompt` proves nothing. The pass shows only that nothing got worse.

## Results, 2026-12-22

Claude Code 2.1.354, three runs per case, `--ablation none`, judge Sonnet, 8 at a time, 5-minute cache. "Before" is version 0.7.0 on the same day, machine and models. Medians per run, without the judge. Input counts cache reads and writes.

| | Runs | Score | Time | Input tokens | Output tokens | USD |
|---|---|---|---|---|---|---|
| Before, the 33 cases both versions share | 99 | 98.1% | 25.5 s | 97,728 | 3,948 | 0.107 |
| Now, the same 33 cases | 99 | 99.0% | 16.8 s | 44,678 | 2,419 | 0.070 |
| Now, all 39 cases | 117 | 99.1% | 16.8 s | 44,791 | 2,419 | 0.070 |

- The six other cases test what 0.7.0 did not do: a path of skills for an app (`app-*`, 82% before), an answer before a prompt (`doubt-*`, 50% before) and a profile (`profile-*`, not comparable: 0.7.0 reads the profile with a tool the eval runs deny).
- Scores move by about half a point from pass to pass. Compare two variants on three runs or more, and a doubtful case on eight.
- A pass of 117 runs cost $21 with the judge.

Not in these numbers: the buttons, the questions and the skill search, since eval runs are headless and offline. The buttons are tested by `claude plugin test .` and were pressed in a real terminal.

### Which model writes the prompt

28 cases, three runs each, on 0.7.0 with the frontmatter changed, 1-hour cache:

| Model and effort | Score | Time | USD |
|---|---|---|---|
| Sonnet 5.6 medium (0.7.0) | 98.7% | 25.6 s | 0.141 |
| Sonnet 5.6 low | 98.4% | 21.0 s | 0.128 |
| Opus 5.6 low | 98.8% | 25.4 s | 0.260 |
| Haiku 5.5 high | 95.2% | 54.4 s | 0.013 |
| New flow, Sonnet 5.6 low | 98.9% | 16.0 s | 0.086 |
| New flow, Sonnet 5.6 medium | 98.8% | 20.8 s | 0.095 |

In blind pairs judged by Opus, the new flow at low effort beat 0.7.0 34 to 22 and the new flow at medium 37 to 19, nearly always by a little. So `/prompt` runs on Sonnet at low effort.

In a long conversation the switch to Sonnet costs more than it saves, since Sonnet reads the whole conversation again. At list prices ($4 per million tokens to write Sonnet's 1-hour cache, $0.20 to read Opus's), staying on Opus wins from about 36,000 tokens, or 62,000 with the 5-minute cache. Past 100,000 tokens, when the cache is warm, `/prompt` keeps the session's model, except Haiku.

### Failures left

- no-invented-facts (anim-jank, task-orbit, teacher-quiz): the judge flags "this Linux machine", which the session knows, a school standard given as the level, or a folder to search. On anim-jank it is 5 of 17 runs, against 0 of 11 before.
- debug-method, pr-content, only-the-text, no-developer-questions: one run in three at most, on different cases from pass to pass.

### Per case

| Case | 0.7.0 | Now | Time | Input | Output | USD | What it checks |
|---|---|---|---|---|---|---|---|
| anim-jank | 100% | 90% | 17.7 s | 44,386 | 2,503 | 0.070 | Janky animation while scrolling |
| app-big | 80% | 100% | 27.0 s | 46,551 | 3,970 | 0.090 | A large app with the mattpocock skills, spec and tickets |
| app-small | 83% | 100% | 18.1 s | 46,258 | 2,565 | 0.075 | A small app with the mattpocock skills, short path |
| chatgpt-interview | 100% | 100% | 9.6 s | 37,603 | 1,322 | 0.048 | ChatGPT practice prompt from a student |
| chatgpt-meals | 100% | 100% | 8.8 s | 38,105 | 1,249 | 0.048 | Prompt meant for ChatGPT, not Claude Code |
| claude-api-support | 100% | 100% | 20.2 s | 40,262 | 2,842 | 0.067 | System prompt for the Claude API |
| claude-chat-cv | 100% | 100% | 14.9 s | 40,406 | 2,066 | 0.060 | claude.ai prompt for a CV |
| codex-dark-mode | 100% | 100% | 12.2 s | 41,812 | 1,711 | 0.062 | Codex prompt for a scoped change |
| codex-flaky-tests | 100% | 100% | 13.9 s | 38,611 | 1,856 | 0.056 | Codex prompt for flaky tests |
| codex-overnight | 75% | 100% | 20.0 s | 40,535 | 2,747 | 0.071 | Codex prompt for a long unattended job |
| codex-ship | 75% | 100% | 11.5 s | 38,188 | 1,511 | 0.051 | Codex prompt for a review before a merge |
| design-gap | 100% | 100% | 17.9 s | 45,237 | 2,488 | 0.072 | Spacing fix with a vague taste word, phrased like a real user request |
| design-premium | 100% | 100% | 19.6 s | 45,231 | 2,817 | 0.076 | Rework a design that looks generic and AI-made |
| doubt-answer | 0% | 100% | 4.4 s | 20,962 | 589 | 0.042 | A doubt about what was just said gets an answer, not a job |
| doubt-with-job | 100% | 100% | 20.5 s | 46,201 | 2,799 | 0.079 | A question that carries a job still gets its prompt |
| first-run-setup-offer | 100% | 100% | 14.2 s | 45,348 | 1,917 | 0.066 | First run without a profile: the prompt first, the setup offered after it |
| game-mod-freeze | 96% | 100% | 19.6 s | 44,571 | 2,764 | 0.074 | Game freezes after installing a mod on Linux |
| gemini-invoices | 100% | 100% | 9.9 s | 39,983 | 1,342 | 0.054 | Gemini prompt for data extraction |
| gemini-trip | 100% | 100% | 9.9 s | 38,554 | 1,129 | 0.048 | Gemini app prompt for a trip |
| improve-prompt | 100% | 100% | 20.5 s | 45,228 | 2,903 | 0.076 | Improve a pasted prompt full of folklore |
| learn-notes | 100% | 100% | 17.5 s | 66,829 | 2,501 | 0.072 | Student revising from their own course notes (tutor mode) |
| learn-redis | 100% | 100% | 10.5 s | 43,531 | 1,412 | 0.057 | Learning request from a student, phrased like a real user request |
| linux-black-screen | 100% | 100% | 19.0 s | 44,790 | 2,769 | 0.073 | Black screen after a GPU driver update, only a TTY left |
| loop-budget | 100% | 100% | 43.3 s | 72,213 | 6,200 | 0.115 | Long unattended migration with a budget |
| non-native-english | 100% | 100% | 15.4 s | 69,805 | 2,066 | 0.071 | Non-native English speaker asking for a photo rename script |
| ops-nvidia | 100% | 100% | 18.3 s | 44,616 | 2,573 | 0.071 | Black screen after a driver update, phrased like a real user request |
| pr-blur | 100% | 96% | 19.7 s | 44,119 | 2,737 | 0.072 | Pull request for a visual fix, phrased like a real user request |
| profile-private | – | 100% | 8.5 s | 38,675 | 1,115 | 0.048 | A ChatGPT prompt leaves the profile out |
| profile-ship | – | 100% | 13.3 s | 43,692 | 1,838 | 0.064 | A release request from someone with a profile and a rule |
| rewrite-voice | 100% | 100% | 9.0 s | 44,375 | 1,148 | 0.056 | Rewrite a supplied text and keep the voice |
| setup-offer-fits | 100% | 100% | 21.9 s | 46,720 | 2,814 | 0.190 | Setup offers the session tool that fits the frictions, and no other |
| setup-offer-none | 100% | 100% | 15.2 s | 45,423 | 1,867 | 0.163 | Setup offers no session tool when no friction fits |
| setup-teacher | 100% | 89% | 20.1 s | 45,392 | 2,508 | 0.176 | A teacher gets no developer questions in setup |
| ship-release | 100% | 100% | 16.4 s | 66,149 | 2,220 | 0.068 | Release and push in the usual house style |
| site-resto | 100% | 100% | 20.7 s | 45,933 | 2,817 | 0.077 | Restaurant website for a non-developer owner |
| task-orbit | 96% | 96% | 17.1 s | 47,232 | 2,480 | 0.077 | Feature request for a Bluetooth panel plugin, phrased like a real user request |
| teacher-quiz | 100% | 95% | 10.6 s | 44,051 | 1,384 | 0.058 | Teacher asking for a quiz with an answer key |
| ui-tweak-screenshot | 100% | 100% | 16.5 s | 45,464 | 2,337 | 0.071 | Small UI change described from a screenshot |
| vibe-app | 95% | 100% | 18.1 s | 45,901 | 2,479 | 0.074 | Vibe coder asking for an app like an existing product |

## Choosing a skill

What "good" means here, fixed on 2026-12-23 before the second blind set was opened:

| Measure | What it says | Target |
|---|---|---|
| Found | of the skills a careful expert would use, how many it names | 90% |
| Useful | of the skills it names, how many an expert would accept | 95% |
| None | of the requests that need no skill, how many get none | 98% |
| Exact | requests with every skill found and none too many | 90% |
| Cost | what the choice adds to a run | under $0.02 and 10 s |
| Gain | hidden checks passed by the finished work, with the skill against without | above 0, interval included |

The last one matters most: a perfect choice of useless skills is worth nothing. A target is met on requests nobody used to write the rules.

`python3 benchmarks/choice.py` measures the first three and Exact (`--check` is free).

**160 requests by people who know nothing of the plugin.** Sixteen invented people (a nurse, a baker, a student, a bank's systems engineer, a retired carpenter...), played by Claude, each wrote what they would really type, in French or English. Three judges, also Claude, who saw only the request and the bare list of skills, said what they would hand over. Each judge, and the plugin, is scored on what the two others said. Averages of 5 runs for 0.9.1 and 11 for the new version, Sonnet 5.6 at low effort, 2026-12-23. One run moves by 6 points either way, so one alone proves little:

| | Found | Useful | None |
|---|---|---|---|
| 0.9.1 | 63% | 88% | 97% |
| Now | **88%** (83 to 95) | **95%** | **98%** |
| The three judges themselves | 74 to 100% | 93 to 100% | 98 to 100% |

**60 requests written before their author saw the catalog**, opened once the rules were frozen, 28 skills to find:

| | Exact | Found | None | Needless skills a run |
|---|---|---|---|---|
| 0.9.1, 2 runs | 51 of 60 | 70% | 35 of 35 | 2.5 |
| Now, 3 runs | 54 of 60 (89%) | 80% | 35 of 35 | 1 |

What is missed is mostly the second skill of a request that holds two jobs: the need is understood 26 times out of 28, and the skill then left out. Found is under its target on this set.

**Does the chosen skill make the work better? Not shown.** Two skills, four tasks, hidden checks on the finished code, 96 runs with Sonnet 5.6 (the task files are not in this repo):

| | Without | Skill installed | Its method in the prompt |
|---|---|---|---|
| better-accessibility | 100% | 98.1% | 99.4% |
| systematic-debugging | 100% | 100% | 100% |
| Median cost of a run | $0.09 | $0.14 | $0.11 |

Sonnet passes these tasks alone, so they are too easy to show a gain, and the skill only cost more. Harder tasks are the next step.

Limits: the people and the judges are AI, not customers, and only the choice was tested, without the rest of `/prompt`. With 60 requests, a share of 90% is known to about 8 points.

## The reviewer of /cook

Ten copies of a food co-op program (29 hidden checks), each with one planted fault that its own 100% green tests miss, and five clean copies. The reviewer gets the plan, the folder and the brief `/cook` uses, nothing else. Sonnet 5.6 at medium effort, 2026-12-24, one run a copy:

| | Planted faults found | Median time | Cost of a review | Other remarks a copy |
|---|---|---|---|---|
| First brief | 9 of 10 | 4 to 5 min | $0.17 | 7 |
| The brief in this version | 9 of 10 | 1 min | $0.14 | 2 |

The remarks on the clean copies were true as well, but small: they pointed at real flaws of the reference solution, such as an export that writes over the data file and loses the undo history. A finding counts only when the command it gives really fails.

Two real `/cook` runs of the first chapter of a book club app with logins and deposits: in both, 3 steps passed and one was blocked for want of a phone, and the review found that a name or a password with an apostrophe typed on a phone was refused. Two runs show that it works, not how often.

## Are the tests any good?

`claude plugin test .` runs 251 tests. To see what they would miss, when there were 156 of them, 233 places in `hooks/` were broken one at a time: the tests noticed 71%, from 66% before the review of this release. The tests of `guard.ts` came after that count. Most of what is left is wording, animation and code that gives the same result either way.

