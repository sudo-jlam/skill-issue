# skill-issue

## GitHub account

This folder and this plugin use the GitHub account sudo-jlam, and only that one: git identity, gh, remote (`sudo-jlam/skill-issue`, private). No other GitHub account touches this repo. Wrap every GitHub command, including `git push`, which authenticates through gh:

```
gh auth switch -u sudo-jlam
# git push, gh pr ..., gh repo ...
gh auth switch -u <your-default-account>
```

## Install and personal data

Claude Code installs this folder as the local marketplace `skill-issue@skill-issue` and reads it in place. Edits to a SKILL.md and the files it reads are live on the next run; changes to `.claude-plugin/*.json` or `hooks/` need `/reload-plugins`.

The user's personal data lives outside the repo, in `~/.claude/plugins/data/skill-issue-skill-issue/` (profile.md, learned.md, notes cache); skills reach it through `CLAUDE_PLUGIN_DATA`. It holds accounts and LAN details, so it stays out of commits, evals and shipped files. The plugin options live in `pluginConfigs."skill-issue@skill-issue"` of `~/.claude/settings.json`; a reinstall drops them, and `claude plugin configure skill-issue@skill-issue --values-stdin` restores them.

## Checks

Before each commit:

```
claude plugin validate . --strict
claude plugin test .
```

This file stays in `.claude/`: the strict check fails on a CLAUDE.md at the plugin root.

Evals (5 cases in `evals/`, results in the gitignored `evals/results/`):

```
claude plugin eval . --runs 1 --no-publish --trust-plugin --model opus --judge-model sonnet --allow-tools "Read(//path/to/skill-issue/**)"
```

One case costs about $0.22 (pick it with `--case <name>`); all five cost about $1.15. Ask the user before a full run.

## Token budget

The skill loads on every `/prompt`, so each change keeps it within budget:

- Vendor notes (`skills/prompt/notes/` and their refreshed copies): under 7 kB for Anthropic, under 4 kB for each other vendor.
- The catalog is read by Grep on its type tag (`#<type>`), one line per skill, never whole.
- The Log in learned.md is capped at 10 lines.

## Releases

Bump `version` in `.claude-plugin/plugin.json` for each release.

## Language

Talk to the user in French. Write files, prompts and commit messages in English.
