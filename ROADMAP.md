# Roadmap

Today skill-issue is a Claude Code plugin. The goal is to support every other target and tool later, one at a time, each with its own eval cases. The plugin stays the recommended, full experience.

What comes next, most important first. Items leave this file when they ship and the changelog records them.

## 1. Proof

- [ ] Measure whether a chosen skill makes the result better, not only whether the right one is chosen.
- [ ] Measure whether the review of `/cook` makes the finished project better, by building the same projects without it.

## 2. Beyond Claude

Why it matters: the README promises ChatGPT, Codex and Gemini.

- [ ] Deepen the non-Claude targets (OpenAI, Gemini, Claude API, claude.ai) where the evals show weakness. One target file per vendor, notes under 4 kB each.
- [ ] Cover more request types with shipped type files where a real need has no entry; one file per type, read only for that type.
- [ ] Done when: every target has at least two eval cases (ChatGPT, Codex and Gemini do; the Claude API and claude.ai have one each) and no Claude-only extra leaks into a non-Claude prompt.

## Later

- [ ] Run the evals in CI on a schedule or before release, with a cost cap and a tolerance, since the judge is not deterministic and a case costs about $0.13.
