# How it works

## What you see

1. A progress band above the input box while it works: three steps as dots on a line (context, questions, draft), then what the run really did (target, files read, questions asked, the skill picked) and a loading-screen gag ("collecting skill points…"). The first question usually comes within a few seconds: the plugin loads your profile, the notes and the target file itself instead of having Claude read them one by one.
2. Up to 4 quick questions about your rules (limits, exceptions, times), only when your files don't answer them.
3. The prompt, one line on what it will do, and the assumptions it made. After an update, one line on what changed. On the first run, one line about the setup.
4. Buttons above the input box. No menu to wait for, and the prompt is already saved in the plugin data folder (`prompts/`):

| Button | What it does |
|---|---|
| Here | Puts the prompt in the input box and takes the work of `/prompt` out of the conversation, so Claude starts with a light context. When the turn did other work too, the conversation stays as it is. Not shown when the prompt is for another project: use New session. |
| Copy | Copies the prompt. First for ChatGPT, Codex, Gemini and claude.ai. |
| Improve | A deeper round of questions, then a sharper prompt. |
| New session | Opens Claude in the project's folder with the prompt already sent, at the effort and model it asks for. With the herdr terminal: a tab next to yours. |
| Install | Shown when a better skill exists: runs the install command shown in the reply, then rewrites the prompt to use it. |
| Do it here | For another app's prompt: runs it in this session instead. |

In a terminal, the digits 1 to 3 press Here, Copy and Improve while the box is empty; ctrl+x then Tab reaches the others, or click them. Type anything else to go on without them; ask for a change ("make it shorter") and the new prompt gets its buttons too.

The `/prompt` skill runs on Sonnet at low effort.

## The best skills, without looking for them

skill-issue keeps a catalog of the most installed agent skills for each kind of job, built from the [skills.sh](https://skills.sh) leaderboard and its security audits, and refreshed every 30 days.

- When a skill you have fits the job, the prompt uses it the way its own instructions say it works best.
- When a better one exists and you don't have it, you see what it adds, how many people installed it, links to its page and repository, and an Install button. Nothing is installed without your OK.
- `/skill-issue:skills` shows which skills you use, which overlap, which you never use, and which you're missing, then tidies up with your OK.

## Session tools, only when they fit

Some plugins act in every session through hooks rather than in one prompt: context-mode keeps large tool output out of the context, caveman shortens replies, ponytail keeps code changes small. They cost tokens in every session, so a prompt never names them.

- Setup offers at most 2, only when your answers or the counted signals match one, never one you already have, and never two of the same style.
- Nothing is installed without your OK. What each costs and saves is in [evals.md](evals.md).
- `/skill-issue:skills` shows what each one costs and saves, and asks whether to keep it.

## It learns as you go

A small local file, `learned.md`, holds your level and the rules your corrections left (no prompt text, no paths).

- Say a correction in words meant to last ("always", "never", "from now on") and it becomes a rule. One line tells you, and you can say it's wrong.
- A correction about one prompt changes only that prompt.
- When you start out, each prompt comes with one tip; as your level goes up, prompts get shorter and the extras more advanced. Setup sets the level, and you can change it any time.

## The files behind it

| Path | Role |
|---|---|
| [skills/prompt/SKILL.md](../skills/prompt/SKILL.md) | `/prompt`: context, questions, draft, delivery |
| [skills/prompt/targets/](../skills/prompt/targets/) | One file per target: Claude Code, Claude API, claude.ai, OpenAI, Codex, Gemini |
| [skills/prompt/types/](../skills/prompt/types/) | One file per kind of prompt: task, debug, design, learn, writing, ops, loop, ship, pr, handoff, api |
| [skills/prompt/notes/](../skills/prompt/notes/) | Prompting notes from each vendor's official guide |
| [skills/prompt/catalog.md](../skills/prompt/catalog.md) | The skill catalog, one line per skill, tagged by type |
| [skills/prompt/learning.md](../skills/prompt/learning.md) | What it remembers, and the levels |
| [skills/setup/](../skills/setup/) | `/skill-issue:setup`: the interview and the profile |
| [skills/skills/](../skills/skills/) | `/skill-issue:skills`: the skill check-up |
| [skills/skills/session-tools.md](../skills/skills/session-tools.md) | When a session tool is offered, how it is installed, and what it costs |
| [skills/skills/signals.sh](../skills/skills/signals.sh) | Counts from your local transcripts for that check, never their text |
| [hooks/register.tsx](../hooks/register.tsx) | The progress band, the `load` and `search` tools |
| [hooks/context.ts](../hooks/context.ts) | What every run needs, added to the request in one go: state, profile, notes, target |
| [hooks/deliver.ts](../hooks/deliver.ts) | The buttons under the prompt and what each one does |
| [scripts/launch.sh](../scripts/launch.sh) | Opens a terminal window for New session |

Each run loads only the files for its target and type, and only the catalog lines of its type, to keep the token cost low. With hooks turned off (`disableAllHooks`), Claude reads the same files itself and you copy the prompt by hand. Copies of the notes and catalog in the plugin data folder override the shipped ones.
