---
name: setup
description: Build or refresh your skill-issue profile from a one-minute interview, and if you choose, from your past Claude Code prompts or GitHub.
disable-model-invocation: true
effort: medium
---

Talk to the user in ${user_config.reply_language} ("auto": the language they write in). Use plain words; say "your past prompts" rather than "history.jsonl", and "projects" rather than "stack" or "repo", unless the user uses those words first.

Profile: `${CLAUDE_PLUGIN_DATA}/profile.md`. Layout: [profile-template.md](profile-template.md).

## 1. Start

When a profile exists, show its `updated:` date and ask: refresh it, edit it by hand, or start over. For "edit by hand", go through it with the user, apply their changes, and stop.

## 2. Interview, about one minute

One AskUserQuestion with 4 questions, options drawn from common answers, the recommended one first:

1. What they mostly use AI for: code, design, writing or teaching, studying, system and games (multiSelect).
2. Where their prompts run: Claude Code, claude.ai, ChatGPT, Gemini (multiSelect).
3. How answers should look: short, detailed, with tables.
4. What must never happen without their OK: publishing or pushing, deleting, installing, spending money (multiSelect).

Then at most one more round, only for what the answers opened up, fitted to what they do. Everyone gets: how long they have used AI assistants (just starting, a few months, daily for a long time). someone who codes gets their main projects, the machine and OS, and how they check work; someone who writes or teaches gets the audience, level, subject and tone; someone who studies gets their level and courses.

## 3. Offer to learn more, optional

First count, without reading the content: the lines of `~/.claude/history.jsonl` and its distinct `project` folders. Then one AskUserQuestion, multiSelect, "The interview is enough (recommended)" first:

- Past prompts in Claude Code: "<N> prompts in <M> folders". When chosen, ask which folders, the most used first.
- Instruction and memory files: CLAUDE.md, AGENTS.md and memory notes.
- GitHub: their repositories, pull requests and the reviews those got.

Say in one line before it: what is chosen is read in this session and goes through the model provider like any request; nothing is sent anywhere else, and the user approves the profile before it is saved.

GitHub, when chosen: run `gh auth status`. Logged in: use read-only `gh` commands. Not logged in or `gh` missing, offer: log in now by typing `! gh auth login`; give a public username, read through https://api.github.com without login (public data only, 60 requests per hour); or skip GitHub.

## 4. Analyse

When a source was chosen, start one subagent with a fresh context and the brief [analysis.md](analysis.md), passing the sources, the folders picked and the GitHub access. The subagent keeps the raw prompts out of this conversation.

## 5. Write the profile

Draft from the template: facts with counts or quotes where the analysis gave them, guesses marked as guesses, sections with nothing known left out. Show the draft, apply the user's corrections, then write `${CLAUDE_PLUGIN_DATA}/profile.md` with `updated: <today's date>`. Say in one line that it stays in the plugin data folder and is deleted when the plugin is uninstalled. When `${CLAUDE_PLUGIN_DATA}/learned.md` does not exist, create it with the layout in [../prompt/learning.md](../prompt/learning.md) and the level from the interview (just starting: new; a few months: growing; daily for a long time: advanced); /prompt keeps it up to date from then on.

## 6. Starter skills

From the catalog (`${CLAUDE_PLUGIN_DATA}/catalog.md`, else `${CLAUDE_PLUGIN_ROOT}/skills/prompt/catalog.md`), pick the 1 to 3 skills that best fit what the user does and are not installed yet. Offer them in one AskUserQuestion, multiSelect, "None for now" last: each option names the skill, what it adds and its installs; the reply above it gives markdown links to each skill's skills.sh page and GitHub repository. Run the install commands for the ones picked. A plugin install needs `/reload-plugins` typed by the user; say so.

Done when: the user approved the profile, it is written, and the starter skills they picked are installed.
