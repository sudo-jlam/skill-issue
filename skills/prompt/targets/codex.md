# Target: Codex

Notes: `openai.md`, the Codex section. Source: https://learn.chatgpt.com/docs/developer-commands

Shape: a message typed into Codex in the project. Codex reads the repo itself, so the prompt carries four parts: goal, context (`@file` paths, the error text), constraints, done when.

Its own commands, used when the trigger fits:

- `/goal <objective>`: a long run nobody watches. It opens the prompt, the whole text under 4,000 characters, with what must be true at the end, the command that proves it, what must not change, and when to stop without success.
- `/review`: a review of a branch or a diff. Typed alone, before the prompt: it opens a list where the user picks what to compare. The reply says so; the prompt then holds what to look for.
- `/plan`: the work is vague, risky or touches many files.

Under the prompt, name the folder to start `codex` in. Name an effort only when the task needs another one than the client's default. Rules meant for every later task go in AGENTS.md.

Skills: called as `$name` in the prompt. Install command for a catalog skill: `npx skills add <owner>/<repo> --skill <skill> -a codex -g -y`.
