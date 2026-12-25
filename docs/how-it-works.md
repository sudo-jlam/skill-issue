# How it works

## What you see

1. A progress band above the input box while it works: three steps as dots on a line (context, questions, draft), then what the run really did (target, files read, questions asked, the skill picked) and a loading-screen gag ("collecting skill points…"). The first question usually comes within a few seconds: the plugin loads your profile, the notes and the target file itself instead of having Claude read them one by one.
2. Up to 4 quick questions about your rules (limits, exceptions, times), only when your files don't answer them.
3. The prompt, one line on what it will do, and the assumptions it made. After an update, one line on what changed. On the first run, one line about the setup.
4. Buttons above the input box. No menu to wait for, and the prompt is already saved in the plugin data folder (`prompts/`):

| Button | What it does |
|---|---|
| Here | Puts the prompt in the input box, where Enter sends it, and takes the work of `/prompt` out of the conversation, so Claude starts with a light context. When the turn did other work too, the conversation stays as it is. Not shown when the prompt is for another project, runs in plan mode or needs a plugin just installed: use New session. |
| Copy | Copies the prompt. First for ChatGPT, Codex, Gemini and claude.ai. |
| Improve | A deeper round of questions, then a sharper prompt. |
| New session | Opens Claude in the project's folder with the prompt already sent, at the effort and model it asks for. With the herdr terminal: a tab next to yours. |
| Install | Shown when a better skill exists: runs the install command shown in the reply, then rewrites the prompt to use it. When neither the shipped catalog nor a recent search lists the skill, it sends you to its page instead. |
| Do it here | For another app's prompt: runs it in this session instead. |

In a terminal, type the digit shown in front of a button while the box is empty, or click it. Install has no digit, so that nothing gets installed by a slip. Type anything else to go on without them; ask for a change ("make it shorter") and the new prompt gets its buttons too.

The `/prompt` skill runs on Sonnet at low effort.

### Quick runs

`/prompt -q` is for when you want the prompt now. The band shows two steps, no question comes, and the prompt is short. It guesses none of your rules: the prompt names what is open and has the AI that runs it ask you in one go before it edits. When nobody watches that run, the open points become listed assumptions instead. Limits on pushes, deletions and accounts stay. Improve, under the prompt, then loads what the quick run skipped and asks its deeper questions.

`/prompt --full` does the opposite: it asks even when the request looks complete.

## What you did not say

You ask for what you will see. A desktop widget also has to spare the battery, a shop has to never charge twice, a site has to read well on a phone. For work that builds something, `/prompt` and `/cook` add the 2 or 3 needs that fit the kind of project, from [skills/prompt/unsaid.md](../skills/prompt/unsaid.md), and one line tells you which. Say no and they go.

## /cook, for the big things

What it knows about each kind of work is in [skills/cook/craft/](../skills/cook/craft/): what to ask, what the plan must hold, how to build it and how to judge it, for a game, a site, an app, a feature or an audit. The plan keeps your own words, the look decided in full (colours, type, shapes, movement, what to avoid) and a list of what "good" means here, so the session that builds has a direction and not only a list of features.

1. **Say it in one sentence.** `/cook a small habit tracker, just for me`.
2. **Answer its questions.** They come in rounds of up to 4, each round built on your last answers: first the moment that matters and the look, then the content, the rules and their exceptions, last what would disappoint you. Every option is a real example, not a category. "You choose" is fine, and "just start" ends the questions.
3. **Look at the map.** A few short lines (what you get, how it looks, what it assumed, what it needs from you, what is left out, how big it is), then the whole work as a tree. Say what you want changed, or "show the plan" for the details.
4. **Press Start, say yes to the checks, then Enter.** It works on a new git branch, one step at a time with a commit for each, to the end. It may add packages inside the project; for anything outside it, it is told to ask. The line above the input box has one dot per step, and Map opens the whole project, in columns or as a tree. A notification and a short sound tell you when it asks something or is done. The run has a limit of turns, about 4 for each step: if it stops before the end, type `/cook`.
5. **Try it.** You get the way to open it, three things to try and a screenshot. "Stop after each chapter" lets you try each part before the next one.
6. **Closed it? Type `/cook`.** It shows where you were and the next small step. `/cook <name>` opens another unfinished project. A plan you never started is kept too, until five newer ones; when another project is unfinished, call it by its name.

