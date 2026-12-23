<p align="center">
  <img src="assets/banner.png" alt="skill-issue banner" width="100%">
</p>

# skill-issue

Type a rough request in Claude Code. Get back a prompt with the scope, the limits and a way to check the work.

<p align="center">
  <img src="assets/demo.gif" alt="A real run: one line about a button that falls off the screen becomes a full prompt" width="760">
</p>

```
/prompt a worksheet on fractions for my 10-year-old students
/prompt a website for my flower shop
/prompt the add button falls off the screen on my phone
```

## Install

You need Claude Code 2.1.328 or later. New to it? Follow the [quickstart](https://code.claude.com/docs/en/quickstart), and the [terminal guide](https://code.claude.com/docs/en/terminal-guide) if you have never used a terminal. On Windows, install [Git](https://git-scm.com/downloads/win) first.

Open a terminal (not a Claude conversation) and paste these two lines:

```
claude plugin marketplace add sudo-jlam/skill-issue
claude plugin install skill-issue@skill-issue
```

Then open Claude Code and type `/prompt` and what you want. Once installed, it also works in the Code tab of the desktop app on the same computer.

## A real run

The folder holds a small to-do page. You type:

```
/prompt the add button falls off the screen on my phone
```

You get this back (cut to the main lines):

> On my phone, the Add button of this to-do page falls off the screen. Fix it. The page is @index.html and @style.css.
>
> Expected: the whole Add button is visible and tappable next to the text field, with no sideways scrolling, on screens from 320px to 430px wide. On a desktop window the card keeps its current max width and look.
>
> Find the root cause and show me the line(s) that cause it before editing. [...]
>
> Check: use the run skill to open the page at 320, 360, 390 and 1280px wide. [...] If you can't run the check, say so instead of calling it fixed.

Under it, you read what it assumed: your phone's screen is between 320 and 430px wide. Buttons let you run the prompt, copy it, improve it or open it in a new session.

## What you can expect

- **Few questions.** The request above got none. A vague one gets up to 4.
- **Your choice of AI.** It writes for Claude Code, the Claude API, claude.ai, ChatGPT, Codex and Gemini, using each vendor's prompting guide. You run it inside Claude Code.
- **A skill that fits.** It picks one from a catalog built on [skills.sh](https://skills.sh) installs and security audits. Nothing is installed without your OK.
- **It remembers corrections.** Say "never do X" once and it becomes a rule for later prompts.

## Does it help?

We gave Claude vague requests for a small app, then ran the finished code through hidden checks. Share of checks passed:

| | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| Your request + "Ask me questions first if anything is unclear." | 75% | 66% |
| With skill-issue | **88%** | **96%** |

The two columns come from different requests: Sonnet with version 0.9.1, Haiku with 0.9.0. It takes one and a half to three minutes in all instead of about half a minute, and costs more. With Sonnet, a small, clear request gains nothing. [All the numbers, failures included](docs/benchmark.md).

## Commands

| Command | What it does |
|---|---|
| `/prompt <request>` | Writes the prompt (short for `/skill-issue:prompt`) |
| `/skill-issue:setup` | A short interview, so prompts fit how you work |
| `/skill-issue:skills` | Shows which skills you use, which overlap, which you miss |

## Privacy

Your profile is a file on your machine. The skill search sends a few words describing the need, never your request. You can turn it off. [Details](docs/privacy.md).

## More

[How it works](docs/how-it-works.md) · [Using Claude well](docs/guide.md) · [Use cases](docs/use-cases.md) · [Settings and updates](docs/settings.md) · [Evals](docs/evals.md) · [Benchmark](docs/benchmark.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

[MIT license](LICENSE)
