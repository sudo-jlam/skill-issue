<p align="center"><img src="assets/banner.png" alt="skill-issue" width="100%"></p>

# skill-issue

An add-on for [Claude Code](https://code.claude.com/docs/en/quickstart). You say what you want in one sentence, the way you would to a friend. It asks what only you know, then gets Claude to do the work and show that it works. Two commands to know:

| You type | Use it for | What happens |
|---|---|---|
| `/prompt` and your sentence | One job: a fix, a page, a worksheet | Your sentence comes back as a complete request, ready to run |
| `/cook` and your sentence | A whole project: a game, a website, an app, a big feature | It asks precise questions, draws the plan as a map, then builds all of it in one go |

## Install

You need Claude Code 2.1.336 or later. Never used a terminal? Read the [terminal guide](https://code.claude.com/docs/en/terminal-guide) first. On Windows, install [Git](https://git-scm.com/downloads/win) too. Then open a terminal (not a Claude conversation) and paste these two lines:

```
claude plugin marketplace add sudo-jlam/skill-issue
claude plugin install skill-issue@skill-issue
```

Then open Claude Code in the folder of your project (or any folder, for something new) and type one of the two commands. Already open? Type `/reload-plugins` first. It also works in the Code tab of the desktop app on the same computer.

## /prompt: one job

```
/prompt a worksheet on fractions for my 10-year-old students
/prompt the add button falls off the screen on my phone
```

A clear request gets no question, a vague one up to 4. Then you see the full request, and under it what it assumed, so you can correct it. Buttons above the input box put it in the box for you to send, copy it, improve it or open it in a new window. Each one has a digit to type. Nothing runs until you choose. For ChatGPT, Codex or Gemini, name the app in your sentence and paste the result there.

<p align="center"><img src="assets/demo.gif" alt="One line about a button that falls off the screen becomes a full request" width="760"></p>

## /cook: a whole project

```
/cook a small habit tracker, just for me
```

1. It asks about what makes the project yours, a few questions at a time, usually 8 to 16 in all: the moment you will use it, what "modern" or "fun" means to you, what comes first, what would disappoint you. "You choose" is a good answer to any of them.
2. It shows the map: every part of the work, how it will look, what it assumed, what it needs from you (your texts, your photos) and what is left out. Ask for any change in plain words.
3. You press Start, say yes to the list of checks it will run on your computer, then press Enter. It builds everything in one go, on a new git branch, with a commit for each step. Claude Code can work alone (auto mode) or ask you before each edit and command (manual mode): Shift+Tab changes the mode. A line above the input box shows one dot per step.
4. Before you see the result, a second, fresh Claude opens it and uses it the way you would, and what it finds weak is repaired. A part where a mistake would be costly (money, accounts, your data) also gets one that tries to break it.

You would rather try each part before the next? Press "Stop after each chapter" in place of Start. Closed the window? Type `/cook` alone and it picks up where it stopped.

A step turns to ✓ only when its test was run by the plugin and passed. Claude saying "done" does not count. ◆ means a step was only looked at, or was your choice. A notification and a short sound tell you when it asks something or is done. If it stopped before the end, type `/cook`.

**It learns how you like things.** Say "never do X" once and it becomes a rule. Correct a prompt or a map in a way that shows how you work ("no TypeScript", "I test on my phone") and it remembers it for that kind of work. If you do the opposite later, it asks which one you want, once. It tells you what it keeps, and "no" makes it forget. It is all in one file you can read and edit, on your computer.

**`/prompt` picks the right skill, or none.** Skills are packs of instructions other people publish. It works out what you want to end up with, not which words you used: "test my idea" gets a quick prototype, not a test suite. Most requests need no skill, and then it says nothing.

## Does it help?

Measured for `/prompt` only: vague requests for a small program, then hidden tests on the finished code. Share of tests passed ([all the numbers, failures included](docs/benchmark.md)):

| | Sonnet 5.6 | Haiku 5.5 |
|---|---|---|
| Your request + "Ask me questions first if anything is unclear." | 75% | 66% |
| With skill-issue | **88%** | **96%** |

- The two columns are different requests and versions (Sonnet on 0.9.1, Haiku on 0.9.0), so do not compare them with each other.
- It is slower and costs more. Sonnet: about 90 seconds instead of 34, and 31 cents a run instead of 12 at API prices. Haiku: about 3 minutes instead of 40 seconds, and 18 cents instead of 1.
- With Sonnet, a small and clear request gains nothing: send it as it is.
- The programs are small (about 500 lines) and the person answering the questions was played by an AI.
- These numbers are from before `/cook` and the memory existed. `/cook` works on real projects, but it has not been compared with a plain request yet, so there is no number for it.

**What it does not do.** A test can be too weak and still pass, so try the result yourself. It tells Claude to ask before it publishes, pays or deletes, but that is an instruction and not a lock: keep real passwords and keys out of the project. No skill or plugin is installed without your OK; `/cook` may add packages inside the project it builds. [Privacy](docs/privacy.md).

Two more commands: `/skill-issue:setup` (2 minutes) fits everything to how you work, and `/skill-issue:skills` checks the skills you have installed.

[How it works](docs/how-it-works.md) · [Settings and other commands](docs/settings.md) · [Benchmark](docs/benchmark.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md) · [MIT license](LICENSE)
