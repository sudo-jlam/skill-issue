---
name: setup
description: Build or refresh your skill-issue profile from a short interview that adapts to you, then offer the session tools and starter skills that fit. Reads your past prompts or GitHub only if you choose.
disable-model-invocation: true
effort: medium
---

Talk to the user in ${user_config.reply_language} ("auto": the language they write in). Use plain words; say "your past prompts" rather than "history.jsonl", and "projects" rather than "stack" or "repo", unless the user uses those words first.

Profile: `${CLAUDE_PLUGIN_DATA}/profile.md`. Layout: [profile-template.md](profile-template.md).

Without AskUserQuestion (a non-interactive run): take the request text as the interview answers, then show, as text, the questions you would still ask (one numbered line each, with its options), the profile draft, and the offers of steps 7 and 8. Write and install nothing.

## 1. Start

When a profile exists, show its `updated:` date and ask: refresh it, edit it by hand, or start over. For "edit by hand", go through it with the user, apply their changes, and stop.

## 2. Signals

Read what the machine already answers, in one message, in parallel, counts and names only:

- the OS: `uname -s`, and on Linux the `ID=` line of `/etc/os-release`
- `claude plugin list`: the installed plugins, session tools among them
- your past prompts: the line count of `~/.claude/history.jsonl` and its number of distinct `project` folders, without reading the content; missing or empty: a new user
- `bash ${CLAUDE_PLUGIN_ROOT}/skills/skills/signals.sh <the date 14 days ago>`: the session counts the session-tools offer uses
- auto-update: the skill-issue entry of `extraKnownMarketplaces` in `~/.claude/settings.json` and of `~/.claude/plugins/known_marketplaces.json`, and whether `${CLAUDE_PLUGIN_DATA}/.update-offer` exists
- the language the user writes in

A command that fails leaves that signal unknown. Done when every signal is known or unknown, and nothing they answer will be asked.

## 3. Interview

Follow [interview.md](interview.md): rounds built from the signals and the answers so far, at most 4, each with a skip. Done when interview.md's stop rule holds.

## 4. Offer to learn more, optional

One AskUserQuestion, multiSelect, "The interview is enough (recommended)" first:

- Past prompts in Claude Code: "<N> prompts in <M> folders", from step 2. When chosen, ask which folders, the most used first.
- Instruction and memory files: CLAUDE.md, AGENTS.md and memory notes.
- GitHub: their repositories, pull requests and the reviews those got.

Say in one line before it: what is chosen is read in this session and goes through the model provider like any request; nothing is sent anywhere else, and the user approves the profile before it is saved. Someone who does not code gets no GitHub and no instruction-files option. With past prompts, ask only "May I read your past prompts here to learn how you work?"; with none, or when the count is unknown, skip this step.

GitHub, when chosen: run `gh auth status`. Logged in: use read-only `gh` commands. Not logged in or `gh` missing, offer: log in now by typing `! gh auth login`; give a public username, read through https://api.github.com without login (public data only, 60 requests per hour); or skip GitHub.

## 5. Analyse

When a source was chosen, start one subagent with a fresh context and the brief [analysis.md](analysis.md), passing the sources, the folders picked and the GitHub access. The subagent keeps the raw prompts out of this conversation.

## 6. Write the profile

Draft from the template: facts with counts or quotes where the analysis gave them, guesses marked as guesses, the frictions from the interview under Dislikes, sections with nothing known left out. Show the draft, apply the user's corrections, then write `${CLAUDE_PLUGIN_DATA}/profile.md` with `updated: <today's date>`. Say in one line that it stays in the plugin data folder and is deleted when the plugin is uninstalled. Write the level from interview.md in `${CLAUDE_PLUGIN_DATA}/memory.md`: a line `level: <new | growing | advanced> (<one-line reason>)` in place of the old one, or a new file that holds only that line. Change nothing else in it; /prompt adds to it when they correct it.

## 7. Offers

One AskUserQuestion, its questions in this order, each left out when it has nothing to offer:

1. Session tools, multiSelect, "None for now" last: the tools [../skills/session-tools.md](../skills/session-tools.md) "Offer" picks.
2. Auto-update, once: when `.update-offer` does not exist, the skill-issue marketplace comes from GitHub or a git URL (not a local folder), and its `autoUpdate` is not already true. "Update skill-issue on its own? Claude Code checks its marketplace in the background and installs new versions.": "Yes (recommended)" and "No". Then create `.update-offer`, empty, whatever the answer.
3. Starter skills, multiSelect, "None for now" last: from the catalog (`${CLAUDE_PLUGIN_DATA}/catalog.md`, else `${CLAUDE_PLUGIN_ROOT}/skills/prompt/catalog.md`), the 1 to 3 skills that best fit what the user does and are not installed yet; each option names the skill, what it adds and its installs.

The reply above the call gives markdown links to each offered tool's and skill's GitHub repository, and each skill's skills.sh page.

## 8. Apply

- Session tools picked: follow session-tools.md "Install".
- Auto-update, on Yes: read `~/.claude/settings.json`, set `autoUpdate: true` on the skill-issue entry of `extraKnownMarketplaces` (add the entry with the `source` from `known_marketplaces.json` when it is missing), write it back, and check it still parses (`jq . ~/.claude/settings.json`). This is the documented per-marketplace switch (code.claude.com/docs/en/settings-reference#extraknownmarketplaces), the same one `/plugin`, Marketplaces turns on.
- Starter skills picked: run their install commands.

A plugin install needs `/reload-plugins` typed by the user, or a new session; say so once.

Done when: the user approved the profile, it is written, and every offer they picked is applied and checked.
