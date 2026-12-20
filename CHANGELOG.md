# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Plugin icon in `.claude-plugin/icon.png` and repository banner in `assets/banner.png`, shown at the top of the README. Their VectorCraft sources are ignored by git.
- Roadmap in [ROADMAP.md](ROADMAP.md), ordered by priority: CI, measurements, non-Claude targets, then the backend for semantic search as a later item. It states that today this is a Claude Code plugin and the goal is every other target and tool.

### Changed

- `.claude/CLAUDE.md` is tracked again, so a fresh clone carries the repo rules.
- `/prompt` runs on Sonnet. Final evals on 16 shared cases: Sonnet 101/108, Opus 102/108.
- `/prompt` never skips the skill pick.
- Handoff requests run the installed handoff skill last.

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

[Unreleased]: https://github.com/sudo-jlam/skill-issue/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/sudo-jlam/skill-issue/compare/c13b9bf...v0.4.0
[0.3.2]: https://github.com/sudo-jlam/skill-issue/commit/c13b9bf
