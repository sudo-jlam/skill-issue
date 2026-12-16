# Native Claude Code features

Read for the Claude Code target only. Add a feature when its trigger fits the request; name it in the prompt or as a command typed before it. One line each: trigger, what to write, cost or risk.

| Feature | Trigger | In the prompt | Cost / risk |
|---|---|---|---|
| Plan mode (Shift+Tab, `/plan`) | multi-file, vague or risky change | "Plan first; wait for my OK before editing." | one extra turn |
| Subagents | independent parts; noisy search or logs; a fresh-eyes reviewer | "Use a subagent to ..." | tokens per agent, not smarter |
| Background tasks (`/tasks`) | long build, test or research | "Run X in the background and report." | unwatched drift |
| `/goal <condition>` | one measurable end state, unattended | typed before the prompt, with a turn cap | evaluator call each turn |
| `/loop` | poll CI, a deploy, a PR; work through a plan file | see types/loop.md | runs only while the session is open |
| `/schedule` | recurring job with the laptop closed | typed by the user | acts as the user's GitHub identity |
| `claude -p` loop | scripted batch over files | `--max-turns`, `--max-budget-usd`, allowlist | no one watching |
| Worktrees (`claude -w`) | parallel sessions on one repo; unattended edits | "Work in a worktree on branch X." | no .env or deps unless `.worktreeinclude` |
| `/batch` | one mechanical change across many files | the change and the check | 5-30 agents, many PRs |
| Workflows | audit, big migration, cross-checked research, only when the user asks | "use a workflow" | dozens of agents, large spend |
| Hooks | a rule that must hold every time (format, typecheck gate) | a separate setup step, never added silently | runs shell as the user |
| `/rewind` | bold attempt that may need undoing | "Checkpoint before the risky part." | Bash changes are not tracked |
| `/code-review` | after a non-trivial diff, before a PR | "Then run /code-review." | higher level, more agents |
| `/simplify` | cleanup of changed code | "Then run /simplify." | no bug hunt |
| `/security-review` | auth, input, secrets, external data | "Then run /security-review." | needs an origin remote |
| `/run`, `/verify` | UI or app change that tests miss | "Run the app and show it working." | builds and runs the app |
| Effort and model (`/effort`, `/model`) | high: subtle bugs, unfamiliar code; low: quick back-and-forth | typed before the prompt | more time and tokens |

An unattended loop, `/goal` or `claude -p` loop follows the five-condition rule in types/loop.md.

Source: https://code.claude.com/docs/en/best-practices and the pages it links.
