---
name: skills
description: Check which skills and session tools you have, which you use, which overlap, what a session tool changed after 7 days, and which better ones you are missing, then tidy up with your OK.
disable-model-invocation: true
effort: medium
---

Talk to the user in ${user_config.reply_language} ("auto": the language they write in). Start each of the 4 steps with a call to `mcp__skill-issue__progress` (step, total 4, a label of one to three English words) when that tool is available.

Catalog: `${CLAUDE_PLUGIN_DATA}/catalog.md` when it exists, else `${CLAUDE_PLUGIN_ROOT}/skills/prompt/catalog.md`.

## 1. Inventory

In one message, in parallel:

- `claude plugin list`, then `claude plugin details <plugin>` for each enabled plugin: its skills and their always-on token cost.
- Personal skills: `~/.claude/skills/*/SKILL.md`; project skills: `.claude/skills/*/SKILL.md` in the current folder. Read only the frontmatter (name, description, disable-model-invocation).
- `skillOverrides` in `~/.claude/settings.json`, and the catalog.
- Session tools: `${CLAUDE_PLUGIN_DATA}/session-tools.md`, the catalog's `#session` lines, and [session-tools.md](session-tools.md).

## 2. Usage

Count, for each skill, how often it was loaded in the last 90 days: the lines `Base directory for this skill: <path>` in `~/.claude/projects/*/*.jsonl` files changed in that period, plus `<command-name>/<skill></command-name>` lines. Use `rg -o` and count; keep the transcripts themselves out of the conversation. Counts include loops and subagents, so treat them as an order of magnitude.

Session signals: `bash ${CLAUDE_SKILL_DIR}/signals.sh <the date 14 days ago>` for the offer, and session-tools.md "Check after 7 days" for each entry installed 7 or more days ago. Both print counts only.

## 3. Report

Short, in the reply language:

- A table: skill, where it comes from (plugin or personal), uses in 90 days, always-on tokens.
- Unused: installed, no use in 90 days.
- Overlaps: skills serving the same need (catalog needs, descriptions), the most used one first.
- Missing: needs the user has (profile, the types of their recent requests) with no installed skill: the catalog's best, with installs, audit verdicts and markdown links to its skills.sh page and GitHub repository.
- Session tools: the installed ones with their style (catalog `#session` lines); two installed tools of the same style, or that the catalog says overlap, flagged together with the one to keep; the before/after table and verdict of each tool checked after 7 days; the tools session-tools.md "Offer" picks.

## 4. Offer

Without AskUserQuestion (a non-interactive run), stop after the report: change nothing.

One AskUserQuestion, multiSelect, at most 4 options built from the report, the most useful first:

- Hide unused personal or bundled skills from Claude: `skillOverrides` set to `"user-invocable-only"`, still typeable as /name, no longer listed in every session. Skills from marketplace plugins ignore `skillOverrides`: for those, offer to disable the whole plugin with `claude plugin disable <plugin>@<marketplace>` only when none of its skills is used.
- Overlaps: one line per need in `~/.claude/CLAUDE.md` naming the preferred skill ("Code review: use <skill>."), since plugin skills can't be hidden one by one.
- Install the best missing skill (one option per skill, 2 at most), with its install command from the catalog.
- Remove a session tool the check found with no gain; install a session tool the offer picked (session-tools.md "Install").
- Nothing.

Apply what the user picked: read `~/.claude/settings.json` first and merge into it, run the install commands, then check the settings file still parses (`jq . ~/.claude/settings.json`). A plugin change needs `/reload-plugins` typed by the user; say so. Write today's date to `${CLAUDE_PLUGIN_DATA}/.skills-tip`.

Done when: the report is shown and every change the user picked is applied and checked.
