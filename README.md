<p align="center">
  <img src="assets/banner.png" alt="skill-issue banner" width="100%">
</p>

# skill-issue

> **Today** skill-issue is a Claude Code plugin: it writes prompts for Claude Code, the Claude API, claude.ai, ChatGPT, Codex and Gemini, but it runs inside Claude Code. **The goal** is to support every other tool and target later, with the plugin staying the full experience. See the [roadmap](ROADMAP.md).

**Make no mistakes.** A Claude Code plugin that turns a rough request into a clear, ready prompt for Claude Code, the Claude API, claude.ai, ChatGPT, Codex or Gemini.

```
/prompt the gap under the bluetooth panel looks off
```

You get up to 3 quick questions, then the prompt, the assumptions it made, and buttons to launch or copy it.

## Install

In a terminal, with Claude Code 2.1.328 or later (`claude --version`):

```
claude plugin marketplace add sudo-jlam/skill-issue
claude plugin install skill-issue@skill-issue
```

## Update

```
claude plugin marketplace update skill-issue
claude plugin update skill-issue@skill-issue
```

Then run `/reload-plugins` or restart Claude Code. To skip these commands, turn on auto-update for the skill-issue marketplace in `/plugin`, then Marketplaces, or say yes when setup offers it: Claude Code checks for a new version in the background and loads it at the next start or `/reload-plugins`. Your settings, profile and learned answers are kept.

## Quick start

1. In Claude Code, run `/skill-issue:setup` once: a short interview so prompts fit how you work. The first `/prompt` offers it too.
2. Type `/prompt` and what you want, in your own words. Claude Code completes it to `/skill-issue:prompt`.
3. Pick what to do with the prompt: Launch it in a new Claude Code terminal, Copy it for another AI, Improve it with a deeper round of questions, or Done.

## Features

- **Asks only what it can't guess**: none for a small, clear request, up to 3 short questions otherwise.
- **Follows each vendor's own guide**: prompting notes from Anthropic, OpenAI and Google, re-read from their public guides every 14 days.
- **Picks the best tools for the job, not the most**: a catalog built from the [skills.sh](https://skills.sh) leaderboard and its security audits, plus a live search of skills.sh for needs the catalog misses. Tools are picked to complete each other, never two that do the same job. Nothing is installed without your OK.
- **Session tools, only when they fit**: setup offers context-mode, caveman or ponytail only when your answers or your session counts match one, and `/skill-issue:skills` checks after 7 days whether it helped.
- **Learns as you go**: answer the same way 3 times and it stops asking; correct the same thing twice and it stops doing it.

## Commands

| Command | What it does |
|---|---|
| `/prompt <request>` | Writes the prompt (short for `/skill-issue:prompt`) |
| `/skill-issue:setup` | A short interview that adapts to you, then the session tools and starter skills that fit |
| `/skill-issue:skills` | Checks your skills: usage, overlaps, gaps |

## Settings

Change them with `/plugin`, then skill-issue, then Configure. Values and details: [docs/settings.md](docs/settings.md).

| Setting | Default |
|---|---|
| Reply language | auto: the language you write in |
| Prompt language | auto: English for coding agents, your language for chat apps |
| Questions before writing | auto |
| Under the prompt | summary |
| Refresh prompting notes | on |
| Search skills.sh | on: sends only the need in a few words ([privacy](docs/privacy.md)) |

## Docs

| Page | What's in it |
|---|---|
| [How it works](docs/how-it-works.md) | The four steps, the skill catalog, learning, the files behind it |
| [Use cases](docs/use-cases.md) | Who it helps and what it adds for each, with sources |
| [Settings](docs/settings.md) | Every setting, its values, and how to restore them |
| [Privacy](docs/privacy.md) | What it reads, what it stores, what leaves your machine |
| [Evals](docs/evals.md) | Tests, eval cases, and how to run them |
| [Changelog](CHANGELOG.md) | What changed in each version |
| [Roadmap](ROADMAP.md) | What comes next: CI evals, then non-Claude targets |

## License

[MIT](LICENSE)
