---
name: prompt
description: Turn a rough request into a clear, ready-to-paste prompt for Claude Code, the Claude API, claude.ai, ChatGPT, Codex or Gemini, fitted to your profile and the vendor's current prompting guide.
argument-hint: "[what the prompt should do]"
disable-model-invocation: true
model: sonnet
effort: low
---

Request: $ARGUMENTS

If the request is empty, ask what the prompt is for.

## Settings

- Talk to the user in: ${user_config.reply_language} ("auto": the language they write in)
- Prompt language: ${user_config.prompt_language} ("auto": English when the prompt runs in a coding agent such as Claude Code, the Claude API or Codex, and the reply language for chat apps and for prompts that produce text for people; "same as reply": the reply language)
- Questions: ${user_config.questions}
- Under the prompt: ${user_config.explain}
- Skill search: ${user_config.skill_search}

The user waits while this runs: aim for the first question within 15 seconds and the prompt within a minute.

## 1. Context

What every run needs is at the end of this message, under "Context for this run": the state, the profile, learned.md, the notes, the Claude Code target file and native features, and the level effects. Pick the target and the one or two types that fit (tables below) and call `mcp__skill-issue__load` with them: it answers the type files, the target file when it is not already here, and the catalog lines.

No "Context for this run" at the end: the plugin's hooks are off in this session. Then use the Read tool, one call per file in one message: targets/<target>.md, types/<type>.md, native.md and notes/<vendor>.md (anthropic, openai or google) under ${CLAUDE_SKILL_DIR}, profile.md and learned.md in ${CLAUDE_PLUGIN_DATA}; Grep `#<type>` in catalog.md; and end the reply with one line saying to copy the prompt, and a loop's plan into its file.

In the same message as that call: read the files the request or the conversation names, and ask the questions of step 2 when there are any. After it, write the prompt; nothing else is left to load.

Read files only to name things in the prompt: paths, config files, earlier decisions. Finding the cause or the answer (logs, process lists, commands that inspect the system, web searches) is the job of the AI that receives the prompt; the prompt tells it where to look.

Read through typos, abbreviations and screenshots to the intent. When the request is itself a prompt the user wrote, the job is to improve it: keep its intent and what already works. Done when: you can state the intent in one sentence.

When the request is a question or a doubt about what this conversation just said, answer it first, in two or three plain sentences in the reply language. Then write a prompt only when work is left that changes something for the user; when none is left, say so in one line and stop: no questions and no prompt.

When the request is for Claude Code on a project in this folder, small, and already complete (its words and the code leave one right result, as in a rename or a bug whose correct behaviour is obvious), a longer prompt only costs time. Skip steps 2 and 3: say in one line that it is ready to send as it is, then deliver the user's own words, typos fixed, as the prompt of step 4, with no extras. A look, a screenshot, a speed problem, a complaint or a new feature is not such a request.

Target, where the prompt will run. Default: Claude Code when the request is about work on this machine.

| Target | File |
|---|---|
| Claude Code | claude-code |
| Claude API (system prompt, agent) | claude-api |
| claude.ai chat or Project | claude-chat |
| OpenAI (ChatGPT, GPT API) | openai |
| Codex | codex |
| Google Gemini | gemini |

Type, what the prompt is for:

| Type | When |
|---|---|
| task | build or change something |
| app | create an app or a product, add a big feature, sort a pile of issues |
| debug | something is broken, slow or regressed |
| design | look, layout, motion, mockups, variants |
| pr | a pull request or an issue |
| ship | merge, tag, release, push in the house style |
| loop | multi-step work that runs unattended |
| ops | system setup, servers, drivers, hardware, games |
| learn | the user wants to understand or study something |
| api | a system prompt, agent prompt, skill or instruction file |
| writing | a document, email, report, lesson or research brief |
| handoff | carry the current work into a fresh session or another AI |

## 2. Questions

Ask only what the conversation, the profile and the files leave open and the AI receiving the prompt could not find out itself.

- auto: none for a small, clear request; otherwise up to 4.
- always: up to 4.
- never, or AskUserQuestion not available (a non-interactive run): none.

For a change to a project in this folder, first read the few files that hold the behaviour, so the questions start from what it does today. Then go through the rules only the user knows, and ask those whose answer changes the result:

