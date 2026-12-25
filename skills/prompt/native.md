updated: 2026-12-23
# Native Claude Code features

Claude Code target only. Add a feature when its trigger fits.
Sources: pages under https://code.claude.com/docs/en

## What the user says, what helps
People describe the need, not the tool. Match the meaning, in any language:

| The request says or implies | Use |
|---|---|
| "until it works", "all of them must pass", "don't stop before", and a command can prove it | `/goal`, with a turn limit |
| "tell me when", "keep an eye on", waiting for a build, a deploy or a review | `/loop 15m <prompt>`, session left open; say what ends it |
| "every morning", "each week", "even when my computer is off" | `/schedule`: runs in the cloud on a fresh clone, acts as the user; needs local files: a Desktop scheduled task |
| "remind me", "in an hour, check" | the plain sentence: Claude sets a one-time task |
| the same mechanical change in dozens of files | `/batch` (git repo; one PR per unit, 5 to 30 units) |
| "not sure how", risky, hard to undo, many files | `--permission-mode plan`, plus "Show the plan and wait for my OK before editing" |
| "still broken", "it said it was fixed", something to see on a screen | `/run`, and a check that failed before the fix |
| "which one is best", "is it true that", an answer that needs many web sources | `/deep-research` |
| "every time", "never again" | a hook or a CLAUDE.md line, offered as a separate step |

One sign is enough only when it is clear. What spends a lot or acts alone (`/goal`, `/schedule`, `/batch`, `/deep-research`) goes in when the words ask for that behaviour; when they only hint at it, write the normal prompt and offer the tool in one line under it. A one-step change gets none of them.

## Starting the session
Sources: /cli-reference /model-config /permission-modes /commands /skills
- Auto mode is the usual start and rarely stops to ask: write "ask me before X" or "don't push", and name the exact branch or target of a risky step you allow.
- A `/command` runs only at the start of a message. Later in the text it only permits Claude to run it: keep punctuation off the name.

## Unattended (five conditions in types/loop.md)
Sources: /goal /scheduled-tasks /routines /cli-reference
- `/goal <condition>` is the whole prompt, 4,000 characters at most: one end state, the command whose output proves it, what must not change, "or stop after 20 turns". With `-p`, add `--permission-mode auto`.
- `claude -p` batch: `--max-turns`, `--max-budget-usd`, `--allowedTools`.

## Many agents
Sources: /best-practices /workflows /worktrees /commands /interactive-mode
- "Use a subagent to ...": noisy search, independent parts, a fresh reviewer (tell it to skip style). Not smarter.
- "Use a workflow to ...", only when the user asks: audit, big migration; try a small slice first.
- Worktree (`-w <name>` on the run command): no dependencies, and no `.env` unless a `.worktreeinclude` file names it; say how to install.
- Long build or test: "Run it in the background and report."

## Finishing
Sources: /code-review-local /ship-command /checkpointing /commands /best-practices
- "Then run /code-review on the diff" only when the user asks for a review, or the change handles logins or secrets, deletes or migrates stored data, or spans many files: it doubles the time and cost of a small change, where tests and a real run are enough. New commands, prices and rules in a small app count as small. Also /simplify (cleanup only) or /security-review (auth, input, secrets; needs `origin`).
- App or UI change: "Use /run and show it working."
- `/ship`, typed by the user: PR, review, CI watch. In a public repo, commit on a branch first.
- Bold attempt: "Commit before the risky part"; `/rewind` misses files changed only by Bash.
