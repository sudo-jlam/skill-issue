updated: 2026-12-16
# OpenAI: GPT-6.3 Astra (Responses API, Agents API, Codex)
## All prompts
Sources: https://developers.openai.com/api/docs/guides/latest-model/gpt-6.3-astra
- When migrating a prompt, remove broad formatting, coding-style and frontend-design instructions one at a time; keep the conventions, design requirements and output formats the app relies on.
- Drop default-summary habits the output does not need: for a one-line status, drop "always include a summary and next steps".
- Give the task, constraints and output format as an explicit contract; do not prescribe every intermediate step.
- Test each prompt or model change on the same evals built from representative inputs, with production reasoning settings.
- Tell the model to weigh pushback on its merits, defend reasoning that still holds, investigate when unsure, and name and correct the specific mistake when wrong.
- For writing meant for others, give the audience and purpose; tell the model to keep internal notes, deliberations and irrelevant background out.
## Agents and Codex
- For agentic or research-heavy work, define what counts as done and how the model verifies it.
- For unattended tasks, leave room to try different approaches; have the model check with the user before substituting a different result.
- On a partial blocker, have the model finish everything the blocker does not touch, then explain what it could not complete and why.
- On obstacles, have it change approach within the task scope and continue, unless the user's instructions, a policy or a real technical dependency requires stopping.
- Say how often to send progress updates and what to report (the plan up front, key findings or changes of direction while the user can still weigh in); routine updates can be skipped when nothing changes. Example: "During ongoing work, aim to send a brief commentary update roughly every 60 seconds."
- For code-driven animation, describe how things should move, say tools such as WebGL or Blender are examples, not requirements, and ask the model to check motion between rendered frames when it can.
## API: reasoning, inputs, tools
Sources: https://developers.openai.com/api/docs/guides/reasoning https://developers.openai.com/api/docs/guides/persistent-reasoning
- Set effort to low, medium, high, xhigh or max; GPT-6.3 Astra has no none or minimal.
- Use medium, the default, for most workloads: agentic coding, research, spreadsheets and slides, delegated long-horizon work.
- Use low for tool use, planning and search when speed and cost matter: drafting, execution-oriented coding, chat support.
- Use high for hard reasoning, complex debugging and deep planning; evaluate both medium and high for agentic tasks.
- Use xhigh only when evals show a clear benefit (deep research, long asynchronous runs, security and code review); if already on xhigh, evaluate max.
- Treat effort as a tuning knob, not the main way to recover quality.
- For a faster first visible token, ask for a short preamble before further reasoning.
- Reserve at least 25,000 output tokens for reasoning plus answer at first; at the limit the response ends incomplete, possibly with no visible text.
- Remove reasoning.mode "pro" from migrated requests; GPT-6.3 Astra does not support Pro mode.
- When the model can test its own progress (refining a design, resolving scheduling conflicts, checking a solution against each constraint), use persistent reasoning with a deadline and the clock tool instead of a fixed effort; the two cannot be combined.
- Give a persistent-reasoning task concrete cases to check: "Fix `year % 4 == 0` to detect leap years. Check 1900, 2000, and 2024."
- Send audio and video directly, not transcripts; Astra understands both natively, and transcripts lose tone and background sounds.
- Use the Responses API for function calling; Chat Completions does not support it with GPT-6 Astra or GPT-6.1 Sol.