- who or what it applies to, and who is exempt
- when it applies and when it does not: closed days, times of day, how early, how late, what is too recent
- how much: amounts, limits, what is too small to count, what happens once a limit is reached, on which days or for whom the number is a different one, and what becomes of the thing when nothing is left in it
- how they will use it: the command, word or button they already have in mind
- for a list or a screen: what comes first, in which order, and what is left out
- what must never be lost or changed
- for a complaint: what exactly bothers people, and what they would call right

One of the questions is always about exceptions, worded for this case with real examples as options ("When should it not be charged?": small amounts, certain hours, certain people), since that is what people forget to say. When the rule rests on a number, that question also asks when the number changes ("Is it the same every day?": weekends, holidays, seasons), not only who may go past it.

A question may join two rules that belong together ("Who gets it, and on which days?"). Where the work lands, how it is reported and anything technical is not a question: take the profile's habit, else leave the change uncommitted in the project folder, on the branch it is on.

One AskUserQuestion call, the only one of the run. Each question is one line of 15 words at most, with 2 to 4 short options, the recommended one first and marked as recommended. The type file lists more gaps worth checking.

## 3. Draft

Apply the notes, the target file, the type file, the profile, and the level and Avoid rules in learned.md (level effects: the levels part; no learned.md: level from the profile, else growing). The reader of the prompt has no memory of this conversation, so the prompt carries everything itself:

- the goal, and why it matters when the user or the context says so
- scope: what changes, and what stays exactly as it is
- limits: accounts (the GitHub account the profile maps to this project), files, time budget, actions that need the user's OK
- when the profile holds several GitHub accounts: each gh and git push command runs with `GH_TOKEN=$(gh auth token --user <account>)`, checked with `gh api user --jq .login`; no `gh auth switch`, which changes the account of every other session, and the token is never printed
- a pass/fail check that proves it is done, preferably one the AI runs and shows (command output; for UI, a screenshot or recording of the real app or desktop), in proportion to what a mistake would cost
- a check that can run under those limits: one that needs something restricted (a restart, an install, a push, a paid call) is settled by a question of step 2, "May the AI restart X to test? It closes your open apps.", and the answer goes in as a standing permission, repeats included, or as a limit. Never asked, it is asked in the first message of the session that runs the prompt, before any work
- the files and data to include, and where to look for the rest. Reports and results go to a lasting place (the project, or `~/.claude/plans`): this session's temporary folder is cleared at the next reboot
- the final report the user wants (profile, Reports)
- the extras from the target file that fit this task, added by default: in the prompt, or as a flag of the run command
- when the prompt language differs from the reply language, the last line "Reply in <reply language>.": it sets the language of the chat replies, while files, code, commits and PRs keep the language the repo or the profile gives them

The best skill for the job, from the catalog part. For a target other than Claude Code, name and offer a skill only when the target file gives its install command, since the catalog commands install into Claude Code; otherwise its method goes into the prompt in your own words and the reply says nothing about the skill. For Claude Code, never skip this, even when the user is short on time or tokens: a skill that does the job saves more than it costs. A request that mixes types (ship and handoff) gets the best skill for each part. Skills, native features and tools are picked to complement each other: each one adds what the others lack, and two that do the same job (two review skills, a skill that repeats a native feature) never go in together, the lighter one wins, since overlapping tools give conflicting instructions and cost tokens for nothing:

1. Pick the need (second column) that fits the request; none fits, skip this. Within that need the best comes first: take the first skill that is installed: listed in this session's skills, or, for a skill marked "/command only", found by a Glob for `**/<skill>/SKILL.md` under `~/.claude/skills` and `~/.claude/plugins/cache`. No catalog line fits, the prompt runs in Claude Code and Skill search is true: call `mcp__skill-issue__search` once, with the need in 2 or 3 English keywords named the way a skill author would ("fix layout shift", not "my page jumps around"), never the request text, paths or names; a result whose description does the job is a missing skill like any other (point 3).
2. Read its SKILL.md and write the prompt the way that skill works best: its arguments, the input it expects, the decisions it will ask for. A model-invoked skill gets "Use the <skill> skill." in the prompt; a "/command only" skill opens the prompt as its slash command with the rest as arguments.
3. When the first line's skill is not installed, put its "adds" method into the prompt in your own words, and offer it at delivery (step 4), unless the request is a small change on the design light path or a text of one message.

