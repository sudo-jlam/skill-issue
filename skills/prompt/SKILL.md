---
name: prompt
description: Turn a rough request into a clear, ready-to-paste prompt for Claude Code, the Claude API, claude.ai, ChatGPT, Codex or Gemini, fitted to your profile and the vendor's current prompting guide.
argument-hint: "[what the prompt should do]"
disable-model-invocation: true
model: sonnet
effort: medium
---

Request: $ARGUMENTS

If the request is empty, ask what the prompt is for.

## Settings

- Talk to the user in: ${user_config.reply_language} ("auto": the language they write in)
- Prompt language: ${user_config.prompt_language} ("auto": English when the prompt runs in a coding agent such as Claude Code, the Claude API or Codex, and the reply language for chat apps and for prompts that produce text for people; "same as reply": the reply language)
- Questions: ${user_config.questions}
- Under the prompt: ${user_config.explain}
- Refresh notes: ${user_config.refresh_docs}
- Skill search: ${user_config.skill_search}

The user waits while this runs: aim for the first question within 15 seconds and the prompt within a minute. Send independent tool calls together in one message. Plugin tools (`mcp__skill-issue__*`), Agent, and any write under the plugin data folder go as plain tool calls with every value written out (paths resolved), never built by code or mixed into a script with other steps: auto mode refuses them otherwise.

## Progress

Start each of the 5 steps with a call to `mcp__skill-issue__progress` (step, total 5, a label of one to three English words whatever the reply language: "Context", "Questions", "Draft", "Deliver", "Learn"; at step 1 also `state: true`; from step 3 on, once the skill is picked, also `skill: <its name>` and `target: "<target> · <type>"`, such as "Claude Code · ship"), in the same message as that step's other tool calls. Steps 1 to 4 are the sections below; step 5 is the learning step after the menu answer. When the tool is not available, skip it.

## 1. Context

In one message, read in parallel:

- `${CLAUDE_PLUGIN_DATA}/session-tools.md`, for step 4.8; the update and first-run state, for steps 4.7 and 4.8, come in the answer of the step 1 progress call (without that tool: Grep `"version"` in `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`, and Read `${CLAUDE_PLUGIN_DATA}/.version` and `${CLAUDE_PLUGIN_DATA}/.setup-tip`; a missing file is a state too)
- `${CLAUDE_PLUGIN_DATA}/profile.md`: who the user is, their projects, accounts and preferences
- `${CLAUDE_PLUGIN_DATA}/learned.md`: their level, the answers they always give, the corrections they made before ([learning.md](learning.md))
- the notes for the target: `${CLAUDE_PLUGIN_DATA}/notes/<vendor>.md` when it exists, else `${CLAUDE_SKILL_DIR}/notes/<vendor>.md`
- the target file and the one or two type files that fit (tables below)
- [learning.md](learning.md)
- the catalog lines for the type: Grep `#<type>` in `${CLAUDE_PLUGIN_DATA}/catalog.md` when it exists, else in `${CLAUDE_SKILL_DIR}/catalog.md`, never the whole file
- unless Skill search is false: `mcp__skill-issue__search` with the need in 2 or 3 English keywords, named the way a skill author would ("fix layout shift", not "my page jumps around"), since the search matches skill descriptions; never the request text, paths or names
- files the request or the conversation names, and memory notes about the subject

Read files only to name things in the prompt: paths, config files, earlier decisions. Finding the cause or the answer (logs, process lists, commands that inspect the system, web searches) is the job of the AI that receives the prompt; the prompt tells it where to look.

When Refresh notes is true, check the data-folder copies: notes missing or older than 14 days; the catalog read in step 1 (data copy, else the shipped one) older than 30 days by its `updated:` line. For whatever is stale, start one background subagent (Agent, run_in_background: true) and carry on without waiting. If it is refused, skip the refresh. Its brief: "Follow ${CLAUDE_SKILL_DIR}/notes-refresh.md for <vendor>, writing ${CLAUDE_PLUGIN_DATA}/notes/<vendor>.md", and/or "Follow ${CLAUDE_SKILL_DIR}/catalog-refresh.md, writing ${CLAUDE_PLUGIN_DATA}/catalog.md".

