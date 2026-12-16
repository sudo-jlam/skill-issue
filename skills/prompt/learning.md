# Learning from each use

After the user answers the "What now?" menu, update `${CLAUDE_PLUGIN_DATA}/learned.md` in one write (create it from the layout below when missing). It is the skill's own memory: written without asking, shown in one line when it changes, and plain text the user can edit or delete.

## What to record

Add 1 to runs. Append one line to Log, then trim Log to the last 10 lines (it is read on every run):

`<date> · <type> · <target> · asked: <question → answer, …> · <Copy | Install | Improve | Done> · fixed: <what the user corrected, in a few words, or ->`

Keep prompt text, paths, names, secrets and file contents out of it: record the kind of thing, never the thing.

## What to learn

Check Log after each append:

- **Defaults**: the same question answered the same way 3 times in a row. Add it to Defaults ("<question>: <answer>"); step 2 stops asking it. An answer that differs later removes the default.
- **Avoid**: the same kind of correction twice, in Improve or in the user's own words ("too long", "no tables", "always mention the machine"). Add a rule the drafts follow from now on.
- **Done without copying** twice for the same type: the prompts of that type miss something. Add to Avoid what the Improve round or the user's words point to; when nothing does, ask once, next time that type comes up, what was missing.
- **Level**: when runs reaches a multiple of 10, re-rate it from what the user shows, never from time alone:
  - new: asks what terms mean, vague requests, Copy without changes, few skills in use.
  - growing: names files and goals, picks Improve, uses a skill or two.
  - advanced: precise requests with checks, edits the prompts, uses loops, hooks, subagents or many skills.

When something was added or changed, end the reply with one line in the reply language: "Learned: <what> (tell me if that's wrong)." When the user says it is wrong, remove it and add the opposite to Avoid.

When learned.md and profile.md disagree, the newer evidence wins in the prompt; offer the one-line profile fix once.

## How the level changes the output

- new: the prompt explains the steps it asks for in plain words; the reply adds one tip about a Claude Code habit the task can use (plan mode with Shift+Tab, Esc to stop, /clear between tasks, /rewind), a different one each time, listed in Tips given so it is not repeated; skills are offered one at a time.
- growing: no tips; extras (skills, checks, plan mode) added by default.
- advanced: the shortest prompt that carries the task; extras include loops, worktrees, parallel subagents and hooks when they fit; summary under the prompt in one line.

## Layout

```markdown
updated: <date>
level: <new | growing | advanced> (<one-line reason>)
runs: <number of /prompt runs>

## Defaults
## Avoid
## Tips given
## Log
```
