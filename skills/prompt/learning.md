# What /prompt remembers

`${CLAUDE_PLUGIN_DATA}/learned.md` holds the user's level and the rules their corrections left: plain text they can edit or delete. It keeps rules, never prompt text, paths, names or secrets. Setup sets the level; it changes when the user says so.

When learned.md and profile.md disagree, the newer one wins in the prompt; offer the one-line profile fix once.

## How the level changes the output

- new: the prompt explains the steps it asks for in plain words; the reply adds one tip that fits where the prompt runs. Claude Code: Esc stops Claude as soon as it drifts; /clear between two subjects; after two failed corrections, a new session with a better prompt; ask for the command's output as proof. Chat apps: a new chat for each subject; ask for the passage and the link behind each fact. Skills are offered one at a time.
- growing: no tips; extras (skills, checks, plan mode) added by default.
- advanced: the shortest prompt that carries the task; extras include loops, worktrees, parallel subagents and hooks when they fit; summary under the prompt in one line.

## Layout

```markdown
updated: <date>
level: <new | growing | advanced> (<one-line reason>)

## Avoid
```
