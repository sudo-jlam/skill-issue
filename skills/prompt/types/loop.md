# Loop: multi-step work that runs unattended

Use a loop only when all five hold: a machine check decides done and the agent cannot edit it; the work is many small iterations; the blast radius is bounded (branch, worktree, sandbox); a cap exists (turns, budget, time); a human approves the result (PR, report). Otherwise write a task prompt. The form: waiting on something external, `/loop`; one end condition in the session, `/goal`; laptop closed, `/schedule`; a scripted batch, a `claude -p` loop with `--max-budget-usd`.

The pipeline: plan, fresh context, loop, report. Deliver two things.

1. A plan file, in `~/.claude/plans/<name>.md` unless the profile names another folder. Show it whole in its own code block, right under a line that holds only "Plan file: `<path>`". Sending the prompt is the user's approval: the plugin then writes the file. It holds:
   - goal, scope and non-goals
   - decisions already made, so a fresh session keeps them
   - ordered checkbox steps, each small, finished on its own, with its check
   - stop conditions and the budgets: time, usage or money, and the most agents at once. A money budget is a hard cap the harness enforces, such as `--max-budget-usd` on the command written inside the prompt, since an agent that estimates its own spend overshoots it
   - the end action, if the user asked for one
   - a status table, kept current: done, running, next, time left, what the user can test now
2. The loop prompt, in the next code block, for a session with no memory: read the plan; take the first unchecked box; do it; run its check; tick the box with a one-line note; repeat. Stop when every box is ticked, a check fails twice, a decision needs the user, or the time budget runs out. End with the report the profile describes.

Ask:

- Engine: `/loop` with one agent (cheaper; recommended when steps depend on each other), or a multi-agent workflow when the steps are independent (many more tokens).
- Time budget.
- Questions that come up: batch them for the end, or stop and wait.
- An end action, only when the user asks for one (for example shutting the machine down).

Likely skills, when the session has them: a code-review skill as the review step, test-driven development for steps with tests.

## Grill

- What is the time or usage budget?
- What should stop the loop: a failing check, a decision only the user can make?
- Questions that come up: batch them for the end, or stop and wait?
- What happens at the end: a report only, or an end action?
