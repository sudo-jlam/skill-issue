# How it works

## What you see

1. A progress band above the input box while it works: the five steps as dots on a line, the current one named, then what the run really did (skills found, questions asked, the skill picked) and a loading-screen gag ("collecting skill points…").
2. Up to 3 quick questions, only when it can't guess.
3. The prompt, one line on what it will do, and the assumptions it made. After an update, one line on what changed. On the first run, an offer to run the setup.
4. A menu:
   - For Claude Code, one command that opens Claude in the right folder with the prompt. Launch it (a new terminal, nothing to paste), copy it, or drop the prompt in this session's box. With the herdr terminal, it opens a tab in the right folder, or sends the prompt straight to a Claude already open on that project.
   - For other AIs, Copy.
   - Improve: a deeper round of questions, then a sharper prompt.
   - Done.

The `/prompt` skill runs on Sonnet.

## The best skills, without looking for them

skill-issue keeps a catalog of the most installed agent skills for each kind of job, built from the [skills.sh](https://skills.sh) leaderboard and its security audits, and refreshed every 30 days.

- When a skill you have fits the job, the prompt uses it the way its own instructions say it works best.
- When a better one exists and you don't have it, you see what it adds, how many people installed it, links to its page and repository, and an Install button. Nothing is installed without your OK.
- `/skill-issue:skills` shows which skills you use, which overlap, which you never use, and which you're missing, then tidies up with your OK.

## Session tools, only when they fit

Some plugins act in every session through hooks rather than in one prompt: context-mode keeps large tool output out of the context, caveman shortens replies, ponytail keeps code changes small. They cost tokens in every session, so a prompt never names them.

- Setup offers at most 2, only when your answers or the counted signals match one, never one you already have, and never two of the same style.
- Nothing is installed without your OK. What each costs and saves is in [evals.md](evals.md).
- Seven days later, `/prompt` says once that `/skill-issue:skills` can show what the tool changed: counts before and after, then an offer to remove it when it did not help.

## It learns as you go

After each prompt, skill-issue notes what you picked and what you corrected in a small local file, `learned.md` (no prompt text, no paths).

- Answer the same way 3 times and it stops asking.
- Correct the same thing twice and it stops doing it.
- As you get more fluent, prompts get shorter and the extras more advanced. When you start out, you get one Claude Code tip per prompt.
- Each time it learns something, one line tells you, and you can say it's wrong.

## The files behind it

| Path | Role |
|---|---|
| [skills/prompt/SKILL.md](../skills/prompt/SKILL.md) | `/prompt`: context, questions, draft, menu |
| [skills/prompt/targets/](../skills/prompt/targets/) | One file per target: Claude Code, Claude API, claude.ai, OpenAI, Gemini |
| [skills/prompt/types/](../skills/prompt/types/) | One file per kind of prompt: task, debug, design, learn, writing, ops, loop, ship, pr, handoff, api |
| [skills/prompt/notes/](../skills/prompt/notes/) | Prompting notes from each vendor's official guide |
| [skills/prompt/catalog.md](../skills/prompt/catalog.md) | The skill catalog, one line per skill, tagged by type |
| [skills/prompt/learning.md](../skills/prompt/learning.md) | What it learns and when |
| [skills/setup/](../skills/setup/) | `/skill-issue:setup`: the interview and the profile |
| [skills/skills/](../skills/skills/) | `/skill-issue:skills`: the skill check-up |
| [skills/skills/session-tools.md](../skills/skills/session-tools.md) | When a session tool is offered, how it is installed, and the 7-day check |
| [skills/skills/signals.sh](../skills/skills/signals.sh) | Counts from your local transcripts for that check, never their text |
| [hooks/register.tsx](../hooks/register.tsx) | Registers the tools that draw the progress bar and put the prompt in the input box; the first progress call also reports an update or a first run |

Each run reads only the files for its target and type, and greps the catalog for its type, to keep the token cost low. Copies of the notes and catalog in the plugin data folder override the shipped ones.
