updated: 2026-12-25
# OpenAI: `gpt-6.3-astra` (hardest work), `gpt-6.2-sol` (everyday), `gpt-6.1-terra` (screens, writing), `gpt-6-luna` (small repeated tasks)
## All prompts
Sources: https://developers.openai.com/api/docs/guides/ + latest-model, latest-model/gpt-6.2-astra, prompt-guidance, prompt-engineering
- Give the result, how to verify it and which decisions the model may make alone; add steps only when the process matters.
- Leave out broad formatting, coding-style or design rules, and "be concise" (already the default); keep the conventions, design needs and output format the task relies on.
- Name the reader and purpose; keep internal notes and irrelevant background out of the text.
- Unattended work: have it state reversible assumptions and go on, change approach when blocked, and stop only for a real blocker, a user decision, a scope change, an irreversible step or a different result.
- On a partial blocker, have it finish the rest and say what is missing and why.
- Visual work: attach a reference or name the imagery and typeface, describe the motion, and have it render, compare and refine.
## ChatGPT
Sources: https://learn.chatgpt.com/docs/ + prompting, models, projects
- Write plain sentences: goal, context, output, boundaries, only the parts that help; no rigid template, no API settings.
- Say how the result will be used ("one page a director can scan").
- Keep to the one or two boundaries that matter: figures unchanged, supplied sources only, draft but do not send.
- Name where to look (file, Drive, Slack, `@plugin`); ask for web search and sources when facts are current.
- For important work, end with a final check: "every step has an owner and date; flag what you could not verify".
- Tell the user which setting to pick: Instant for quick answers, higher reasoning for many sources, steps or a finished file.
- Put lasting preferences in custom or project instructions.
## GPT API
Sources: https://developers.openai.com/api/docs/guides/ + prompt-engineering, reasoning, deployment-checklist, function-calling, structured-outputs, persistent-reasoning, latest-model
- Put reusable rules, then examples, in the first `developer` message of `input`, and changing data last; use `instructions` only for the current request.
- Separate sections with Markdown headings and wrap data and examples in XML tags.
- Set `reasoning.effort`: `medium` by default, `low` for speed, `high` for hard debugging or planning, `xhigh` or `max` only when evals gain. Astra and Sol reject `none`.
- Set default length with `text.verbosity`; put only task-specific length in the prompt.
- Say when to use each tool and when not; tool calls need the Responses API.
- With a JSON schema, say what to return when the input does not fit it.
- Say how often to send progress updates and what they report; make the final answer stand alone.
- Send recordings to Astra as audio or video, not transcripts.
- For a long task the model can check itself, use persistent reasoning (Astra only, no effort set) and list the cases to test.
## Codex
Sources: https://learn.chatgpt.com/ + guides/best-practices, guides/prompting-gpt-6-2-astra, docs/prompting, docs/developer-commands, docs/long-running-work, docs/build-skills, docs/agent-configuration/agents-md
- Write four parts: goal, context (`@file` paths, errors), constraints, done when.
- For a bug, give the repro steps, have it reproduce first, then name the checks to run and report.
- Start unclear work with `/plan`; run long work with `/goal`: outcome, constraints, proof. Over 4,000 characters (CLI limit), point it at a file.
- Call a skill as `$name`: the CLI shows the model skill names, not descriptions.
- Write "use subagents as needed" when parts are independent.
- Put lasting rules in AGENTS.md: only commands, conventions, limits and "done" that Codex cannot infer. Keep it short; the file closest to the working directory wins.
