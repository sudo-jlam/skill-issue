# What /prompt remembers

`${CLAUDE_PLUGIN_DATA}/memory.md` holds the level, the rules for every prompt and how the user likes each kind of work. They can read, edit and delete any line; a line with no date is theirs, and it changes only when they ask. It keeps what they said about the way they work, never prompt text, paths, accounts or secrets. `mcp__skill-issue__remember` writes it.

The same thing said again keeps its line. The opposite puts the line in doubt: the next prompt of that kind asks once, and the answer stays. Nothing is learned from silence.

## How the level changes the output

- new: the prompt explains the steps it asks for in plain words; the reply adds one tip that fits where the prompt runs. Claude Code: Esc stops Claude as soon as it drifts; /clear between two subjects; after two failed corrections, a new session with a better prompt; ask for the command's output as proof. Chat apps: a new chat for each subject; ask for the passage and the link behind each fact. Skills are offered one at a time.
- growing: no tips; extras (skills, checks, plan mode) added by default.
- advanced: the shortest prompt that carries the task; extras include loops, worktrees, parallel subagents and hooks when they fit; summary under the prompt in one line.
