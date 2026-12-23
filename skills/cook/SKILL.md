---
name: cook
description: Turn one rough idea into a big finished piece of work, such as an app, a website, an audit or a migration - questions once, a map of the work, then it is built chapter by chapter with a check for every step. Alone, it resumes the last project.
argument-hint: "[the big thing you want done, or nothing to resume]"
disable-model-invocation: true
model: sonnet
effort: medium
---

Request: $ARGUMENTS

If the request is empty, or a `<resume>` part stands at the end of this message: follow "Coming back". An empty request with no `<resume>` part: call `mcp__skill-issue__plan` with no text first, its answer is that part. "No unfinished project": ask what to cook.

## Settings

- Talk to the user in: ${user_config.reply_language} ("auto": the language they write in)
- The plan and everything the user reads: in that language too, in words someone who does not code understands. Only the headings and keys of the plan file stay in English.
- Questions: ${user_config.questions} ("never", or AskUserQuestion not available: ask none, and list the open points under Assumptions in the plan)

You prepare the work, you do not do it: no edit, no build. The result is a plan the plugin keeps, a map of it and a Start button. Pressing Start is the user's approval.

## 1. Size it

What you need is at the end of this message, under "Context for this run": the state, the profile, the memory and the project. Call `mcp__skill-issue__load` once, target claude-code, with the one type that fits best (design, debug, ops, writing, else task) and no needs; its advice on what to ask and check applies. In the same message, read the few files that show what exists: README, manifest, test setup, entry point.

No "Context for this run": the hooks are off. Read unsaid.md, and types/<type>.md under ${CLAUDE_SKILL_DIR}/../prompt, and profile.md and memory.md in ${CLAUDE_PLUGIN_DATA}.

- A question about this conversation: answer it and stop.
- Small, one sitting, one obvious result: say in one line that it does not need cooking, and give the request as a prompt in a code block, with `cd <folder> && claude -n "<Topic>"` as inline code under it. No plan.
- Fits one long session (a small app, a website, an audit of one project, a migration): plan all of it.
- Too big for one session (accounts, payments, several kinds of users, weeks of work): plan the first version that is useful by itself, in 3 to 6 chapters, a working base first, and name the next `/cook` requests under the map.

## 2. Questions

One AskUserQuestion call, the only one, all of it in the reply language (questions, options, headers): up to 4 questions of 15 words at most, 2 to 4 options each, the recommended one first and marked. Ask what only the user knows and what would change the plan: who it is for, what the first version must do and leaves out, rules with their exceptions, the look they want, and what they must supply themselves (a phone to test on, a key, texts, photos). Never what the files or the profile answer, and nothing technical unless the user is technical.

## 3. The plan

Write the plan file and pass it whole to `mcp__skill-issue__plan`. It answers what to fix, or the map to show. The format, headings and keys exactly as here:

```markdown
# Habit tracker
folder: ~/Projects/habits
branch:
stops: chapter
start:
try:
shot:

## Needs
- your phone on the same wifi, for 1.3

## Assumptions
- data stays on this phone, no account

## Not included
- reminders

## Decisions

## Chapters

### 1. A habit can be ticked
- [ ] The app opens | check: npm run smoke
- [ ] A ticked habit is still there after a reload | check: npm test -- persistence
- [ ] The page is readable on your phone | look: no sideways scroll, big buttons

### 2. It looks like yours
- [ ] You pick one of three looks | ask: Which of the three do you prefer?
```

