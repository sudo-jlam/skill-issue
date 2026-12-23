# Task: build or change something

A task prompt carries:

- What to build or change, and the smallest version that counts as done.
- What stays exactly as it is: current design, behaviour, neighbouring features.
- The pattern to copy, by path: a sibling file, or an earlier project of the user's (profile).
- The check, run by the AI itself: build, test or lint command, or a screenshot compared with the expectation.
- A rule that must always hold (money adds up, what is saved comes back the same, a sort loses nothing): a property test, which tries hundreds of made-up cases, next to a few examples. Not for screens or texts.

Questions worth asking: which project, when it is not clear; then the user's rules (step 2 of SKILL.md).

Long work with many checkable steps that should run unattended: use the loop type ([loop.md](loop.md)) instead.

New project: the prompt has the AI read the closest examples, interview the user from starting assumptions the prompt lists (who uses it, what the first version does and leaves out) for the interview to confirm or correct, write SPEC.md for the user to approve and stop, ending with the exact message to send next to build from it. SPEC.md names the final check (the running result shown, on a phone-sized screen for anything people open on a phone), so the build session inherits it. This session has its own check, shown before it stops: every feature of the first version in SPEC.md has a pass/fail check.

Likely extras: test-driven development, a throwaway prototype, a review of the plan.

## Grill

- What does done look like: the first thing the user will try?
- Which edge cases matter: empty state, errors, keyboard, small screens?
- What must not change, even if it looks wrong?
- Is there an example to copy, in this project or elsewhere?
- How far does it go: local only, commit, PR, release?
- What is the time or usage budget?
