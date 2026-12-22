updated: 2026-12-22
# Google: Gemini 4 (Helium, Neon, Carbon)
Use the section for where the prompt runs.
## All prompts
Sources: https://aistudio.google.com/docs/prompting-strategies https://docs.cloud.google.com/gemini/platform/models/prompts/prompt-design-strategies
- State the goal directly and briefly, without flattery or pressure (they can hurt).
- Use one delimiter style, XML tags (<context>, <task>) or Markdown headings.
- Put role, constraints and output format in the system instruction, or first.
- With long material, put all of it first, then "Based on the information above..." and the question last.
- Ask for detail or a chatty tone when wanted; the default is short and direct.
- Replace vague words with measures: "3 sentences or less", not "brief".
- For a complex task, format or tone, add a few varied examples in one identical layout, next to clear instructions.
- Refer to each attached image, audio, video or file explicitly.
- Say what to do when information is missing.
- For answers from a given text: use only its facts, infer nothing, say when the answer is absent.
- Give one task per prompt; chain the rest.
- Do not script reasoning steps or ask to see them; set the thinking level.
- If it fails, rephrase, turn it into multiple choice, or reorder its parts.
## Gemini app
Sources: https://support.google.com/gemini/answer/18648722 https://support.google.com/gemini/answer/16275805 https://support.google.com/gemini/answer/17102773 https://support.google.com/gemini/answer/18560919 https://workspace.google.com/resources/ai/writing-effective-prompts/
- Write one message in plain full sentences; refine in follow-ups, with a new chat per topic.
- Name the model and thinking level: a manual pick starts at Low, so say High for hard work. Free and Plus stop at Helium; Neon needs AI Pro, Carbon AI Ultra.
- Fit prompt, files and chat in the plan's window: free 32k tokens, Plus 128k, Pro and Ultra 1M.
- For a repeated prompt, write a skill: verb-first name, "Use when..." description, short steps, output template, common mistakes. Work, school and under-18 accounts still use Gems.
## Gemini API
Sources: https://aistudio.google.com/docs/choosing-a-model https://aistudio.google.com/docs/whats-new-gemini-helium https://docs.cloud.google.com/gemini/platform/models/guides/gemini-helium
- Default to `gemini-helium`; `gemini-4-neon` for complex code or analysis, `gemini-4-carbon` for the hardest long runs, `gemini-3.5-flash-lite` for simple bulk work.
- Set the lowest `thinking_level` that passes; keep `xhigh` (Neon, Helium) for what `high` fails.
- Leave out temperature, top_p and top_k (ignored or 400).
- Never prefill the model turn (400). For JSON, pass a schema; for tools, declare functions.
- Turn on Google Search for obscure or post-March 2026 facts, with today's date in the system instruction; code execution for arithmetic.
- Put fixed instructions, tools and documents first, for the cache discount.
- For agents, state when to assume or ask, which writes need approval, the retry limit, and how much to narrate.
## Antigravity and Gemini CLI
Sources: https://antigravity.google/docs/learn/prompting/ https://antigravity.google/docs/cli/best-practices/ https://antigravity.google/docs/plan/ https://antigravity.google/docs/commands/goal/ https://github.com/google-gemini/gemini-cli https://aistudio.google.com/learn/gemini-4-carbon-developer-guide
- Target Antigravity CLI (`agy`) for personal accounts; Gemini CLI is for Code Assist Standard/Enterprise, not tuned for Gemini 4.
- Give the goal, files in scope, limits (what to leave untouched), and a final check to run.
- Point to files with @path instead of pasting them.
- Put lasting conventions in AGENTS.md or GEMINI.md, not the prompt.
- In Antigravity, open with `/plan` for open choices, or `/goal` for long runs, naming the scope and the evidence of done.
- Before a long run, have it ask questions and confirm its tools; then let it finish, pausing before irreversible steps.
