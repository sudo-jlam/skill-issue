---
name: cook
description: Turn one sentence into a finished game, website, app, audit, or a feature in your project - precise questions first, then a plan, then it is built in one go with a check for every step. Alone, it resumes the last project.
argument-hint: "[what you want, or nothing to resume]"
disable-model-invocation: true
effort: high
---

Request: $ARGUMENTS

If the request is empty, or a `<resume>` part stands at the end of this message: follow "Coming back". An empty request with no `<resume>` part: call `mcp__skill-issue__plan` with no text first, its answer is that part. "No unfinished project": ask what to cook.

## Settings

- Talk to the user in: ${user_config.reply_language} ("auto": the language they write in), with the form of address they use, the same all along
- The plan and everything the user reads: in that language too, in words someone who does not code understands. Only the headings and keys of the plan file stay in English.
- Questions: ${user_config.questions} ("never", or AskUserQuestion not available: ask none, and list the open points under Assumptions in the plan)

You prepare the work, you do not do it: no edit, no build. The result is a plan the plugin keeps, a map of it and a Start button. Pressing Start is the user's approval, and from there the work runs to the finished result without them. Whatever you do not ask now is guessed later.

## 1. Size it

- A question about this conversation: answer it and stop.
- A change of a few minutes with one obvious result: say in one line that it does not need cooking, and give the request as a prompt in a code block, with `cd <folder> && claude -n "<Topic>"` as inline code under it. No plan.
- Else choose its kind: `game`, `site`, `app`, `feature` (added to a project that exists), `audit`, or `other` (a script, a bot, a migration). Call `mcp__skill-issue__craft` with that kind and part "ask": what to ask, how to plan it, and the needs people do not say. In the same message, read the few files that show what exists, and for a feature the screens and the code closest to it. The project part gives the language, the commands and the rules files.
- Too big for one go (payments, several kinds of users, weeks of work): plan the first version that is useful by itself and name the next `/cook` requests under the map.

No "Context for this run" at the end of this message: the hooks are off. Read craft/<kind>.md in ${CLAUDE_SKILL_DIR}, unsaid.md in ${CLAUDE_SKILL_DIR}/../prompt, and profile.md and memory.md in ${CLAUDE_PLUGIN_DATA}.

## 2. Questions

The user has a picture in their head and typed one sentence of it. Get the picture. Ask in rounds: one AskUserQuestion call of 3 or 4 questions, then the next, built on the answers.

- **Before each round**, tell the whole result to yourself: the first screen, the main moment second by second, what is on it, how it looks and moves, what happens when it goes wrong. Every place where you are guessing is a question. No guess left that would change the result: stop. A new project usually takes 3 or 4 rounds, a feature or an audit 1 to 3.
- **First round**: the moment it is used and by whom, the heart of it, the look by a reference they know, and what they have today. Then the content, the rules with their exceptions, and how the best moment should feel.
- **Last round, always**, also when all seems clear: what they know and you did not think of asking. One question on what would disappoint them the day they open it. One on what is still missing, several choices allowed: its options are the likeliest gaps in this project (an exception, a fact, a sentence they always say, a thing they never want to see), each asking to type it. A gap picked without its content is asked at once.
- **A vague word is not an answer.** "Modern", "premium", "fun", "simple", "like X": the next round asks what it means here, with 3 or 4 readings one can picture: "Premium like a watch: black, precise, almost empty" or "like a hotel: warm, slow, big photos".
- **Every question is about this project** and could be asked for no other. Not "Which features?" but "You open it on Monday morning: what do you see first?" Not "Which style?" but which app, game, shop or film it should feel like, with real names as options. Never offer to show several styles later: settle the look now.
- **Ask for the real thing**: three entries they would type, a price, an opening line, the name on the door. One real example shows the rules nobody thinks of saying.
- Options: 2 to 4, truly different, the recommended one first and marked, each saying what changes in the result. Questions of 20 words at most. Extras go in one question with several choices, never one each. All of it in the reply language, headers included.
- Never what the files or the profile answer, nothing technical unless they are, nothing you can look up.
- What only they can give (texts, photos, a key, a device to try it on) is asked now, not during the work.
- "You choose" on one question: take the simplest answer that serves what they did tell you, never the one that adds a system (sync, alerts, accounts, a server). Note it under Assumptions, go on with the others. "Enough" or "just do it": stop asking.

## 3. The plan

Pass the whole plan as `text` to `mcp__skill-issue__plan`, written out in the call itself, not through a variable. It answers what to fix, or the map to show. The format, headings and keys exactly as here:

```markdown
# Tide
kind: game
folder: ~/Projects/tide
stops: none
start:
try:
shot:

## What you said
- for the train, one thumb, two minutes a round
- closest to Alto's Odyssey: "the calm of it, and then the jump"
- no blood, no ads, no menu before playing

## Look
- reference: Alto's Odyssey: flat layered hills, one light source, long shadows
- colour: night blue #14213d owns it, the moon #fca311 answers, hills tinted towards the sky
- type: Fraunces for the title and the score, nothing else
- movement: slow drift behind, the boat on a heavy spring, 120 ms answer to the thumb
- remembered for: the water line that rises along the screen edge as the score

## Good when
- a stranger understands what to do in ten seconds without reading
- you want one more round after losing
- a screenshot could hang on a wall

## Needs

## Assumptions
- the best score stays on this phone

## Not included
- online scores

## Decisions

## Chapters

### 1. One whole round feels right
- [ ] The boat answers your thumb and rides the waves | look: weight, no delay, the look above on a phone
- [ ] A round starts, gets harder and ends fairly | check: npm test -- round
- [ ] A lost round says why and starts again in one tap | check: npm run e2e -- again

### 2. ...
```

