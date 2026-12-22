# Does skill-issue give better results?

Measured on 2026-12-22 with skill-issue 0.8.0. 1,140 runs, two models, graded by scripts that run the finished code.

**Short answer: it beats a bare request when the request is vague or the model is small. It does not beat adding "Ask me questions first if anything is unclear." to your request. With Sonnet 5.6 it does worse than that sentence, and costs three times as much.**

## Series 2: vague requests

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

## Series 1: small, clear requests

Twelve tasks such as "The split doesn't add up", on projects of one to four files. 10 runs per task and per arm.

| All checks pass | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| Request alone | 100% | 93.3% |
| Request + "check your work" | 100% | 95.8% |
| skill-issue | 98.3% | 99.2% |
| Median cost, alone / skill-issue | $0.042 / $0.157 | $0.003 / $0.086 |

With Sonnet there is nothing to gain: send the request as it is. With Haiku the gain over the request alone is 5.8 points (2 to 9), and nearly all of it comes from one task, slow-search: 3 of 10 alone, 10 of 10 with skill-issue.

## Limits

- The author of the plugin's benchmark also wrote the tasks and the owner's rules. The owner is a model, not a person.
- The apps are small. Nothing here measures a large codebase.
- `/prompt` always writes with Sonnet, so the Haiku rows are Sonnet writing for Haiku. That is where the cost comes from.
- The runs had no profile and no learned corrections, and other skills were hidden. Skill choice, memory and prompts for other AIs were not tested.
- Pilot runs showed faults in the harness, one in favour of skill-issue and others against it. They were fixed, the pilots thrown away, and the graders frozen in a commit before each main run. One series 2 run was done again because the simulated owner failed to answer.

## Run it yourself

    benchmarks/vague.py --prove                                    # graders fail the untouched app, pass the solution
    benchmarks/vague.py out.jsonl --runs 10                        # series 2, about $40 on Sonnet
    benchmarks/vague.py benchmarks/results/vague-sonnet-5-6.jsonl --report
    benchmarks/run.py out.jsonl --runs 10                          # series 1
    benchmarks/report.py benchmarks/results/sonnet-5-6.jsonl

It needs Linux with bubblewrap and a logged-in Claude Code. Every prompt, question, answer, reply and patch is in `benchmarks/results/`.