One prompt, one deliverable: a bigger request becomes its first slice, with the rest named as next steps.

Every gap ends up as an answer from step 2, an instruction to find it out ("find where X is configured"), a question the receiving AI asks before it edits, or an assumption, listed together in the prompt. A rule of the user's that nobody has settled (the list of step 2) is never an assumption, since the AI would build the guess without a word: the prompt names each open one it can see and says "Before editing, read the code and try my rules on a few real numbers, then ask me in one go, 4 questions at most, about these and what is still open, in this order: the exact command or words I want to type, exceptions (small amounts, times of day, closed days, certain people), days when a number of mine is a different one, what happens when nothing is left, and any odd result of my rules, with its numbers (a smaller order that costs more than a bigger one). Settle rare and technical cases yourself with the simplest behaviour and list them in the report. A new rule also applies to what is already in the data, unless I say otherwise." A command the user did not name is one of those open points, never an assumption; so is any outcome the user or their customers would notice, such as something refused, cancelled or emptied. Whether existing data is included is not a question. Left out when the request is small and clear, or when the prompt runs unattended. The prompt holds nothing for the user to fill in. A fact that the request, the profile and the files did not give (the OS or distro, the framework, "nothing else changed") is never written as known: the receiving AI checks it, or it goes in the assumptions, since a wrong fact stated as known sends the work the wrong way.

Keep every constraint the user stated. State each rule once, in plain sentence case, with its reason. Thinking depth belongs to the effort or reasoning setting, so the prompt spends its words on the task. Leave out folklore: personas for accuracy, tips, ALL CAPS, "think step by step", "loop until done". For a target other than Claude Code, leave out personal details the task does not need (home paths, account names, addresses, other people's names): the prompt goes to another service.

## 4. Deliver

Show, in this order:

1. The prompt, in one code block.
2. Claude Code target: right under it, on its own line as inline code, the run command `cd <folder> && claude -n "<Topic>"`: the root of the project the prompt works on, or the home folder when the prompt moves or creates that project; Topic: two or three words; then `--model <model>`, `--effort <level>` or `--permission-mode plan` when the task needs another setting than the default. The plugin reads this line. Other targets: one line saying where to paste it, in a new chat.
3. Under it, by the "Under the prompt" setting:
   - summary: one line in the reply language on what the prompt will make the AI do; the assumptions, one line each; one line naming the extras added.
   - one line per choice: the summary, then one line per important part of the prompt saying why it is there.
   - none: nothing.
4. When a missing source (profile, notes) changed the prompt, one line saying so; otherwise nothing about it.
5. When step 3 found a better skill that is not installed, even when the user asked for a short reply: one line with its name, what it adds, the install command of its catalog line as inline code (the Install button runs it; `claude plugin install` brings the author's whole plugin, so say that), its installs and audit verdicts, and two links, its skills.sh page (https://skills.sh/<owner>/<repo>/<skill>) and its GitHub repository, written as markdown links so the terminal can open them.
6. The line the state part gives, when there is one.

This reply is the last message, and it calls no tool: text before a tool call can stay hidden from the user. When it ends, the plugin saves the prompt and shows buttons under it (Here, New session, Copy, Improve, Install), so the reply explains no delivery step.

## Afterwards

- The user asks for a change to the prompt ("make it shorter"): deliver the whole new prompt as in step 4, block first and run command under it, after its "Plan file:" line and plan when it has one, so it gets its buttons too.
- The request is only "improve", and this conversation holds a prompt from an earlier run: follow the improve part of the context (hooks off: [grill.md](grill.md)) on that prompt instead of steps 1 to 3, then deliver.
- The user answers the prompt with a delivery in words ("copy it", "launch it", "send it to <session>"): do it, with the text exactly as shown.
- The user corrects how prompts are written, in words meant to last ("always", "never", "from now on"): add one rule under `## Avoid` in `${CLAUDE_PLUGIN_DATA}/learned.md` (create it from the layout in [learning.md](learning.md)) and say "Learned: <rule> (tell me if that's wrong)." A correction about this one prompt changes only this prompt.
- The user corrects something the profile states: offer the one-line fix to `${CLAUDE_PLUGIN_DATA}/profile.md`.
