# Audit

## Ask

- What worries them, and what happened that made them ask.
- Which areas, which screens or parts, on which device; what is out of bounds.
- What they will do with the result: repair it themselves, have it repaired, decide. Asked for the repairs in the same sentence: the report still comes first, they pick, and the repairs are the next `/cook`. Tell them that order from the first reply, also when you are still asking where the project is.

## Plan

- `stops: none`. One chapter per area they named. No code changes: the last step writes the findings in one report in the project, each with place, proof, severity and repair. Say both under the map: which file is added, and that nothing else changes.
- The user then picks, and the repairs are the next `/cook`.
- What counts as proof:

| Area | Proof |
|---|---|
| security | the project's dependency audit, a search for secrets in files and history, the path from input to harm; never an attack on a live system |
| design | screenshots of the real screens, phone width, light and dark, contrast as numbers |
| speed | the slow case measured several times, the median |
| battery | wakeups, CPU time or power draw on the real device; no device: "not measured", and no gain claimed |
| accessibility | keyboard only, an automatic checker |
| reliability | the failing case replayed |

For repairs: one per step, its number before and after, and a test that failed before.

## Build

- A finding is something you reproduced or measured. A suspicion is listed apart, with what would settle it.
- The worst first, by harm to the person who uses it. Ten findings that matter beat fifty that are true.
- Say what was not looked at.

## Review

Reproduce the five worst findings from the report alone. Which one is wrong, exaggerated or not explained enough to be repaired by someone else? What did the report miss in the area that worried the user?