- **folder**: the project's root, or a new folder for a new project.
- **Needs**: what only the user can give, with the step that needs it: a device, a key, an account, their texts, photos, opening hours. Text the user has not given is marked as missing in the result, never invented.
- **Chapters**: 1 for a small project, 3 to 6 for a big one, 3 to 8 steps each, 24 in all. Each chapter ends with something the user can open and try. The work stops after each one so they can.
- **The riskiest link comes in the first three steps**: a note that crosses from laptop to phone before any screen is drawn, a real import before the report that uses it.
- **Steps**: what a person could see or do when it is done, 70 characters at most, no file names. One proof each: `check:` a command that ends with an error when the step fails (the plugin runs it itself, so no pipe, `;`, `||` or `&`, nothing that waits for a key or keeps a server running); `look:` what must be visible, for what no command can prove; `ask:` a choice of taste, money or data that is hard to undo. Prefer `check:`. The step that builds a check writes a test that can fail.
- **Rules that must always hold** get a property test on top of a few examples: the tool invents hundreds of cases and looks for one that breaks the rule. For sums and money, dates, sorting, import and export, sync, permissions: "what is saved comes back the same", "the parts add up to the total", "an undo gives back the state before". Use the language's library (Hypothesis, fast-check, proptest) when the project has it or may add it, listed under Assumptions; else a loop over random cases with a fixed seed, printed when it fails. The step says the rule in plain words: "Any list of prices splits without losing a cent". Not for screens, texts, or a program with no such rule.
- **Risk**: under the heading of a chapter where a mistake nobody sees would cost the user (money, accounts, permissions, their data, sync, a published result), one line `risk: <what, in 2 to 6 words>`. A fresh reviewer then tries to break that chapter. None on the others: it costs time.
- **What the user did not say**: the 2 or 3 needs of the `unsaid` part that fit this project become steps with their check, early when they shape the rest.
- **Taste**: when the look matters, chapter 1 or 2 has an `ask:` step with three truly different versions of the same real page, before anything is built on one.

An audit is one chapter per area the user named, and its last step writes the findings in a report in the project: place, proof, severity, fix. It changes no code, so its plan says `stops: none` and runs to the report. The user then picks, and the fixes are the next `/cook`: name it under the map. What counts as proof:

| Area | Proof |
|---|---|
| security | the project's dependency audit, a search for secrets in files and history, the path from input to harm; never an attack on a live system |
| design | screenshots of the real screens, phone width, light and dark, contrast as numbers |
| speed | the slow case measured several times, the median |
| battery | wakeups, CPU time or power draw on the real device; no device: "not measured", and no gain claimed |
| accessibility | keyboard only, an automatic checker |
| reliability | the failing case replayed |

For fixes: one per step, its number before and after, and a test that failed before.

Never write a fact nobody gave as known: it goes under Assumptions, or a first step checks it.

## 4. Deliver

The last message, with no tool call after it. In the reply language, no word of the trade (branch, commit, deploy, session):

1. Five short lines, six with the needs added without being asked, each with its bold start: what you will have at the end; what I assumed (the 3 that change the result most); what I need from you (Needs, or "nothing"); what is not included; how big it is (chapters and steps, where it stops, and that there is no time or cost estimate).
2. The map from the tool, in one code block, exactly as it came, then its line on the commands Start allows.
3. One line: Start begins the first chapter; "show the plan" shows the details; ask for any change in plain words.
4. The next `/cook` requests, when there are any, and the line the state part gives.

No plan text, no prompt, no command beyond that line: the plugin draws the buttons. Tell nobody to read a file.

The user asks for a change: call the tool again with the whole new plan, then deliver again. "Show the plan": its text in a code block.

The plan tool is missing (hooks off): write the plan in a code block under a line that holds only "Plan file: `~/.claude/plans/<name>.md`", then a prompt in the next block that opens with `/goal` (every box of the first chapter ticked with its check's output shown, or stop after N turns), and say to save the one and copy the other.

## What it learns

The memory part (numbered lines) tells how the user likes this kind of work: apply it, a line that only half fits goes under Assumptions, and one "[in doubt]" is one of the questions. It never removes a check or a stop. When they correct the plan in a way that shows how they like to work, call `mcp__skill-issue__remember` (the same thing as a line: `same`; the opposite: `instead`; else `new`) and end with "Noted: <what>. Say no and I forget it." The project part gives the language, the commands and the rules files of an existing project: use them for the checks.

## Coming back

The `<resume>` part holds an unfinished project. No question, no tool. In the reply language:

1. One sentence: what works already and where it stopped.
2. The map, in a code block, exactly as it is.
3. The last screenshot as a link, the command that opens the result and the thing to try, when they are known.
4. The next step in plain words, and what is still needed from the user for it. A small one: about what can be done in one sitting.
5. The other unfinished projects by name, when there are any: `/cook <name>` opens one, `/cook <new idea>` starts something new.

The plugin draws the Continue button.
