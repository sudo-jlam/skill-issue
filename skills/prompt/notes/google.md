updated: 2026-12-16
# Google: Gemini 3 and 4
Sources: https://ai.google.dev/gemini-api/docs/prompting-strategies
## All prompts
- State the goal precisely and concisely, without filler or over-persuasion.
- Delimit prompt parts with XML-style tags (<context>, <task>) or Markdown headings, one format throughout.
- Define every ambiguous term or parameter.
- Ask explicitly for conversational or detailed replies (default: direct, efficient).
- Treat text, images, audio and video as equal inputs; name each modality explicitly.
- Put essential constraints, persona and output format in the system instruction or first in the user prompt.
- With long context (documents, code), put all context first, then "Based on the information above..." and the question or instructions last.
- Use the tested layout: system instruction with <role>, <instructions> (plan, execute, validate, format), <constraints> (verbosity, tone), <output_format>; user prompt with <context>, <task>, <final_instruction>.
- Supply needed information, such as a reference text with "Answer the question using the text below"; do not assume knowledge.
- Include few-shot examples (zero-shot is likely weaker); clear ones can replace some instructions.
- Use specific, varied examples; test how many (too many overfit).
- Format all examples identically: XML tags, whitespace, newlines, separators.
- Set answer length through example length.
- To fix a format, start the output ("Output:" plus a partial JSON object or first outline line) for the model to complete.
- Do not ask for plans or reasoning steps in the response; the models think internally.
- For heavy reasoning, add "Think very hard before answering" (costs extra thinking tokens).
## API and system instructions
- Use structured output for complex JSON schemas, not a schema in the prompt.
- Remove temperature, top_p and top_k from Gemini 4 and 3.6+ requests: ignored, with deprecation warnings (400 errors later).
- On earlier Gemini 3 models, keep these three at defaults; changing them can degrade reasoning.
- After a safety fallback response, iterate on the prompt (last section); do not raise temperature.
- Enable Grounding with Google Search when obscure or recent facts may be needed.
- Enable code execution for any arithmetic, counting or calculation.
## Gemini 3 Flash
- In the system instruction, tell it to use the provided current date for search queries and that the year is 2026.
- Add to the system instruction: "Your knowledge cutoff date is January 2025."
- For context-only answers, add a strict grounding clause: rely only on facts in the context, do not infer, say when the answer is absent.
## Agents
- State reasoning trade-offs: how thoroughly to decompose constraints and order of operations; obvious cause or less likely ones; exhaustive policy reading or speed.
- State execution trade-offs: keep the plan or pivot when observations contradict it; how hard to retry and self-correct (more success, more tokens, loop risk); low-risk reads vs high-risk writes.
- State interaction trade-offs: when to assume vs stop and ask; how much to narrate alongside tool calls; whether exact figures and every edge case matter.
- Have the agent plan before every action: dependencies and order of operations, risk, likely causes, plan updates, all information sources, completeness.
- Tell the agent exploratory calls missing optional parameters are low risk: call the tool rather than ask, unless a later step needs the information.
- Make persistence explicit: retry transient errors up to a stated limit, change strategy or arguments on other errors, never repeat a failed call.
- Have the agent quote the exact policy text behind any rule it cites.
## If a prompt underperforms
- Rephrase, recast as an analogous task (multiple choice keeps answers within options), or reorder examples, context and input.
- Split complex prompts: one per instruction, chained for sequential steps, or parallel tasks with aggregated results.
