# Debug: broken, slow or regressed

A debug prompt carries:

- The symptom, the machine, the steps to reproduce, the expected and actual result.
- The evidence the user gave (screenshot path, error text) and where the AI should look for more: log locations, configs, what changed recently.
- The order: find the root cause and show it (file:line, log line) before editing; fix at the root; add a check that failed before the fix.
- Self-verification: after the fix, the AI replays the user's steps and shows the result. Skipping this is the usual cause of "still broken" rounds. For a symptom that comes and goes (freeze, crash, stutter), the check states how long or how many times it must run clean, since one clean run proves little.
- What must keep working, especially features that broke in earlier fixes.
- Act or only explain, and which actions need the user's OK (installing packages, restarting services).

Questions worth asking: always or only sometimes; act or only explain. When the program does what its code says and people still complain, the rules are what is wrong: ask for the right ones (step 2 of SKILL.md).

Likely extras: a bug-diagnosis skill; higher effort for code the user did not write.

## Grill

- When did it start, and what changed just before (update, new config, new install)?
- Always, or only sometimes: after how long, under what load?
- What was already tried, and what did it change?
- What must keep working while it is fixed?
- How much risk is fine: may the AI restart services, reboot, downgrade?
- How will the user confirm it is fixed: which test, for how long?
