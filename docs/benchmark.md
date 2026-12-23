# Does skill-issue give better results?

Measured on 2026-12-22 and 23. 2,100 runs, two models, graded by scripts that run the finished code. Series 4 measures the current version.

**Short answer: on vague requests, 96% of the checks pass with skill-issue, on both models. The request alone passes 60% with Sonnet 5.6 and 35% with Haiku 5.5. Adding "Ask me questions first if anything is unclear." to your request is free and gets much of the way: 87% with Sonnet, 66% with Haiku. With Haiku, skill-issue clearly beats that sentence. With Sonnet, its lead comes from one task out of eight. On small, clear requests there is nothing to gain with Sonnet.**

## Series 4: the current version, on requests it had never seen

Eight requests such as "we keep promising more than we can bake" or "the takings are never what I count in the evening", on a small order book for a bakery. A simulated owner has exact rules in mind and gives one only when asked. 10 runs per task and per arm.

The requests, the rules and the graders were written by a separate Claude session that was not told about the skill or its changes. They were opened only after the skill was committed (`9c2f7cf`), and committed before the first run (`8902803`).

| Sonnet 5.6 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request alone | 59.9% (58 to 62) | 18.8% | 25 s | $0.094 | $0.51 |
| Request + "ask me questions first" | 86.7% (84 to 89) | 61.3% | 34 s | $0.118 | $0.20 |
| skill-issue | **96.4%** (95 to 97) | **70.0%** | 115 s | $0.379 | $0.57 |

| Haiku 5.5 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request alone | 34.5% (32 to 37) | 0% | 25 s | $0.008 | none |
| Request + "ask me questions first" | 65.8% (60 to 71) | 21.2% | 39 s | $0.010 | $0.05 |
| skill-issue | **95.8%** (94 to 97) | **71.2%** | 184 s | $0.179 | $0.26 |

Difference in checks passed, in points, with its 95% interval:

| skill-issue against | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| the request alone | +36.5 (34 to 39) | +61.2 (58 to 64) |
| the request + "ask me questions first" | +9.7 (7 to 12) | +30.0 (24 to 36) |
| the same, without the voucher task | **+1.5 (-1 to 4), noise** | +31.9 (26 to 38) |

Read the last row before quoting the Sonnet number. In the voucher task the owner wants to type `voucher 50.00`. skill-issue asks for the exact command. With the free sentence, Sonnet built a command of its own, such as `voucher sell 50.00`, in all 10 runs and failed most checks of that task. On the seven other tasks the free sentence does as well, at a third of the price. With Haiku the gain holds whichever task is left out.

What still fails: 3 skill-issue runs in 10 miss at least one detail. With Sonnet, 9 runs of 10 did not cancel an order with nothing left in it, and all 10 missed that the bakery bakes twice as much on Saturdays.

## Series 3: the first fixes, not enough

Series 2 (below) showed that 0.8.0 asked worse questions than the free sentence. The first round of fixes was tested on eight blind requests for a tool rental shop, written the same way.

| Checks passed | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| Request alone | 68.2% | 44.3% |
| Request + "ask me questions first" | 84.6% | 62.6% |
| skill-issue, first fixes | 82.4% | 80.3% |
| skill-issue against the sentence | -2.2 (-8 to 4), noise | +17.7 (11 to 25) |

It still missed exact commands, small amounts and closed days, and it let odd results of a rule pass without a word, such as six days costing more than seven. Those were fixed next. The fixes were tuned on this set, so it could not judge them, and series 4 was written.

## Series 2: version 0.8.0, vague requests

Seven requests such as "add a waiting list" or "people complain about the reminders, fix it", on a small booking app. A simulated owner has exact rules in mind and gives one only when asked. 10 runs per task and per arm.

| Sonnet 5.6 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request alone | 82.4% (80 to 85) | 34.3% | 25 s | $0.097 | $0.27 |
| Request + "ask me questions first" | **92.2%** (91 to 93) | **60.0%** | 25 s | $0.097 | $0.18 |
| skill-issue | 87.7% (85 to 90) | 45.7% | 75 s | $0.284 | $0.80 |

| Haiku 5.5 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request alone | 60.6% (57 to 64) | 7.1% | 32 s | $0.009 | $0.13 |
| Request + "ask me questions first" | 85.9% (84 to 88) | 42.9% | 34 s | $0.010 | $0.02 |
| skill-issue | 87.4% (84 to 90) | 50.0% | 122 s | $0.146 | $0.33 |

Difference in checks passed, in points, with its 95% interval:

| skill-issue against | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| the request alone | +5.3 (2 to 9) | +26.8 (22 to 31) |
| the request + "ask me questions first" | **-4.5 (-7 to -2)** | +1.5 (-2 to 5), noise |

Why it loses on Sonnet: it asks as many questions as the one-line version, but worse ones. 30% of its questions got "your call" as the answer, against 17%. Some asked where the work should land instead of what the owner wanted. On the reminders task it missed the 24-hour rule in 4 runs of 10, against 1.

No arm asked everything. With Sonnet, none of the 30 student-discount runs found out that the discount is for daytime classes only.

## Series 1: version 0.8.0, small and clear requests

Twelve tasks such as "The split doesn't add up", on projects of one to four files. 10 runs per task and per arm.

| All checks pass | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| Request alone | 100% | 93.3% |
| Request + "check your work" | 100% | 95.8% |
| skill-issue | 98.3% | 99.2% |
| Median cost, alone / skill-issue | $0.042 / $0.157 | $0.003 / $0.086 |

With Sonnet there is nothing to gain: send the request as it is. With Haiku the gain over the request alone is 5.8 points (2 to 9), and nearly all of it comes from one task, slow-search: 3 of 10 alone, 10 of 10 with skill-issue.

## Limits

- The owner is a model, not a person, and Claude wrote the tasks: the session that built this benchmark for series 1 and 2, a session blind to the skill for series 3 and 4.
- The apps are small, about 500 lines. Nothing here measures a large codebase.
- `/prompt` always writes with Sonnet, so the Haiku rows are Sonnet writing for Haiku. That is where the cost comes from.
- The runs had no profile and no learned corrections, and other skills were hidden. Skill choice, memory and prompts for other AIs were not tested.
- Pilot runs showed faults in the harness, one in favour of skill-issue and others against it. They were fixed, the pilots thrown away, and the graders frozen in a commit before each main run. Four runs with the one-line sentence were done again because the simulated owner failed to answer.

## Run it yourself

    benchmarks/vague.py --set bakery --prove                       # graders fail the untouched app, pass the solution
    benchmarks/vague.py out.jsonl --set bakery --runs 10           # series 4, about $50 on Sonnet
    benchmarks/vague.py benchmarks/results/bakery-sonnet-5-6.jsonl --set bakery --report
    benchmarks/run.py out.jsonl --runs 10                          # series 1
    benchmarks/report.py benchmarks/results/sonnet-5-6.jsonl

`--set studio` is series 2 and `--set rental` is series 3. It needs Linux with bubblewrap and a logged-in Claude Code. Every prompt, question, answer, reply and patch is in `benchmarks/results/`.
