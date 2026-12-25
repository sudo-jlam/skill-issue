# App: create an app, add a big feature, sort a pile of issues

Read with task.md. This work is a path of several sessions. The prompt covers the first step only; under it, the reply lists the steps after it, one line each: the command to type and when.

## Path, by the size of the work

| Size | Signs | Path |
|---|---|---|
| small | one person, a few screens, one session of work | interview, then build in the same session |
| big | accounts, payments, several kinds of users, weeks of work | interview, spec, tickets, then one session per ticket |
| foggy | nobody can say yet what the first version does | a map of the decisions, then the spec |
| issues | a list of bug reports or requests to sort | sort them: what is it, does it still happen, who is blocked; then one session per item |

## With the mattpocock-skills installed, or when the user says they have them

They are all "/command only": the prompt opens with the command of its step.

1. `/setup-matt-pocock-skills`: once per project, before tickets or a map. Someone working alone picks "Local markdown".
2. Interview: `/grill-me <the request>`.
3. small: `/implement` in the same session. It writes tests first, runs its own code review and commits on the current branch, so the prompt asks for none of these.
4. big: `/to-spec`, then `/to-tickets`, both in the interview's session, since they work from that conversation: no /clear before the tickets exist. Then `/implement <ticket>` in a new session for each ticket, or `/implement-spec` to have subagents build them all.
5. foggy: `/wayfinder <the request>` in place of the interview, then `/to-spec`.
6. `/retro` in the last session, before closing it.

## Without them

On this machine, `/cook <the request>` does this whole path in one go: questions, plan, build, review. The line of SKILL.md about it stands under the prompt.

The "New project" part of task.md: the prompt itself asks for the interview, SPEC.md and the stop. For a big app, SPEC.md also cuts the work into slices that each run and can be shown, and the first one is built first.
