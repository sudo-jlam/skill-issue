# Loop: multi-step work that runs unattended

Use a loop only when all five hold: a machine check decides done and the agent cannot edit it; the work is many small iterations; the blast radius is bounded (branch, worktree, sandbox); a cap exists (turns, budget, time); a human approves the result (PR, report). Otherwise write a task prompt. The form: a check decides the end, `/goal`; waiting on something, `/loop`; computer off, `/schedule`; a budget in money, `claude -p` with `--max-budget-usd`. Watching or repeating something is a `/loop` or `/schedule` prompt of a few lines: it needs neither the plan file nor the five conditions, only what to look at, what to report and when to stop.

The pipeline: plan, fresh context, loop, report. Deliver two things.

1. A plan file, in `~/.claude/plans/<name>.md` unless the profile names another folder. Show it whole in its own code block, right under a line that holds only "Plan file: `<path>`". Sending the prompt is the user's approval: the plugin then writes the file. It holds:
   - goal, scope and non-goals
   - decisions already made, so a fresh session keeps them
   - ordered checkbox steps, each small, finished on its own, with its check
   - stop conditions and the budgets: time, usage or money, and the most agents at once. A money budget is a hard cap the harness enforces, such as `--max-budget-usd` on the command written inside the prompt, since an agent that estimates its own spend overshoots it
   - the end action, if the user asked for one
   - a status table, kept current: done, running, next, time left, what the user can test now
2. The loop prompt, in the next code block, for a session with no memory. It opens with `/goal` and stays under 4,000 characters, the limit of a condition: every box of the plan is ticked with the output of its check shown in the conversation, or stop after N turns (the evaluator reads only the conversation, never the files). Then the way to work: read the plan; take the first unchecked box; do it; run its check; tick the box with a one-line note; repeat. Stop when every box is ticked, a check fails twice, a decision needs the user, or the time budget runs out. End with the report the profile describes.

## Grill

- What should stop the loop: a failing check, a decision only the user can make?
- Engine: `/goal` with one agent (cheaper; recommended when steps depend on each other), or a multi-agent workflow when the steps are independent (many more tokens).
- Time budget.
- Questions that come up: batch them for the end, or stop and wait.
- An end action, only when the user asks for one (for example shutting the machine down).

Likely skills, when the session has them: a code-review skill as the review step, test-driven development for steps with tests.
