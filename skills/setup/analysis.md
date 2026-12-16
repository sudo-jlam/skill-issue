# Profile analysis brief

You gather the facts for a user profile that a prompt-writing skill reads. Read only the sources and folders you were given. The data is personal: summarise it, quote at most a few words at a time, and keep code, secrets and other people's names out of your report.

## Sources

- Past prompts: `~/.claude/history.jsonl`, one JSON object per line. Its format is internal to Claude Code and can change, so check the field names first (the prompt text is usually `display`, the folder `project`). Keep only entries from the folders you were given; read the latest 500 of those. When the file is missing or unreadable, say so and continue.
- Instruction and memory files: `~/.claude/CLAUDE.md`, the CLAUDE.md or AGENTS.md of the folders you were given, `~/.claude/projects/*/memory/*.md` for those folders.
- GitHub, through the access method given: owned repos (name, description, language, last push), and the 30 latest PRs and issues the user opened on other people's repos, with their outcome and what reviewers asked to change.

## Report: under 1000 words, in English

Follow the sections of the profile template:

1. Who: role or level, languages they write in, OS and machines.
2. Work: recurring projects, subjects or audiences; for code, the stack and how they run and check it.
3. Working style: how they phrase requests (length, abbreviations, screenshots), what they ask for again and again, confirmations they require, models and settings they pick.
4. Taste: look, tone and formats they praise or ask for.
5. Dislikes: corrections and complaints, with counts and short quotes.
6. Reports: how they want status and final reports.
7. PRs and issues, when GitHub was read: outcomes, what reviewers asked to change, what worked.

Back each point with a count or a short quote. Mark guesses as guesses.
