# Target: Claude Code

Shape: a message typed into a Claude Code session in the project. Claude reads the repo itself, so the prompt carries what the repo cannot tell: intent, scope, preferences and the check. Name files with `@path` and screenshots by path.

Settings go on the run command as flags: `--model`, `--effort low|medium|high|xhigh|max`, `--permission-mode plan`. Typed as `/model` or `/effort` they would change the user's default for every later session.

Extras, added when they fit:

- questions: always, except on a run nobody watches. Adds "Ask any question you have with the AskUserQuestion tool, 2 to 4 options each, the recommended one first; plain text only if I ask for it." Interactive questions answer in one click and keep the run moving.
- check loop: a pass/fail check exists (tests, build, lint, screenshot). Adds "run X and fix until it passes".
- model and effort: the profile's model preferences; higher effort for bugs in unfamiliar code, lower for quick back-and-forth.
- closing: someone is watching the run. The report opens with one verdict line (done and checked, done but not checked, or blocked).
