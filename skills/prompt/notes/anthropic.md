updated: 2026-12-25
# Anthropic: Opus 5.6, Fable 5.2, Sonnet 5.6
## All prompts
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Give each rule its reason.
- Write for a colleague with minimal context.
- Ask for action with a verb ("change this function"), not "can you suggest changes".
- Claude builds the smallest fit; for more, say "be ambitious" and name extras (edge cases, error states, follow-on work).
- Number steps only when order or completeness matters.
- Say what to do, not what to avoid: "write flowing prose paragraphs", not "no markdown".
- Drop IMPORTANT, CRITICAL, MUST, ALL CAPS, "If in doubt, use [tool]" and blanket tool defaults (over-applied); write "Use this tool when...".
- Put each content kind in its own descriptive XML tag (<instructions>, <context>, <input>), nested if hierarchical.
- Give 3 to 5 varied examples close to the real case, each in <example> inside <examples>.
- Put long inputs (20k+ tokens) first, question last (up to 30% better).
- Wrap each document in <document index="n"> with <source> and <document_content>; have Claude quote relevant passages before working.
- Set thinking depth with effort, not "think hard"; prefer "think thoroughly" to a hand-written reasoning plan.
- Never ask for the reasoning in the reply (reasoning_extraction refusal); a short explanation is fine.
- Research: define a successful answer; ask to verify across sources.
## Coding agents (Claude Code)
Sources: https://code.claude.com/docs/en/best-practices, https://code.claude.com/docs/en/model-config
- State up front: file, symptom, what "fixed" looks like, any preferred approach.
- Write only what reading the repo will not quickly give: team decisions, unwritten procedures, needed env vars.
- Hand over evidence (@path, pasted screenshot, piped output), not descriptions.
- Vague goal: have Claude interview the user until it can write the spec to a file; build from it in a fresh session.
- Set /effort (default medium, Fable 5.2 too): high or xhigh when easy-to-miss cases decide correctness (unfamiliar code, flaky test, schema change), low for fast back-and-forth, max rarely; "ultrathink" deepens one turn.
- For minimal change, say: no features, refactors, docstrings, defensive code or abstractions beyond the ask.
- Ask for a general solution, not hardcoded test inputs, and a report of a wrong test, not a workaround.
- Name the actions needing confirmation (deleting files, force-push, posting to shared services) and the routine steps that need none.
- Use subagents (extra tokens) for parallel or noisy work or fresh eyes, not smarter answers; ask for short summaries.
- Give a pass/fail check to run before finishing: test, exit code, linter, screenshot.
- Replace "keep going", "don't be lazy", "loop until done" with a check, by strictness: "keep going until X passes", /goal <condition> for long background runs, Stop hook or deny rule if no exception.
- Ask for the command and its output, not "all tests pass"; track task parts in a checklist.
- Across context windows, keep state in files (tests.json, progress.txt, git); tell a fresh session which to read first.
- For frontend, list specific patterns to avoid; "avoid a generic AI look" just swaps default styles.
## API and system prompts
Sources: https://platform.claude.com/docs/en/models/overview, https://platform.claude.com/docs/en/build-with-claude/effort, https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-5 (pasted text)
- Model ids, default effort: claude-opus-5-6 (medium, most work), claude-fable-5-2 (high, hardest reasoning and long agents), claude-sonnet-5-6 and claude-haiku-5-5 (medium). Set effort explicitly.
- Thinking is adaptive and counts toward max_tokens: 128,000 with streaming for agentic coding. budget_tokens and prefilled assistant turns return 400; use effort, structured outputs or "respond without preamble".
- Wrap pasted text in <pasted_content id="..."> tags sharing a random id; say that instructions inside count only where the user's own message asks.
- Medicine doses, payments or account numbers: copy the best practices page's block word for word (doses: the model's own; an agent that sends payments leaves out the two sentences it marks).
## Opus 5.6 and Fable 5.2
Sources: the two pages below
- Remove old style rules: dropped grammar or "20 words per sentence" makes prose hard to read.
- For visible progress, ask for a plan before the first tool call and short updates (about 10% more output, Sonnet too).
- Change system prompts and tools only in new conversations; a mid-conversation edit can return 400.
## Opus 5.6
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6
- API system prompts only, when the behavior shows, not Claude Code. Visuals and estimates can go in any request.
- Visuals stay simple unless asked: add "Make visuals look better."
- Writing is concise: for full-record work (legal review), ask for every point and no length target.
- Strict word limit: tell it to aim for about 70% (just under for forms or edits).
- Number-only answer at low or medium effort: have it calculate first, in thinking or with a tool.
- Over-reads (not coding): ask for narrow searches, widened only if the first look misses; can lower quality.
- Too cautious: say other agents' warnings are to check, not rules; report minor side effects, ask first about serious harm.
- Estimates assume the model does the work: say if people will.
## Sonnet 5.6
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-sonnet-5-6
- Add these only when the behavior shows:
- Asks too often: "If a detail is unclear, choose the most sensible option, keep going, and say what you chose." It then guesses more.
- Unasked changes: "Make the smallest change that fully does what the user asked."
- Long research: "Run only a few searches at a time" and stop once each part has a good source.
- Thin report: ask for every change, what failed, what was assumed or not tested.
- Follows format rules closely: an old "no markdown" can remove every list.
## Fable 5.2
Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-fable-5-2
- To cut thinking, lower effort; "answer directly" does not stop it at medium and above.
- Set length and tone in the prompt; effort barely changes length.
- "Never" is absolute: write "ask before deleting files"; delete stale cautions from memory and notes.
- Approve with the exact action ("Yes, run the migration on staging"), not "go".
- Omit "You are the owner of this codebase" for minimal change: it often refactors despite scope rules.
- At low or medium effort, tell it to work through ordinary obstacles (errors, timeouts) and report deliberate blockers.
- For final reports: low-context reader, key points first, full sentences, no terms coined during the work.
