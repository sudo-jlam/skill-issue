# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.10.0] - 2026-12-25

### Added

- `/cook <a big thing>` (short for `/skill-issue:cook`): a game, a website, an app or a big feature from one sentence, built in one go. It asks what makes the project yours in rounds of up to 4 questions (the moment of use, what "modern" or "fun" means to you, the rules and their exceptions; the last round is always what would disappoint you and what it forgot to ask), decides the look in full, and shows the map of the whole work, still empty, with a Start button. Audits and migrations work too.
- Before you see the result, a new Claude opens it at phone and desktop width, uses it and lists what a demanding customer would send back. That is repaired, then another new Claude looks again.
- The plugin runs the check of each step itself, the one you approved with Start. A step is ticked only when its command passed; what was only looked at or chosen has its own mark, and a box ticked by Claude alone counts for nothing. Every passed check runs again at the end, and after each chapter when you chose to stop there.
- Start goes to the end. "Stop after each chapter" gives you something to try and a Continue button each time.
- `/cook` alone comes back to the unfinished project of the folder: its map, its last screenshot and the next small step. A plan you never started is kept too: `/cook <name>` opens it.
- A line above the input box follows the work, one joined dot per step. Its Map button opens the whole project, in columns or as a tree.
- Property tests for rules that must always hold, such as money that adds up: hundreds of made-up cases next to a few examples. `/prompt` asks for them too.
- A test that already passed is not weakened without your yes (new cases are free): Claude's edit waits for it, and a change made another way is found when the checks run again. Nobody there means no. Built in one go, it writes down why, goes on, and asks you once at the end.
- A notification and a short sound when a chapter is ready or `/cook` needs you.
- `/cook` compared with a plain request on whole projects: on four vague requests it met 85% of the owner's unsaid wishes against 67% for the request with "ask me questions first" (76% against 61% on four earlier ones), and over the eight it looked better in 22 of 24 blind pairs, for about 20 minutes and $2.70 instead of 1 minute and $0.20 ([docs/benchmark.md](docs/benchmark.md#whole-projects)).
- Start shows the folder and every check it will run, and asks. A plan changed later shows what is new. Claude's other commands follow the permission mode of your session.
- `/prompt -q <request>` (or `--quick`) writes a short prompt with no questions. A rule only you know is not guessed: the prompt has the AI that runs it ask you before it edits. Not benchmarked yet.
- `/prompt --full <request>` always asks its questions, even when the request looks complete. Either flag counts only as the first word, and wins over the Questions setting for that run.
- What you want and do not say: `/prompt` and `/cook` add the 2 or 3 needs that come with the kind of project, each with a check. A desktop widget that does not drain the battery, a site that reads well on a phone, an account that sees only its own data. The reply says what was added, so you can refuse it.
- One memory you can read and edit, `memory.md`: your rules, and how you like each kind of work. Do the opposite of a line and it asks once which one you want. No line removes a test, a question or a confirmation, and a rule for every prompt needs your yes. It replaces `learned.md`, whose level and rules move over by themselves.
- `/cook` has a fresh Claude try to break the chapters where a hidden mistake would cost you (money, accounts, your data). It must show a command that fails. On copies with a planted fault their own tests miss, it finds 9 of 10, for about $0.14 and a minute each ([docs/evals.md](docs/evals.md#the-reviewer-of-cook)).
- From 4 chapters on, Continue opens a new session, since a long conversation is read again at every step.
- `benchmarks/choice.py`: 320 labelled requests that measure which skill is chosen.
- Prompts for a project use its own test, lint and build commands, and its rules files.
- `/prompt` finds the tool behind the words: "until everything passes" gets `/goal`, "tell me when it is deployed" gets `/loop`, "every Monday" gets `/schedule`, and the reply says which words called for it. When the words only hint at it, the tool is offered in one line and the prompt stays a normal one. Not benchmarked yet.
- Benchmark arm `skill-issue-quick`, run with `benchmarks/vague.py --arms skill-issue-quick`.

### Changed

- Skills are chosen by what you want to end up with, not by the kind of request: `/prompt` compares it with 39 needs, reads only the skills of the ones that hold, and "none" is a normal answer. On 160 requests by invented people who know nothing of the plugin, it names a skill the judges want 88% of the time, from 63% in 0.9.1 ([docs/evals.md](docs/evals.md#choosing-a-skill)). Whether the skill then makes the work better is not shown yet.
- The catalog says for each skill of a crowded need which case it fits, and gives a method for servers, mobile apps, databases, containers and data analysis, where no skill qualifies.
- Every button above the input box but Install has a digit to type, New session included.
- The search on skills.sh answers from known authors only, before it cuts the list, and shows a warning of an audit instead of hiding the skill; a failed audit still keeps it out. "layout shift" used to find nothing useful.
- `/prompt` sends whole projects to `/cook` in one line, always asks how a new thing will be used, and never offers a skill whose job is already done by one you have.
- The notes on Claude cover Sonnet 5.6, from its own guide.
- The links to the sources of the notes stay out of what the model reads.
- Claude Code 2.1.336 or later.

### Security

- Skills found on skills.sh count only from authors on a reviewed list. In December 2026 thousands of fake skills were published there, some with every audit passed. Update from 0.9.1 for this.
- Install runs outside the open project, with a fixed version of the skills.sh installer: a project could hold its own copy of it.
- The Install button trusts the catalog shipped with the plugin and answers less than a day old, no longer a copy a model refreshed from the web.
- The name of a prompt is always quoted in the command that opens a new session, and can no longer become an option of `claude`.
- "Plan file:" in a reply can only write in `~/.claude/plans/`.

### Fixed

- The loop files disagreed: a plan file is now always worked through with `/goal`, and `/loop` is for watching or repeating something.
- A prompt that holds a code block of its own is no longer cut at that block.
- The buttons stay when a background task ends.
- New session says so when the terminal closes at once, tries the next one, and knows Ptyxis.
- More of what looks like a path, an address or a key is kept out of the search.

## [0.9.1] - 2026-12-23

### Added

- Benchmark series 5, on eight requests the skill had never seen: with Sonnet 5.6, 88% of the checks pass with skill-issue, against 75% for the request plus "Ask me questions first if anything is unclear." ([docs/benchmark.md](docs/benchmark.md)).

### Changed

- `/prompt` also asks when a number changes (weekends, holidays, seasons) and what happens when nothing is left, and no longer guesses an outcome your customers would notice.
- Prompts for small changes no longer add `/code-review`: in the benchmark, runs with it took about twice the time and cost, with no clear gain in checks passed.

## [0.9.0] - 2026-12-23

### Added

- [docs/benchmark.md](docs/benchmark.md): 2,100 runs graded by scripts that run the finished code. On vague requests, 96% of the checks pass with skill-issue, against 60% for the request alone with Sonnet 5.6 and 35% with Haiku 5.5. It also says where the plugin does not help.
- A demo of a real run in the README.
- `scripts/traffic.py` keeps the repository's daily traffic past GitHub's 14 days.

### Changed

- `/prompt` asks about the rules only you know: exceptions, limits, hours, the exact command you want to type, the order of a list. Up to 4 questions instead of 3, and never where the work should land.
- A rule nobody settled is no longer written as an assumption. The session that runs the prompt tries your rules on real numbers and asks before it edits.
- A small request that is already complete comes back as it is, ready to send.
- A shorter README.

### Fixed

- Audit verdicts in the catalog: `triage` and `pdf` now fail Snyk and are no longer offered, `research` and `claude-handoff` have a warning.

## [0.8.0] - 2026-12-22

### Added

- Buttons under the prompt instead of a menu: Here, New session, Copy, Improve and Install. The prompt always shows, is saved in the plugin data folder, and nothing is typed twice. Here puts the prompt in the input box and takes the work of `/prompt` out of the conversation. New session opens a terminal, or a herdr tab, at the effort and model the prompt asks for.
- A prompt changed in the next message ("make it shorter") gets its buttons too.
- A path of skills for an app or a big feature: the prompt gives the first command and the reply the ones after it, by the size of the work ([docs/use-cases.md](docs/use-cases.md)).
- A target file for Codex, and eval cases for ChatGPT, Codex, Gemini, the Claude API and claude.ai.
- A question or a doubt gets its answer first, and a prompt only when work is left.
- [docs/guide.md](docs/guide.md): using Claude well, with sources.
- `scripts/check-audits.mjs` compares the catalog's audit verdicts with skills.sh.

### Changed

- `/prompt` takes about 17 seconds instead of 26 and costs a third less, for the same score or better: the plugin loads the profile, the notes and the target itself, one `load` call brings the rest, and Sonnet runs at low effort ([docs/evals.md](docs/evals.md)).
- Past 100,000 tokens with a warm cache, `/prompt` stays on the session's model, since a switch reads the whole conversation again.
- Notes for the current Claude, OpenAI and Gemini models.
- Skills are offered only for prompts that run where the skill installs, and the reply shows the install command.
- Prompts ask for restricted actions before any work, keep reports out of temporary folders, use one GitHub token per command and open the final report with a verdict.
- Setup asks people who do not code no developer questions, and the README explains the install for them.
- `/skill-issue:skills` shows what a session tool costs and saves instead of a before and after count, and counts the skills subagents use.

### Removed

- Guessed habits and the run log in `learned.md`. The rules your corrections leave stay.

### Fixed

- The prompt could stay hidden behind the menu.
- Seven audit verdicts in the catalog were out of date, two of them now Fail.
- The search never sends a path, an address or a long request, and turning it off removes the tool.
- The search backend answers an error when skills.sh is over its quota, and marks an incomplete answer so it is not kept a day (live once the server is redeployed).
- A compaction no longer brings back the text of a finished `/prompt`.

## [0.7.1] - 2026-12-21

### Changed

- Prompts for Claude Code tell the AI to ask its questions with the AskUserQuestion tool, 2 to 4 options each, the recommended one first, unless the user asks for plain text.
- The README says an update loads at the next start or `/reload-plugins`, and that auto-update checks for new versions in the background.

## [0.7.0] - 2026-12-21

### Added

- A progress band above the prompt box during `/prompt`: the 5 steps as dots on a line (Context, Questions, Draft, Deliver, Learn), the link into the current step filling in 240 ms, the step name and count. Its second line says what the step does ("writing the prompt"), then what the run really did: the target and type of the prompt, the files read, the skills found on skills.sh or "catalog only", the questions asked, the skill it uses (`grilling +2` when it used three), and one of 30 gags when there is room. The hook counts these itself; only the target costs the model a few tokens.
- Tests for the search backend (`node --test backend/test-search.ts`, a fake skills.sh), run in CI with `scripts/test-signals.sh`.

### Changed

- `/prompt` has 5 steps: Learn is the fifth.
- The skill search asks for 2 or 3 English keywords, and when a longer need finds nothing that passes the audits, the backend retries with its first two words, then its last two: 0 empty results on 25 test needs, from 7.
- Plugin tools, Agent and data-folder writes go as plain tool calls, so auto mode no longer refuses them.

### Fixed

- The search backend no longer fails with 502 when skills.sh returns `files` or `audits` as null.
- The search backend answers 400 to any query parameter other than one `q`, so a request cannot skip the CDN cache and reach skills.sh each time.
- `signals.sh` skips a transcript line that does not parse (a last line cut by a crash) instead of losing every signal.
- `eval-numbers.sh` gives a case with no trace a "no trace" row and goes on, so the table and the cleanup reach every case.

## [0.6.1] - 2026-12-20

### Changed

- context-mode is measured: on a 3,000-line log task it cuts input tokens by half (median 141K to 71K), turns from 7 to 3 and cost by 18%. The catalog line and [docs/evals.md](docs/evals.md) carry the numbers.

## [0.6.0] - 2026-12-20

### Added

- Session tools. `/skill-issue:setup` offers context-mode, caveman or ponytail when the interview's frictions or the counted signals fit: at most 2, never one already installed, never two of the same style, installed only with your OK. `/skill-issue:skills` checks each one after 7 days, counts before and after, and offers to remove one that did not help. Measured gains in [docs/evals.md](docs/evals.md).
- The setup interview adapts to you: rounds built from what the machine already says and your answers, so a teacher gets no developer questions.
- The first `/prompt` delivers the prompt, then offers the setup once.
- After an update, `/prompt` says in one line what changed and deletes data-folder copies of the catalog and notes older than the shipped ones.
- Setup offers to turn on auto-update for the skill-issue marketplace, through Claude Code's own setting.
- `scripts/session-tool-gain.sh` measures a session tool on the same task; `scripts/fixture-runs.sh` checks the update line, the first run and the 7-day check through `claude -p` on fixtures; `scripts/test-signals.sh` checks the signal counts. Four eval cases cover the first run and setup.
- README: how to update the plugin.

### Changed

- The first progress call reports an update or a first run, read by the plugin itself, since the model skipped those files in its long read list.
- The progress line is shorter: the bar, an English label of one to three words, and the gag. The plugin name and the step count are gone, since Claude Code already shows the name and the bar shows the count.

## [0.5.1] - 2026-12-20

### Fixed

- Launch with herdr opens the new tab in the space of the session that ran `/prompt`, right after its tab, and shows it. It used the space shown in the window, which could be another project's. A session outside herdr (`HC_TERMINAL_ID` unset or not in `herdr-app ls`) gets the plain `claude` command in a new terminal window, even when herdr runs.
- Send with herdr matches a terminal by its working folder only, never by space name, and never picks the session that ran `/prompt`.

## [0.5.0] - 2026-12-20

### Added

- Skill search. `/prompt` names the need in a few English words and looks up audited skills on skills.sh through the skill-issue server, a Vercel function in `backend/`. It keeps skills with Pass from Gen Agent Trust Hub, Socket and Snyk and 1,000 installs or more, with their description and one-step install. Results rank after the shipped catalog. No key or setup for the user; answers are cached a day on the server and on the user's machine; any failure falls back to the catalog. Turn it off with the new "Search skills.sh" setting. [docs/privacy.md](docs/privacy.md) says what is sent.
- `scripts/eval-numbers.sh`: one command that runs the evals and prints score, time, tokens and USD per case.
- Measured results in [docs/evals.md](docs/evals.md): 95.3% on 20 cases for both Sonnet and Opus, Opus at about 2.7 times the cost; a median of 17 s to the prompt and about $0.09 a run on Sonnet.
- CI runs `claude plugin validate . --strict` and `claude plugin test .` on every push.
- Plugin icon in `.claude-plugin/icon.png` and repository banner in `assets/banner.png`, shown at the top of the README. Their VectorCraft sources are ignored by git.
- Roadmap in [ROADMAP.md](ROADMAP.md), ordered by priority.

### Changed

- Prompts never state as known a fact the request did not give (OS, framework, "nothing else changed"): the receiving AI checks it, or it is listed as an assumption.
- The "Reply in <language>." line is part of the draft checklist, and the skill offer stays when the user asks for a short reply.
- Debug prompts give a symptom that comes and goes a check with a duration or a repeat count; writing prompts reread the output against the request; new-project specs are approved by the user and name the final check; the design light path keeps size, shape and content; a loop's money budget is a hard cap on the command.
- Eval graders judge the prompt, not the reply around it (improve-prompt, learn-redis, design-premium).
- `/prompt` runs on Sonnet; a case costs about $0.15 with the judge.
- `/prompt` never skips the skill pick, and handoff requests run the installed handoff skill last.
- `.claude/CLAUDE.md` is tracked again, so a fresh clone carries the repo rules.

## [0.4.0] - 2026-12-16

### Added

- 15 eval cases: sites, tutor, ops, design, motion, ship, loop and other targets.
- Prompts name one deliverable, list their assumptions and show a pass/fail check.
- Prompts use the project's GitHub account.
- A table of native Claude Code features, a five-condition rule for loops, and routing from tasks to loops.
- A ship prompt type, a light path and assets for design, loop budgets and a status table, a tutor mode, and text edits.
- Catalog entries for new needs: visual polish, accessibility, janky animation, motion review, web performance, small-site deploy, Qt/QML, learning by writing code, anti-slop prose, and their own `#ops`, `#loop` and `#ship` tags.
- Use cases by persona, with sources, in [docs/use-cases.md](docs/use-cases.md), linked from the README.
- The progress bar shows a loading-screen gag after the real step label.

### Changed

- Prompts leave out prompting folklore.
- The catalog is rebuilt with built-in features first, one-step installs and Pass/Warn/Fail security audits.
- The one-button install runs the catalog's install command. New plugins load in a new session or through a filled-in `/reload-plugins`.
- Send finds herdr terminals by working folder or space name, and handles their done status. Launch passes the terminal's `-e` flag.
- The catalog and notes refresh only when the catalog in use is stale.
- Evals: `no-invented-facts` fails only on unchecked project facts, and the reply-in-French grader no longer runs for English requests and chat targets.
- The progress test label is in English.
- The project CLAUDE.md is rewritten in three short sections, and states that the plugin and repo are English only.

### Fixed

- The background refresh writes its Agent call out in full, so it runs in auto mode.

## [0.3.2] - 2026-12-16

### Added

- First commit of the plugin, at version 0.3.2. This version has no tag.

[Unreleased]: https://github.com/sudo-jlam/skill-issue/compare/v0.6.1...HEAD
[0.6.1]: https://github.com/sudo-jlam/skill-issue/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/sudo-jlam/skill-issue/compare/v0.5.1...v0.6.0
[0.5.1]: https://github.com/sudo-jlam/skill-issue/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/sudo-jlam/skill-issue/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/sudo-jlam/skill-issue/compare/c13b9bf...v0.4.0
[0.3.2]: https://github.com/sudo-jlam/skill-issue/commit/c13b9bf
