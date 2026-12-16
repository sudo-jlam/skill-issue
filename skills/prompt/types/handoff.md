# Handoff: carry the current work into a fresh session or another AI

Used when the user wants to /clear and continue, or move the work to another tool. The prompt is built from this conversation, so it carries:

- The goal, and where the work stands: done, in progress, not started.
- Decisions already made and why, so the next session keeps them.
- Files touched and artifacts to read (specs, plans, branches, PRs), by path or URL rather than copied.
- The exact next step, and how to check it.
- Open questions for the user.
- Suggested skills for the next session, from this session's list.

Leave out secrets, tokens and personal data the next step does not need.

When a handoff skill is installed (catalog, "continuing work in a fresh session"), the prompt uses it for the handoff part, also when the request mixes handoff with other work (ship, save): the prompt does the other work first, then runs that skill's slash command as its last step, with the focus of the next session as its argument. When the skill saves to a temporary folder, the prompt also copies the document to a lasting place, since /tmp is cleared on reboot.

## Grill

- What will the next session focus on?
- Which decisions must not be reopened?
- Same machine and project, or another tool?
