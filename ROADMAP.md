# Roadmap

What comes next, in rough order. Items leave this file when they ship and the changelog records them.

## Distribution

- [ ] Keep the Claude Code plugin as the full experience: `/skill-issue:prompt`, `/skill-issue:setup`, `/skill-issue:skills`, hooks and settings.
- [ ] Decide on a skill-only download for directories such as [skills.sh](https://skills.sh): a variant that works without `progress`, `fill`, `user_config`, `${CLAUDE_PLUGIN_DATA}` or `${CLAUDE_SKILL_DIR}`.
  - Store state under a plain path with fallbacks (for example `~/.skill-issue/`), and ship defaults for every setting.
  - Document what degrades (no progress bar, no prompt-box fill, no background refresh, no learned defaults) and keep the plugin as the recommended install.
  - Done when: a copy added to `~/.claude/skills` runs `/prompt` end to end without plugin hooks or tools.
- [ ] Get listed on skills.sh: the repository currently returns 404 there.
  - Publish the skill-only layout skills.sh expects, with one page per skill and an install command.
  - Pass the three skills.sh audits (Gen Agent Trust Hub, Socket, Snyk) with Pass on all three; fix or document anything that fails.
  - Done when: `/sudo-jlam/skill-issue/<skill>` resolves and its install command works.

## Beyond Claude

- [ ] Deepen the non-Claude targets: Codex and ChatGPT, Gemini, Claude API and claude.ai.
  - Keep one target file per surface, with its own prompting notes and sources; notes stay under 4 kB each.
  - Add a target whenever users ask for it and its vendor guide is stable enough to refresh.
- [ ] Add eval cases for each target, not only Claude Code: a prompt meant for ChatGPT or Gemini must not carry Claude Code extras (herdr, worktrees, `/goal`, plan mode).
- [ ] Cover more request types with shipped type files where a real need has no entry; one file per type, read only for that type.
- [ ] Done when: every target has at least two eval cases and no Claude-only extra leaks into a non-Claude prompt.

## Measurements

- [ ] Measure what `/prompt` actually costs: tokens in and out, wall time to the first question and to the prompt, and USD per run, for Claude Code and chat targets.
  - Check the goals already stated in `SKILL.md`: first question under 15 seconds, prompt under 1 minute.
  - Record the numbers in `docs/evals.md` next to the eval scores, with the model and date.
- [ ] Run and publish a full eval pass on all 20 cases, not only the shared 16; keep the latest Sonnet vs Opus comparison up to date.
- [ ] Add a budget check for context use: `SKILL.md` plus the files read for a run should stay under the token budget, and new material goes to `types/`, `targets/` or `native.md` unless it is needed every run.
- [ ] Measure the background refresh (notes every 14 days, catalog every 30 days): model, tokens, time, and whether skipping it on stale files is cheaper than running it.
- [ ] Done when: a fresh clone can reproduce the numbers with one documented command.

## Quality and CI

- [ ] Run `claude plugin validate . --strict` and `claude plugin test .` in CI on every push.
- [ ] Run the eval suite in CI on a schedule or before release, with a cost cap; fail on a score drop.
- [ ] Expand hook tests beyond the two progress and fill cases: non-interactive runs, refused fill, missing tools, disabled refresh.
- [ ] Add a test for each new target and type file: the right file is picked and the wrong ones are left out.
- [ ] Done when: a pull request shows the validation, test and eval results without a manual step.

## Catalog scope: context-mode

- [ ] Do not add context-mode to the catalog as it stands. The catalog lists agent skills from skills.sh with three Pass audits and a one-step install; context-mode is not a task skill and is not in the catalog.
- [ ] If a context-management skill appears on skills.sh and fits a prompt need, judge it by the same rule as any other entry in `catalog-refresh.md`: high installs, steady activity, Pass on all three audits.
- [ ] Done when: the catalog only ever offers skills that meet those criteria, and the prompt skill never recommends installing a tool outside the catalog without the user's OK.
