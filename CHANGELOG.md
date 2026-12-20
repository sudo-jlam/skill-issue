# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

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