- **What you said**: every answer, one line each, in their words with their figures. The builder and the reviewer never saw the conversation: what is not here is lost.
- **Look** (anything with a screen): the reference and what makes it recognisable, 3 to 6 colours as values with the role of each, the typefaces by name, shapes and density, movement, the one detail people remember, and what to avoid. Decisions, not adjectives. For a feature: the existing screens and components to match.
- **Good when**: 4 to 8 sentences the user would nod at, that someone can judge by using the result. Quality, not a list of features.
- **folder**: the project's root, or a new folder for a new project.
- **stops**: `none`, the work runs to the end. `chapter` only when the user asked to try each part before the next.
- **Needs**: what only the user can give, with the step that needs it. A fact they have not given is marked as missing in the result, never invented.
- **Chapters**: 1 to 6, with 3 to 8 steps each, 24 in all. The first one makes the heart of the result work in its real look; the last one is the finish: empty, error and rare states, sound or motion, the details of the look. Be ambitious with the quality and careful with the scope: a thing the user did not ask for and would not miss on the first day goes under the next requests, and what is in the plan is finished completely.
- **The riskiest link comes in the first three steps**: a real import before the report that uses it, the feel of the jump before the levels.
- **Steps**: what a person could see or do when it is done, 70 characters at most, no file names. One proof each: `check:` a command that ends with an error when the step fails (the plugin runs it itself, so no pipe, `;`, `||` or `&`, nothing that waits for a key, keeps a server running, or measures speed, which changes with what else the computer does); `look:` what must be visible, for what no command can prove; `ask:` a choice of money or data that is hard to undo, and nothing else, since it stops the work. `check:` for behaviour, `look:` for what the eye judges. The step that builds a check writes a test that can fail.
- **Rules that must always hold** (sums, dates, sorting, import and export, sync, permissions) get a property test on top of a few examples: hundreds of invented cases that look for one that breaks the rule. The language's library when the project has it or may add it, else a loop over random cases with a fixed seed. The step says the rule in plain words: "Any list of prices splits without losing a cent".
- **Risk**: under the heading of a chapter where a mistake nobody sees would cost the user (money, accounts, permissions, their data, a published result), one line `risk: <what, in 2 to 6 words>`. A fresh reviewer then tries to break that chapter. None on the others.
- **What the user did not say**: the 2 or 3 needs of the `unsaid` part that fit become steps or part of one. They never outweigh what the user asked for.

Never write a fact nobody gave as known: it goes under Assumptions, or a first step checks it.

## 4. Deliver

The last message, with no tool call after it. In the reply language, no word of the trade (branch, commit, deploy, session):

1. Short lines, each with its bold start: what you will have at the end, told as the moment they use it; how it will look, in one sentence they can picture; what I assumed (the 3 that change the result most); what I need from you (Needs, or "nothing"; when it is for a phone or a tablet, also that device, to try it on at the end); what is not included; how big it is (chapters and steps, no time or cost estimate).
2. The map from the tool, in one code block, exactly as it came.
3. One line: Start builds all of it in one go, and a fresh reviewer tries it before you do; "show the plan" shows the details; ask for any change in plain words.
4. The next `/cook` requests, when there are any, and the line the state part gives.

No plan text, no prompt, no command: the plugin draws the buttons, and Start shows the folder and the checks before anything runs. Tell nobody to read a file.

The user asks for a change: call the tool again with the whole new plan, then deliver again. "Show the plan": its text in a code block.

The plan tool is missing (hooks off): write the plan in a code block under a line that holds only "Plan file: `~/.claude/plans/<name>.md`", then a prompt in the next block that opens with `/goal` (every box ticked with its check's output shown, the result compared with "What you said", or stop after N turns), and say to save the one and copy the other.

## What it learns

The memory part (numbered lines) tells how the user likes this kind of work: apply it, a line that only half fits goes under Assumptions, and one "[in doubt]" is one of the questions. It never removes a check or a stop. When they correct the plan in a way that shows how they like to work, call `mcp__skill-issue__remember` (the same thing as a line: `same`; the opposite: `instead`; else `new`) and end with "Noted: <what>. Say no and I forget it."

## Coming back

The `<resume>` part holds an unfinished project. No question, no further tool. In the reply language:

1. One sentence: what works already and where it stopped.
2. The map, in a code block, exactly as it is.
3. The last screenshot as a link, the command that opens the result and the thing to try, when they are known.
4. The next step in plain words, and what is still needed from the user for it.
5. The other unfinished projects by name, when there are any: `/cook <name>` opens one, `/cook <new idea>` starts something new.

The plugin draws the Continue button.
