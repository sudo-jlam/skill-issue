# Evals

## Before each commit

```
claude plugin validate . --strict
claude plugin test .
```

## Eval cases

Cases live in [evals/](../evals/), one folder per case with a `case.yaml`. Results go to `evals/results/`, which is gitignored.

Run them from the repo root (replace the path with your clone):

```
claude plugin eval . --runs 1 --no-publish --trust-plugin --model opus --judge-model sonnet --allow-tools "Read(//path/to/skill-issue/**)"
```

- `--case <name>` runs one case.
- `--ablation none` skips the no-plugin arm.
- `--max-cost-usd` caps the spend.

Measured on Opus: about $0.35 a case with `--ablation none`, $0.45 without.

Last full comparison, on 16 shared cases: Sonnet 101/108, Opus 102/108. `/prompt` runs on Sonnet since then.

| Case | Tag | What it checks |
|---|---|---|
| anim-jank | v04 | Janky animation while scrolling |
| chatgpt-meals | v04 | Prompt meant for ChatGPT, not Claude Code |
| design-gap | smoke | Spacing fix with a vague taste word, phrased like a real user request |
| design-premium | v04 | Rework a design that looks generic and AI-made |
| game-mod-freeze | v04 | Game freezes after installing a mod on Linux |
| improve-prompt | v04 | Improve a pasted prompt full of folklore |
| learn-notes | v04 | Student revising from their own course notes (tutor mode) |
| learn-redis | smoke | Learning request from a student, phrased like a real user request |
| linux-black-screen | v04 | Black screen after a GPU driver update, only a TTY left |
| loop-budget | v04 | Long unattended migration with a budget |
| non-native-english | v04 | Non-native English speaker asking for a photo rename script |
| ops-nvidia | smoke | Black screen after a driver update, phrased like a real user request |
| pr-blur | smoke | Pull request for a visual fix, phrased like a real user request |
| rewrite-voice | v04 | Rewrite a supplied text and keep the voice |
| ship-release | v04 | Release and push in the usual house style |
| site-resto | v04 | Restaurant website for a non-developer owner |
| task-orbit | smoke | Feature request for a Bluetooth panel plugin, phrased like a real user request |
| teacher-quiz | v04 | Teacher asking for a quiz with an answer key |
| ui-tweak-screenshot | v04 | Small UI change described from a screenshot |
| vibe-app | v04 | Vibe coder asking for an app like an existing product |