Read through typos, abbreviations and screenshots to the intent. When the request is itself a prompt the user wrote, the job is to improve it: keep its intent and what already works. Done when: you can state the intent in one sentence.

Target, where the prompt will run. Default: Claude Code when the request is about work on this machine.

| Target | File | Notes |
|---|---|---|
| Claude Code | [targets/claude-code.md](targets/claude-code.md) | anthropic |
| Claude API (system prompt, agent) | [targets/claude-api.md](targets/claude-api.md) | anthropic |
| claude.ai chat or Project | [targets/claude-chat.md](targets/claude-chat.md) | anthropic |
| OpenAI (ChatGPT, GPT API, Codex) | [targets/openai.md](targets/openai.md) | openai |
| Google Gemini | [targets/gemini.md](targets/gemini.md) | google |

Type, what the prompt is for:

| Type | When | File |
|---|---|---|
| task | build or change something, new project included | [types/task.md](types/task.md) |
| debug | something is broken, slow or regressed | [types/debug.md](types/debug.md) |
| design | look, layout, motion, mockups, variants | [types/design.md](types/design.md) |
| pr | a pull request or an issue | [types/pr.md](types/pr.md) |
| ship | merge, tag, release, push in the house style | [types/ship.md](types/ship.md) |
| loop | multi-step work that runs unattended | [types/loop.md](types/loop.md) |
| ops | system setup, servers, drivers, hardware, games | [types/ops.md](types/ops.md) |
| learn | the user wants to understand or study something | [types/learn.md](types/learn.md) |
| api | a system prompt, agent prompt, skill or instruction file | [types/api.md](types/api.md) |
| writing | a document, email, report, lesson or research brief | [types/writing.md](types/writing.md) |
| handoff | carry the current work into a fresh session or another AI | [types/handoff.md](types/handoff.md) |

## 2. Questions

Ask only what the conversation, the profile, the Defaults in learned.md and the files leave open and the AI receiving the prompt could not find out itself.

- auto: none for a small, clear request; otherwise up to 3.
- always: up to 3.
- never, or AskUserQuestion not available (a non-interactive run): none.

One AskUserQuestion call. Each question is one line of 15 words at most, with 2 to 4 short options, the recommended one first and marked as recommended. The type file lists the gaps worth checking.

## 3. Draft

Apply the notes, the target file, the type file, the profile, and the level and Avoid rules in learned.md (level effects: [learning.md](learning.md), "How the level changes the output"; no learned.md: level from the profile, else growing). The reader of the prompt has no memory of this conversation, so the prompt carries everything itself:

- the goal, and why it matters when the user or the context says so
- scope: what changes, and what stays exactly as it is
- limits: accounts (the GitHub account the profile maps to this project), files, time budget, actions that need the user's OK
- a pass/fail check that proves it is done, preferably one the AI runs and shows (command output; for UI, a screenshot or recording of the real app or desktop)
- the files and data to include, and where to look for the rest
- the final report the user wants (profile, Reports)
- the extras from the target file that fit this task, added by default: in the prompt, or as a command to type before it
- when the prompt language differs from the reply language, the last line "Reply in <reply language>.": it sets the language of the chat replies, while files, code, commits and PRs keep the language the repo or the profile gives them

The best skill for the job, from the catalog lines read in step 1. Never skip this, even when the user is short on time or tokens: a skill that does the job saves more than it costs. A request that mixes types (ship and handoff) gets the best skill for each part. Skills, native features and tools are picked to complement each other: each one adds what the others lack, and two that do the same job (two review skills, a skill that repeats a native feature) never go in together, the lighter one wins, since overlapping tools give conflicting instructions and cost tokens for nothing:

