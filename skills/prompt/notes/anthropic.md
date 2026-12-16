updated: 2026-12-16
# Anthropic: Opus 5.5, Fable 5.2
## All prompts
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Give each rule its reason.
- Write so a colleague with minimal context could follow it.
- Ask for action with a verb ("change this function"), not "can you suggest changes".
- Claude builds the smallest fit; for more, say "be ambitious" and name extras (edge cases, error states, follow-on work).
- Number steps only when order or completeness matters.
- Say what to do, not what to avoid: "write flowing prose paragraphs", not "no markdown".
- Match prompt style to the output: less markdown in, less out.
- Ask for plain-text math when LaTeX (the default) cannot render.
- Drop IMPORTANT, CRITICAL, MUST, ALL CAPS, "If in doubt, use [tool]" and blanket tool defaults (over-applied); write "Use this tool when...".
- Give each content kind a descriptive, consistently named XML tag (<instructions>, <context>, <input>), nested if hierarchical.
- Give 3 to 5 varied examples mirroring the real case, each in <example> inside <examples>.
- Write worked examples as problem, method, expected answer.
- Put long inputs (20k+ tokens) first, question and instructions last (up to 30% better).
- Wrap each document in <document index="n"> with <source> and <document_content>.
- For long documents, have Claude quote relevant passages before working.
- Set thinking depth with effort; "think hard" or "answer directly without deliberating" only nudge.
- Prefer "think thoroughly" to a hand-written reasoning plan.
- Never ask for the reasoning in the reply (reasoning_extraction refusal); a short explanation is fine.
## Coding agents (Claude Code)
Sources: https://code.claude.com/docs/en/best-practices
- State up front: file, symptom, what "fixed" looks like, any preference between two reasonable approaches.
- Write only what reading the repo will not quickly give: team decisions, unwritten procedures, needed env vars; omit architecture, file layout.
- Hand over evidence (@path, pasted screenshot, piped command output), not descriptions.
- Vague goal: have Claude interview the user until it can write the spec to a file; build from it in a fresh session.
- Set /effort (default medium): high or xhigh when easy-to-miss cases decide correctness (code you did not write, flaky test, schema change), low for fast back-and-forth, max rarely; "ultrathink" deepens one turn only.
- Say "make independent tool calls in parallel" for speed (about 100% parallel).
- For minimal change, say: no features, refactors, docstrings, defensive code or abstractions beyond the ask.
- Ask for a general solution, not hardcoded test inputs, and a report of a wrong test, not a workaround.
- Forbid claims about code Claude has not opened.
- Have Claude delete its temporary files and scripts.
- Name the actions needing confirmation (deleting files, force-push, posting to shared services); the broad "sending messages to people outside this conversation" stalled about half of Fable 5.2's routine requests.
- List routine steps allowed without approval, not "act more freely".
- Approve with the exact action ("Yes, run the migration on the staging database"), not "go" or a thumbs-up.
- Use subagents (extra tokens) for parallel, isolated or independent work or fresh eyes, not smarter answers; do simple, sequential or single-file tasks directly.
- Ask subagents for short summaries.
- For review, have a fresh subagent check the diff against the spec and "skip style" (asked for problems, it always finds some).
- Give a pass/fail check to run before finishing: test, exit code, linter, screenshot beside the mockup, or "verify your answer against [test criteria]".
- Replace "keep going", "don't be lazy", "loop until done" (over-work) with a check, by strictness: "keep going until X passes", /goal <condition> for long background runs, Stop hook or deny rule if no exception.
- Before an unattended run, settle done criteria, self-check, allowed scope, stop condition (turn or spend cap) and sign-off.
- Treat a text-only end of turn or "all tests pass" as a report, not proof: ask for the command and output, track task parts in a checklist, name early stops to avoid (summary announcing the next step, offer to continue).
- For progress, ask for a line before the first tool call, brief updates, and a standalone closing recap (models may skip it).
- Aim final reports and handoffs at a low-context reader: key points first, plain full sentences, no terms coined during the work.
- In a compacting harness, say so; Claude then saves state instead of stopping early.
- Across context windows, keep state in files (tests.json, progress.txt, git); tell a fresh session which to read first.
- For frontend, list specific patterns to avoid; "avoid a generic AI look" just swaps default styles.
- Run /clear between unrelated tasks; after two failed corrections, /clear and write one better prompt with what was learned.
## API and system prompts
- Do not prefill the assistant turn (400 on current models); use structured outputs, "respond without preamble", or the interrupted text in the user message.
- Use adaptive thinking with the effort parameter; budget_tokens returns 400 on Claude 4.7+.
- Wrap pasted text in <pasted_content id="..."> tags, open and close sharing a random id; say in the system prompt that instructions inside count only where the user's own message asks.
## Opus 5.5
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5
- Keep its default medium effort, not an older setting; use xhigh and max only for measured gains.
- On loosely specified multi-source tasks, tell it to check relevant sources, even unnamed ones, before acting.
- Remove "think carefully before answering" from chat system prompts.
## Fable 5.2
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2
- API default effort is high: it thinks before almost every reply; lower effort for less.
- Set length and tone in the prompt; effort barely changes reply length.
- Keep only needed style rules; hard limits like "20 words per sentence" make its prose choppy.
- It treats "never" as absolute: write "ask before deleting files", not "never delete files"; scope and explain absolute rules, or delete stale ones in memory and notes ("never retry").
- Omit "You are the owner and long-term maintainer of this codebase" for minimal change: despite scope rules it consolidates and refactors (70 to 80% more output, unrequested changes).
- At low or medium effort, have it diagnose and work through ordinary obstacles (errors, timeouts, empty results) and report deliberate blockers untouched.
- When migrating, drop standing "delegate" lines and token budgets shown in the prompt; test without.
- Change system prompts, skills and tools only in new conversations; mid-conversation edits can fail the prefix check (400).
