# Roadmap

Today skill-issue is a Claude Code plugin. The goal is to support every other target and tool later, one at a time, each with its own eval cases. The plugin stays the recommended, full experience.

What comes next, most important first. Items leave this file when they ship and the changelog records them.

## 1. Quality and CI

Why first: every later change, including those made by another AI, gets checked without a manual step.

- [x] Run `claude plugin validate . --strict` and `claude plugin test .` in CI on every push (`.github/workflows/ci.yml`, green on GitHub since 2026-12-20).
- [x] Expand hook tests: clamped progress numbers, non-interactive run, refused fill, fill that throws, status cleared at turn end. Missing tools and a disabled refresh are not handled by `hooks/register.ts` (the refresh lives in `SKILL.md`), so they have no hook test.
- [ ] Done when: a pull request shows the validation and test results without a manual step. This needs the first push to GitHub.

## 2. Measurements

Why second: nobody knows yet what `/prompt` costs or whether it meets the goals stated in `SKILL.md`. Big choices below wait for these numbers.

- [x] Measure what `/prompt` costs: tokens in and out, wall time to the first question and to the prompt, and USD per run, for Claude Code and chat targets. The goals are a first question under 15 seconds and a prompt under 1 minute.
  - Record the numbers in `docs/evals.md` next to the eval scores, with the model and date.
- [x] Run and publish a full eval pass on all 20 cases. The 16 cases of the old Sonnet vs Opus comparison were not recorded; a new comparison on all 20 cases replaces it in `docs/evals.md`.
- [x] Check context use: `SKILL.md` plus the files read for a run stay under the token budget in `.claude/CLAUDE.md`.
- [x] Done when: a fresh clone can reproduce the numbers with one documented command (`scripts/eval-numbers.sh`).

## 3. Beyond Claude (on hold)

On hold until skill-issue has more users. Why it matters: the README promises ChatGPT, Codex and Gemini, and only one eval case covers another target (`chatgpt-meals`). Prove it before promising more.

- [ ] Add eval cases for each target: a prompt meant for ChatGPT or Gemini must not carry Claude Code extras (herdr, worktrees, `/goal`, plan mode). Add a check that the right target and type file are picked and the wrong ones left out.
- [ ] Deepen the non-Claude targets (OpenAI, Gemini, Claude API, claude.ai) where the evals show weakness. One target file per vendor, notes under 4 kB each.
- [ ] Cover more request types with shipped type files where a real need has no entry; one file per type, read only for that type.
- [ ] Done when: every target has at least two eval cases and no Claude-only extra leaks into a non-Claude prompt.

## Later

- [x] Skill search backend: a Vercel function (`backend/`) calls the skills.sh API with the project's OIDC token, keeps skills with three Pass audits and 1,000 installs or more, and caches each query a day on the CDN; the plugin's `search` tool caches a day too and falls back to the catalog. The user installs nothing and needs no key.
- [ ] Offer session tools (context-mode, caveman, ponytail) in `/skill-issue:skills`: what each does, its measured gain, that it runs as a hook every session rather than in the prompt, and what it hooks, installed only after the user's OK. Offer only a tool that completes what is installed (context-mode cuts input tokens, caveman output tokens, ponytail code) and flag one that repeats or fights another (two reply-style tools). Trust rule: the official marketplace, or a known repo with a license, recent activity and many stars.
- [ ] Run the evals in CI on a schedule or before release, with a cost cap and a tolerance, since the judge is not deterministic and a case costs about $0.15.
