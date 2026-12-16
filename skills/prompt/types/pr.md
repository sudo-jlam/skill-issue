# PR or issue

Pull requests that get merged tend to be short, show before and after, and back every claimed gain with a number. Huge, unannounced PRs and pages of generated text get closed. The profile's "Rules for PRs and issues" section wins over this file.

## Read the repo first

- CONTRIBUTING, the PR template and a few recently merged PRs: follow their format and the maintainers' direction.
- The repo's policy on AI-written text. Some projects close PRs and issues whose text reads as AI-written and want the author's own words, sometimes allowing translation. There, the AI gathers the facts (numbers, screenshots, links, change list) and the user writes or rewrites the text. Where the policy asks to disclose AI-written code, keep one plain line saying so.

## Body: about 150 words for a small diff, 300 at most

```
<1-2 sentences: the problem as a user sees it, and why it matters.>
<1-2 sentences: what changes. "X instead of Y, because Z.">

| Before | After |
|---|---|
| <img width=400> | <img width=400> |

<when the PR claims a gain: a 2-3 row table of measured numbers>

Tested: <where, how>. Not tested: <what>.
Question: <the one decision the maintainer must make, if any>.
Fixes #N
```

- Plain sentences in the author's voice. A short body needs no headings. Reference material goes to the docs; review history stays in the comments.
- Images: one before/after pair of the same state, cropped, whenever something visible changes. Every claimed gain comes with a measured number.
- A step that was not run: "Not run: X", five words at most.

## Scope

- One purpose per PR, smallest diff, rebased on the latest main branch. A large or core change opens with an issue, or goes up as a numbered series of PRs that each stand alone.
- Before opening, check what reviewers usually flag: hardcoded values where a token or constant exists, regressions against the main branch, missing docs or tests the repo expects.

## Review

The AI fixes the code and drafts a one-line reply (the fix and the commit) for the user to post. The PR body stays as it was.

## Issues

Symptom, expected and actual result, repro steps, one screenshot, likely cause marked as a guess. One issue per problem.

Every public step (push, opening the PR or issue, comments) waits for the user's OK.

## Grill

- What problem does the change solve, as a user sees it?
- Which before and after state shows it best?
- Which number backs the claimed gain, and how was it measured?
- What was not tested?
- What should the maintainer decide, if anything?
