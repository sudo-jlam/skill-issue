# Does skill-issue give better results?

Measured from 2026-12-22 to 25, on two models. Two things were measured: `/prompt` on one job in a small program (series 1 to 6, 2,380 runs, graded by scripts that run the finished code), and [`/cook` on whole projects](#whole-projects). The current version is 0.10.0, measured on Sonnet only. The latest Haiku numbers are from 0.9.0 (series 4).

**Short answer for `/prompt`: on vague requests it beats adding "Ask me questions first if anything is unclear." to your request, by 7 points in the latest series (95% of the checks against 88%, Sonnet 5.6) and by 14 in the one before. That sentence is free, though, and `/prompt` costs about 2.7 times as much and takes about 2.7 times as long. On small, clear requests there is nothing to gain with Sonnet.**

**Short answer for `/cook`: on four vague requests for a whole project, it met 85% of the owner's unsaid wishes against 67% for the request with that same sentence (76% against 61% on four earlier ones). Over the eight, its results looked better in 22 of 24 blind pairs. It takes about 20 minutes and $2.70 instead of 1 minute and $0.20. For a website it met no more wishes than the free sentence, but looked better.**

## Whole projects

Does `/cook` make a better website, app, game or feature than the same sentence typed into Claude Code? Each request is one vague sentence, such as "a website for my piano lessons" (an example, not one of the tasks). An owner played by an AI has 15 or 16 precise wishes and tells them only when asked. The finished result is opened in a real browser by a grader that does not know who built it and checks each wish. Then the screenshots of two results are compared in blind pairs, in both orders. Sonnet 5.6 everywhere, 3 runs per request. Times and costs hold the questions and the build, at API prices.

There are two sets of four requests: a site, an app, a game and a feature in an existing project. A Claude session that had not seen the changes to `/cook` wrote them, checked that a build that was told every wish passes, and committed them before the first run.

### Second set: 0.10.0

| Sonnet 5.6, 12 runs each | Wishes met | Questions | Median time | Median cost |
|---|---|---|---|---|
| The request alone | 42.9% (40 to 46) | 0 | 1 min | $0.11 |
| Request + "ask me questions first" | 67.0% (63 to 71) | 4 | 1 min | $0.19 |
| `/cook` | **84.7%** (82 to 88) | 12 | 22 min | $2.71 |

`/cook` is 17.7 points (12 to 23) above the request with questions, and wins 24 of the 24 blind pairs: 12 against the request alone, 12 against the request with questions.

| Wishes met, by kind | Request alone | Request + "ask me questions first" | `/cook` |
|---|---|---|---|
| Website | 12% | 73% | 73% |
| App | 50% | 65% | 83% |
| Game | 47% | 58% | 89% |
| Feature in an existing project | 62% | 73% | 94% |

**For the website it met no more wishes than the free sentence**, whose session asked 10 questions there. It looked better in all 3 pairs, for 14 times the price. If the four requests are drawn again too, the difference is 4 to 28 points: four requests say that it helps, not by how much on yours.

Changed after this measurement, and not measured again: the text under the map says that you need your phone to try a result made for it, and three repairs of how a changed plan is kept and how a test already accepted is guarded. Nothing about what it asks or how it builds.

### First set: 0.10.0, a few hours before

| Sonnet 5.6, 12 runs each | Wishes met | Questions | Median time | Median cost |
|---|---|---|---|---|
| The request alone | 45.5% (43 to 48) | 0 | 1 min | $0.13 |
| Request + "ask me questions first" | 60.7% (54 to 66) | 4 | 1 min | $0.21 |
| `/cook` before its rework (never released) | 58.7% (54 to 63) | 6 | 7 min | $1.07 |
| `/cook` | **76.1%** (71 to 81) | 12 | 19 min | $2.82 |

15.5 points (8 to 23) above the request with questions, and 17.4 (11 to 24) above its older self. In the blind pairs it won 12 of 12 against the request alone, 12 of 12 against its older self and 10 of 12 against the request with questions. Both losses were websites.

The website was its weakest kind: 62% of the wishes. It asked one fact at a time and missed the ones nobody thinks of: who is behind it, how one pays, when it is closed. So the last round of questions now always asks what is missing, and a website starts with one open question. That was tried on other requests, never on these. The first set had been looked at by then and could not judge the change, so a second one was written.

### What this does not show

- The owner is an AI that answers every question patiently and at once. A person may stop after five.
- Results were judged by Claude, in a browser and on screenshots. No person rated them.
- Only Sonnet 5.6. One real project with Opus 5.6, a to-do app, took 1 h 29 min and $14.75.
- Five checks of the second set can fail because of another one. They count the same for everybody.

The harness is `benchmarks/projects.py`, the results are in `benchmarks/results/projects-*.jsonl`.

## Series 6: `/prompt` in 0.10.0, on requests it had never seen

Eight requests on a small program for a window cleaning business. Written by a separate Claude session that was not told about the changes, after they were committed (`b647cba`), and committed before the first run (`f89caff`). 5 runs per task and per arm, Sonnet 5.6. Version 0.9.1 ran next to 0.10.0.

| Sonnet 5.6 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request + "ask me questions first" | 88.0% (87 to 89) | 27.5% | 44 s | $0.136 | $0.50 |
| skill-issue 0.9.1 | 90.7% (86 to 95) | 65.0% | 122 s | $0.369 | $0.44 |
| skill-issue 0.10.0 | **94.9%** (94 to 96) | **67.5%** | 118 s | $0.370 | $0.41 |

**These graders were repaired after the runs.** As first written they refused results that were right: a program that asks "are you sure?" and got no answer, or one wrong way to type a command that failed every check of a run. The session shuffled the 120 programs, took the names of the arms away and had six separate Claude readers judge every check that had failed. It repaired what they called unfair, in all arms alike, and made two checks stricter. Both versions of the results are in the repo. With the graders as first written:

| Checks passed | Repaired graders | Graders as first written |
|---|---|---|
| Request + "ask me questions first" | 88.0% | 73.9% |
| skill-issue 0.9.1 | 90.7% | 78.1% |
| skill-issue 0.10.0 | 94.9% | 80.3% |
| 0.10.0 against the sentence | **+6.8 (5 to 9)** | +6.3 (0 to 13), just clear of noise |
| 0.10.0 against 0.9.1 | +4.1 (-1 to 9), noise | +2.2 (-8 to 12), noise |

So 0.10.0 is better than the free sentence, and is not shown to be better than 0.9.1. These intervals hold for these eight tasks. If the tasks are drawn again too, the first difference is 3 to 11 with the repaired graders and -5 to 18 with the others.

What still fails: exceptions tied to the calendar, an upper limit on what a rule may do, the order of a list. One run of 0.9.1 built nothing, because it waited for a file the benchmark cannot give.

## Series 5: version 0.9.1, on requests it had never seen

Eight requests such as "add loan bikes" or "we lose money on the small repairs", on a small program for a bicycle repair shop. Written like series 4 by a separate Claude session that was not told about the skill or its changes, opened after the skill was committed (`e4a0413`), and committed before the first run (`237c618`). 10 runs per task and per arm, Sonnet 5.6 only. The request alone was not run.

| Sonnet 5.6 | Checks passed | Everything right | Median time | Median cost | Cost per perfect result |
|---|---|---|---|---|---|
| Request + "ask me questions first" | 74.6% (71 to 79) | 38.8% | 34 s | $0.118 | $0.30 |
| skill-issue | **88.4%** (85 to 92) | **67.5%** | 89 s | $0.307 | $0.45 |

The difference is +13.7 points (9 to 19). Whichever task is left out, it stays between +11.7 and +15.8, and its interval never reaches 0.

| Checks passed, by task | Request + "ask me questions first" | skill-issue |
|---|---|---|
| small-repairs | 72% | 100% |
| warranty | 98% | 100% |
| what-to-do-next | 98% | 100% |
| order-list | 89% | 97% |
| bikes-that-stay | 64% | 92% |
| angry-about-the-bill | 92% | 91% |
| till | 67% | 87% |
| loan-bikes | 18% | 40% |

What changed since 0.9.0: `/prompt` also asks when a number changes and what happens when nothing is left, and small changes no longer get `/code-review`. In series 3 and 4, the Sonnet runs whose prompt asked for that review had a median build of 105 s against 51 s, with no clear gain in checks. Those runs were not drawn at random, so this is a hint, not a proof.

What still fails:

- angry-about-the-bill: no skill-issue run is perfect, against 6 of 10 with the free sentence. The code also applies the new limit at pickup, so a bike whose bill was already over it is held back. In some runs the simulated owner had agreed to that when asked, but the grader counts it as a failure in all 10.
- loan-bikes: in most runs the owner has to register the loan bikes before lending one, when they only want to type `lend 4`.
- till: 6 runs of 10 miss that cash is rounded to 0.05.

## Series 4: version 0.9.0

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

- The owner is a model, not a person, and Claude wrote the tasks: the session that built this benchmark for series 1 and 2, a session blind to the skill for series 3 to 6 and for the whole projects.
- The apps are small, about 500 lines. Nothing here measures a large codebase.
- `/prompt` always writes with Sonnet, so the Haiku rows are Sonnet writing for Haiku. That is where the cost comes from.
- The runs had no profile and no learned corrections, and other skills were hidden. Skill choice, memory and prompts for other AIs were not tested.
- Pilot runs showed faults in the harness, one in favour of skill-issue and others against it. They were fixed, the pilots thrown away, and the graders frozen in a commit before each main run (repaired afterwards in series 6, with both results given). Four runs with the one-line sentence were done again because the simulated owner failed to answer.

## Run it yourself

    benchmarks/vague.py --set bakery --prove                       # graders fail the untouched app, pass the solution
    benchmarks/vague.py out.jsonl --set bakery --runs 10           # series 4, about $50 on Sonnet
    benchmarks/vague.py benchmarks/results/bakery-sonnet-5-6.jsonl --set bakery --report
    benchmarks/run.py out.jsonl --runs 10                          # series 1
    benchmarks/report.py benchmarks/results/sonnet-5-6.jsonl

`--set studio` is series 2, `--set rental` is series 3, `--set bikes` is series 5 (run with `--arms raw+ask,skill-issue`) and `--set windows` is series 6. The whole projects have their own script, `benchmarks/projects.py --set frozen`; its first lines say what to install. It needs Linux with bubblewrap and a logged-in Claude Code. Every prompt, question, answer, reply and patch is in `benchmarks/results/`.
