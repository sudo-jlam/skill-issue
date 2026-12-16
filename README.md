# skill-issue

**Make no mistakes.**

Type what you want, roughly, in your own words. skill-issue turns it into a clear prompt for Claude Code, claude.ai, ChatGPT, Codex or Gemini, asks only what it can't guess, and copies it for you.

```
/prompt the gap under the bluetooth panel looks off
```

Typing `/prompt` is enough: Claude Code completes it to `/skill-issue:prompt`.

Who it helps, and what it adds for each: [docs/use-cases.md](docs/use-cases.md).

## Install

In a terminal, outside Claude Code, with Claude Code 2.1.271 or later (check with `claude --version`):

```
claude plugin marketplace add sudo-jlam/skill-issue
claude plugin install skill-issue@skill-issue
```

It's free: "marketplace" is Claude Code's word for a place plugins come from.

Then once, inside Claude Code, a one-minute interview so prompts fit how you work:

```
/skill-issue:setup
```

## What you see

1. A progress bar under the input box while it works: the real step, then a loading-screen gag ("collecting skill points…").
2. Up to 3 quick questions, only when it can't guess.
3. The prompt, one line on what it will do, and the assumptions it made.
4. For Claude Code, one command that opens Claude in the right folder with the prompt: Launch it (a new terminal, nothing to paste), copy it, or drop the prompt in this session's box. With herdr, it opens a tab in the right folder, or sends the prompt straight to a Claude already open on that project. For other AIs, Copy. Or Improve (a deeper round of questions, then a sharper prompt), or Done.

## The best skills, without looking for them

skill-issue keeps a catalog of the most installed agent skills for each kind of job, built from the [skills.sh](https://skills.sh) leaderboard and its security audits, and refreshed every 30 days.

- When a skill you have fits the job, the prompt uses it the way its own instructions say it works best.
- When a better one exists and you don't have it, you see what it adds, how many people installed it, links to its page and repository, and an Install button. Nothing is installed without your OK.
- `/skill-issue:skills` shows which skills you use, which overlap, which you never use, and which you're missing, then tidies up with your OK.

## Commands

| Command | What it does |
|---|---|
| `/prompt <request>` | Writes the prompt |
| `/skill-issue:setup` | One-minute interview, then a few starter skills that fit you |
| `/skill-issue:skills` | Checks your skills: usage, overlaps, gaps |

## Settings

Change them with `/plugin`, then skill-issue, then Configure.

| Setting | Values | Default |
|---|---|---|
| Reply language | any language, or auto | auto: the language you write in |
| Prompt language | auto, english, same as reply | auto: English for coding agents, your language for chat apps and written content |
| Questions before writing | auto, always, never | auto |
| Under the prompt | summary, one line per choice, none | summary |
| Refresh prompting notes | on, off | on |

## It learns as you go

After each prompt, skill-issue notes what you picked and what you corrected, in a small local file (`learned.md`, no prompt text, no paths). Answer the same way three times and it stops asking. Correct the same thing twice and it stops doing it. As you get more fluent, prompts get shorter and the extras more advanced; when you start out, you get one Claude Code tip per prompt. Each time it learns something, one line tells you, and you can say it's wrong.

## Privacy

- Your profile lives in `~/.claude/plugins/data/` and is deleted when you uninstall the plugin.
- Setup starts with an interview. It reads your past prompts or GitHub only if you pick them, and only the folders you choose. Like everything in Claude Code, what it reads goes to the model provider to be processed.
- Prompts meant for ChatGPT, Gemini or claude.ai leave out personal details the task doesn't need.
- The plugin ships prompting notes from each vendor's official guide. With refresh on, it re-reads those public guides in the background every 14 days.

## License

MIT