| Mark | Meaning |
|---|---|
| ✓ | On a step: its check ran and the plugin read the result, not Claude's word. On a chapter: every step is done, looked at or chosen |
| ◆ | Looked at, or chosen by you: nothing to run |
| ◉ | Next |
| ! | Blocked, with the reason in the reply |
| ○ | To do |

For a rule that must always hold, such as "the parts add up to the total", a step gets a property test: it tries hundreds of made-up cases and looks for one that breaks the rule. This is not a mathematical proof.

When everything is built, a new Claude, which has not seen the work being done, opens the result at phone and desktop width, uses it and lists what a demanding customer would send back. That is repaired, then another new Claude looks again. A chapter where a hidden mistake would cost you (money, accounts, your data) also gets one that tries to break it: it must show a command that fails, a remark alone counts for nothing.

In auto mode Claude Code lets only Claude run commands. Claude then runs the approved check, word for word, and the plugin reads the answer of the engine itself. The plan file belongs to the plugin: Claude hands it what it learned and does not edit it.

Start shows you the folder and every command the checks will run, and asks. When the plan changes afterwards, by you or by Claude, Continue shows what is new and asks again. What is done stays done. If you change a check in the plan file while Claude works, that step does not run and waits for your yes.

A step that waits for something of yours, such as a key, is blocked, not finished: `/cook` finds it again and goes on with it. From 4 chapters on, Continue opens a new session, since a long conversation is read again at every step. On Windows it copies the command instead, to paste in Git Bash.

What it does not do: a check can still be too weak and pass, so try the result. New cases can be added to a test that already passed; changing, removing or skipping what is in it needs your yes. In a project built in one go you are asked once, at the end, with the reason for each change, so that nothing waits for you in the middle. That covers files whose name or folder says test or spec and the files that set up the tests, once they are committed in a git project. The rules "ask before you publish, pay or delete" are instructions to Claude, not a lock: keep real keys out of the project. An audit writes a report and changes nothing; the fixes are the next `/cook`.

The plan is a plain file in `~/.claude/plans/`.

## The best skills, without looking for them

Skills are packs of instructions that people publish for Claude. skill-issue keeps a reviewed catalog of about 60, sorted by need, and refreshes it every 30 days. How it chooses:

1. It says in one sentence what you want to have at the end. The words can mislead: "test my idea" is a prototype, "it lags when I scroll" is an animation problem.
2. It compares that sentence with a list of 39 needs, each with when it holds and when it does not, and takes up to 3, or none. None is common.
3. It reads the skills of those needs only, each with the case it fits, and looks at your project (its frameworks, its own commands) to take one, or none.
4. When no need covers a special job, it searches [skills.sh](https://skills.sh) with 2 or 3 English words. Only skills by authors on a short reviewed list come back: in December 2026 thousands of fake skills were published there, some with every security audit passed.

This is a search by meaning, done by the model itself: with 39 needs, it can read the whole list. A vector index would pay off with hundreds of them. How well it chooses is measured in [evals.md](evals.md#choosing-a-skill).

- When a skill you have fits the job, the prompt uses it the way its own instructions say it works best.
- When a better one exists and you don't have it, you see what it adds, what three security audits said (a warning is shown, a failure keeps it out), how many people installed it (which says it is popular, not that it is good), links to its page and repository, and an Install button. Nothing is installed without your OK.
- `/skill-issue:skills` shows which skills you use, which overlap, which you never use, and which you're missing, then tidies up with your OK.

## Session tools, only when they fit

Some plugins act in every session through hooks rather than in one prompt: context-mode keeps large tool output out of the context, caveman shortens replies, ponytail keeps code changes small. They cost tokens in every session, so a prompt never names them.

- Setup offers at most 2, only when your answers or the counted signals match one, never one you already have, and never two of the same style.
- Nothing is installed without your OK. What each costs and saves is in [evals.md](evals.md).
- `/skill-issue:skills` shows what each one costs and saves, and asks whether to keep it.

## It learns as you go

One local file, `~/.claude/plugins/data/skill-issue-skill-issue/memory.md`, holds your level and what you said about how you like to work, one line each. Read it, edit it, delete any line. A line you write yourself is changed only when you ask.

- Said for good ("always", "never", "from now on"), it becomes a rule for every prompt.
- Said about a kind of work ("no TypeScript", "I test on my phone"), it is kept for that kind of work. "Shorter" changes this prompt only, unless you say it for good.
- Do the opposite later, and the line is in doubt: the next prompt of that kind asks you once, and your answer stays.
- It learns only from what you type. Silence teaches it nothing, and it is told that no line removes a test, a question or a confirmation; most such lines are refused at once.
- One line tells you what was kept; say no and it is forgotten. A rule for every prompt, or forgetting a line of yours, needs your yes first.
- A line it wrote goes when you did no such work for a year, or when 30 newer ones have come.
- A correction about the content of one prompt changes only that prompt.
- When you start out, each prompt comes with one tip; as your level goes up, prompts get shorter and the extras more advanced. Setup sets the level, and you can change it any time.

## The files behind it

| Path | Role |
|---|---|
| [skills/prompt/SKILL.md](../skills/prompt/SKILL.md) | `/prompt`: context, questions, draft, delivery |
| [skills/prompt/quick.md](../skills/prompt/quick.md) | The steps of `/prompt -q` |
| [skills/cook/SKILL.md](../skills/cook/SKILL.md) | `/cook`: size, questions, plan, coming back |
| [skills/cook/craft/](../skills/cook/craft/) | What a good game, site, app, feature or audit needs, and how the look and the review are done |
| [hooks/cook.ts](../hooks/cook.ts) | The plan file, the map, the checks and the resume |
| [skills/prompt/targets/](../skills/prompt/targets/) | One file per target: Claude Code, Claude API, claude.ai, OpenAI, Codex, Gemini |
| [skills/prompt/types/](../skills/prompt/types/) | One file per kind of prompt: task, app, debug, design, learn, writing, ops, loop, ship, pr, handoff, api |
| [skills/prompt/notes/](../skills/prompt/notes/) | Prompting notes from each vendor's official guide |
| [skills/prompt/catalog.md](../skills/prompt/catalog.md) | The skill catalog, one line per skill, sorted by need |
| [skills/prompt/learning.md](../skills/prompt/learning.md) | What it remembers, and the levels |
| [skills/prompt/needs.md](../skills/prompt/needs.md) | The needs a skill can serve, and when each one holds |
| [hooks/memory.ts](../hooks/memory.ts) | What it remembers and how a line changes |
| [hooks/owners.ts](../hooks/owners.ts) | The authors whose skills a search may return |
| [skills/setup/](../skills/setup/) | `/skill-issue:setup`: the interview and the profile |
| [skills/skills/](../skills/skills/) | `/skill-issue:skills`: the skill check-up |
| [skills/skills/session-tools.md](../skills/skills/session-tools.md) | When a session tool is offered, how it is installed, and what it costs |
| [skills/skills/signals.sh](../skills/skills/signals.sh) | Counts from your local transcripts for that check, never their text |
| [hooks/register.tsx](../hooks/register.tsx) | The progress band, the `load` and `search` tools |
| [hooks/context.ts](../hooks/context.ts) | What every run needs, added to the request in one go: state, profile, notes, target |
| [hooks/deliver.ts](../hooks/deliver.ts) | The buttons under the prompt and what each one does |
| [scripts/launch.sh](../scripts/launch.sh) | Opens a terminal window for New session |

Each run loads only the files for its target and type, and only the skills of the needs that hold, to keep the token cost low. With hooks turned off (`disableAllHooks`), Claude reads the same files itself and you copy the prompt by hand. Copies of the notes and catalog in the plugin data folder override the shipped ones.