1. Pick the need (second column) that fits the request; none fits, skip this. Within that need the best comes first: take the first skill that is installed: listed in this session's skills, or, for a skill marked "/command only", found by a Glob for `**/<skill>/SKILL.md` under `~/.claude/skills` and `~/.claude/plugins/cache`. Search results rank after the catalog lines: use one only when no catalog line fits the need and its description does; it is a missing skill like any other, offered with its page and install command.
2. Read its SKILL.md and write the prompt the way that skill works best: its arguments, the input it expects, the decisions it will ask for. A model-invoked skill gets "Use the <skill> skill." in the prompt; a "/command only" skill opens the prompt as its slash command with the rest as arguments.
3. When the first line's skill is not installed, put its "adds" method into the prompt in your own words, and offer it at delivery (step 4).

One prompt, one deliverable: a bigger request becomes its first slice, with the rest named as next steps.

Every gap ends up as an answer from step 2, an instruction to find it out ("find where X is configured"), or an assumption, listed together in the prompt. The prompt holds nothing for the user to fill in. A fact that the request, the profile and the files did not give (the OS or distro, the framework, "nothing else changed") is never written as known: the receiving AI checks it, or it goes in the assumptions, since a wrong fact stated as known sends the work the wrong way.

Keep every constraint the user stated. State each rule once, in plain sentence case, with its reason. Thinking depth belongs to the effort or reasoning setting, so the prompt spends its words on the task. Leave out folklore: personas for accuracy, tips, ALL CAPS, "think step by step", "loop until done". For a target other than Claude Code, leave out personal details the task does not need (home paths, account names, addresses, other people's names): the prompt goes to another service.

## 4. Deliver

Show, in this order:

1. Any command to type before the prompt (model, effort).
2. The prompt, in one code block. Claude Code target: then the run command (below) on its own line, as inline code.
3. Under it, by the "Under the prompt" setting:
   - summary: one line in the reply language on what the prompt will make the AI do; the assumptions, one line each; one line naming the extras added.
   - one line per choice: the summary, then one line per important part of the prompt saying why it is there.
   - none: nothing.
4. When a missing source (profile, notes) changed the prompt, one line saying so; otherwise nothing about it.
5. When step 3 found a better skill that is not installed, even when the user asked for a short reply: one line with its name, what it adds, its installs and audit verdicts, and two links, its skills.sh page (https://skills.sh/<owner>/<repo>/<skill>) and its GitHub repository, written as markdown links so the terminal can open them.
6. Once every 30 days (`${CLAUDE_PLUGIN_DATA}/.skills-tip` missing or older): one line in the reply language, "Tip: /skill-issue:skills shows which skills you use, which overlap and which you are missing.", and touch that file.
7. First run, when there is no profile and `${CLAUDE_PLUGIN_DATA}/.setup-tip` does not exist: the setup offer, made once, after the prompt. In an interactive run it is the second question of the "What now?" call below; in a non-interactive run, one line in the reply language, "Tip: /skill-issue:setup (about 2 min) fits prompts to how you work." Then create that file, empty.
8. When `.version` exists and differs from the plugin version, or session-tools.md lists a tool installed 7 or more days ago with no `tipped:` date, follow [news.md](news.md). When `.version` is missing, write the plugin version to it.

Items 6 to 8 apply in a non-interactive run too. Without AskUserQuestion (a non-interactive run), that reply is the last message: no menu, no learning step, nothing after it.

Claude Code target, before the menu: save the prompt to `${CLAUDE_PLUGIN_DATA}/prompts/<topic>.md` (topic: two or three words, kebab-case) and pick its folder: the root of the project the prompt works on, or the home folder when the prompt moves or creates that project. The run command, one line a person and an AI both read at a glance. Inside herdr (`HC_TERMINAL_ID` set): `herdr-app do tab.new --name "<Topic>" --folder <folder> --argv '["claude"]' --task "$(cat <prompt file>)"`, a tab in the open window whose first message is the prompt. Otherwise: `cd <folder> && claude -n "<Topic>" "$(cat <prompt file>)"`.

Then one AskUserQuestion, "What now?" in the reply language, at most 4 options, the first one recommended:

- Install <skill> and <the delivery below>, first when step 3 offered one: its description gives the installs and the exact install command. Picking it is the consent: run the catalog line's command, rewrite the prompt for the installed skill (step 3, point 2), then deliver. A single skill (`npx skills add`) is live at once. A plugin is live in a new session (Launch, Send, the run command); for Here, copy the prompt, call `mcp__skill-issue__fill` with `/reload-plugins`, and say: "Enter loads <plugin>; then paste the prompt."
- The delivery, Claude Code target, the first that fits:
  - Here: the folder is this session's and this conversation is fresh or on the same topic. Call `mcp__skill-issue__fill` with the prompt; one line: "In the box: read it, then Enter." Not filled: copy the prompt instead and say so.
  - Send to <session>: a Claude session is already open on this project. When `hc ls` answers: it shows a claude-code terminal, other than `$HC_TERMINAL_ID`, whose `cwd` is the target folder, on any machine (never match on `where`: a space name is a label, and its terminals can work in other folders); status `idle`: run `hc send --if idle <terminal> "$(cat <prompt file>)"`; status `done`: the same without `--if`; one line: "Sent to <terminal> (<folder>)." When it is working, say so and offer to send once it is idle (`hc wait <terminal>`, then the send). Otherwise: ListAgents shows a session whose name matches the project or topic; copy the prompt, one line: "Copied: paste it in <session>."
  - Launch: inside herdr, start `herdr-app` through the compositor when no herdr window is open, then, once `herdr-app ls` answers, follow [herdr.md](herdr.md). Otherwise open a new terminal window running the command, detached from this session: on Linux through the compositor or systemd (`niri msg action spawn --`, `hyprctl dispatch exec`, `swaymsg exec`, else `systemd-run --user`) with `$TERMINAL` (else the first of ghostty, kitty, alacritty, foot, wezterm, konsole, gnome-terminal installed) running `sh -c '<command>'` (after `-e` for alacritty, ghostty and konsole, `--` for gnome-terminal); on macOS `osascript -e 'tell app "Terminal" to do script "<command>"'`. Use claude's full path (`command -v claude`). One line: "Claude starts in <folder> with the prompt." When the launch fails, copy the command instead and say so.
  - Copy the command, as the second option after any of the three above: one line, "Copied: paste it in a terminal."
- The delivery, other targets: Copy (recommended): copy the prompt, then one line saying where to paste it (claude.ai, ChatGPT, Gemini).
- Improve: follow [grill.md](grill.md), then show the new prompt and this menu again.
- Done: stop.

With the setup offer (step 4, item 7), the same call asks a second question, "Set up skill-issue so prompts fit how you work? About 2 minutes.", with "After this (recommended)" and "Not now". On "After this", once the delivery is done: call `mcp__skill-issue__fill` with `/skill-issue:setup` and say "In the box: Enter starts the setup." When the delivery was Here, or the fill fails, say "Type /skill-issue:setup when you have 2 minutes." instead.

In a non-interactive run, stop after the prompt.

To copy, use the first tool available: `pbcopy` (macOS), `clip.exe` (Windows, WSL), `wl-copy` (Wayland), `xclip -selection clipboard` or `xsel -b` (X11), fed through a quoted heredoc (`<<'PROMPT_EOF'`) so the text stays exact. With none available, say the prompt is above to copy by hand.

When the user corrects something the profile stated, offer the one-line fix to `${CLAUDE_PLUGIN_DATA}/profile.md`.

After the menu answer, follow [learning.md](learning.md). Done when learned.md holds this run's Log line.

The skill writes only learned.md, the tip markers, the `tipped:` line in session-tools.md, `.version` and the stale data copies news.md deletes, the skills it installs with the user's OK, the notes (through the background refresh), the plan file of a loop (types/loop.md) and profile fixes the user accepts.
