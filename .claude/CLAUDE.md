# skill-issue

Only for sessions that edit this repo. If a /skill-issue command read a plugin file from another project, none of this applies there.

## What it is for

A Claude Code plugin. `/skill-issue:prompt` turns a rough request into a ready prompt for Claude Code, the Claude API, claude.ai, ChatGPT, Codex or Gemini, and picks the best skill and native Claude Code feature for it. The goal is the best tool at the right moment, each one completing the others, never a pile of tools that overlap or override each other. `/skill-issue:cook` plans a whole project as a map, runs its approved checks and builds it chapter by chapter (`hooks/plan.ts` is the pure part, `guard.ts` protects tests that passed, `cook.ts` runs it). `/skill-issue:setup` writes the user's profile; `/skill-issue:skills` checks installed skills.

## How to use it

- Installed as the local marketplace `skill-issue@skill-issue`, read in place: edits to a SKILL.md and the files it reads are live on the next run; changes to `.claude-plugin/*.json` or `hooks/` need `/reload-plugins`.
- Before each commit: `claude plugin validate . --strict` and `claude plugin test .`.
- Evals (cases in `evals/`, results in the gitignored `evals/results/`): `scripts/eval-numbers.sh -j 4` runs every case once with `--ablation none` and prints score, time, tokens and USD per case (`docs/evals.md`). Pick cases with `--case <glob>` (given twice, only the last counts); the script caps the spend at $12 unless `--max-cost-usd` says otherwise. `/prompt` runs on Sonnet at low effort through its frontmatter, whatever `--model` says: about $0.13 a case with the judge, $7.50 a pass of 58. Ask the user before a run of more than a few cases.
- Releases: bump `version` in `.claude-plugin/plugin.json`.
- Backend: `backend/api/search.ts` is the Vercel project `skill-issue-search` (account sudo-jlam), serving https://skill-issue-search.vercel.app/api/search. Deploy with `cd backend && npx vercel@latest deploy --prod`; skills.sh accepts the OIDC token Vercel gives the function, so there is no key. `backend/.env.local` holds a pulled OIDC token: never commit it. Eval runs block the network, so the `search` tool answers "unavailable" there; check it with a `claude -p` run.
- Talk to the user in French. The plugin and the repo are English only: every file, prompt, eval case, doc, commit message, PR and release note. French appears only as quoted user input in eval cases.

## How it works

- GitHub: this repo uses the account sudo-jlam only (git identity, gh, remote `sudo-jlam/skill-issue`, public); no other account touches it. A SessionStart hook in `.claude/settings.local.json` (gitignored) sets `GH_TOKEN` to sudo-jlam's token, so gh and `git push` use sudo-jlam. Do not run `gh auth switch`. Before a push or any gh write, `gh api user --jq .login` must print `sudo-jlam`; otherwise the hook did not run: stop and tell the user.
- Git identity in this clone: `jlam <jimmy-gb.lam@proton.me>`, set locally only (`git config --local`), matching the existing commits; never in the global config. The account lung595 must never touch this repo: no token, no push, no PR. Push, PR and release wait for the user's explicit OK each time, never assumed from an earlier yes.
- Personal data lives outside the repo in `~/.claude/plugins/data/skill-issue-skill-issue/` (profile.md, memory.md, notes and catalog copies, research), reached through `CLAUDE_PLUGIN_DATA`. It holds accounts and LAN details: never in commits, evals or shipped files. Data-folder copies of the catalog and notes override the shipped ones: update or delete them when the shipped files change.
- Plugin options live in `pluginConfigs."skill-issue@skill-issue"` of `~/.claude/settings.json`; a reinstall drops them, `claude plugin configure skill-issue@skill-issue --values-stdin` restores them.
- Token budget, since the skill loads on every `/prompt`: SKILL.md stays lean and new material goes in files read only for their case (types/, targets/, native.md); vendor notes under 7 kB for Anthropic and 4 kB for each other vendor; the catalog reaches the model by need through the `load` tool, one line per skill, never whole: `needs.md` holds the list of needs the model chooses from, with the same names as the catalog. After a change to either, run `benchmarks/choice.py`. `hooks/context.ts` decides what every run gets.
- After the prompt nothing is left to the model: `hooks/deliver.ts` reads the reply (code block, run command, skills.sh link) and draws the buttons. A change to step 4 of SKILL.md must keep that shape.
- `node scripts/check-audits.mjs` compares the catalog's audit verdicts with skills.sh; run it before a release.
- This file stays in `.claude/`: the strict check fails on a CLAUDE.md at the plugin root.
