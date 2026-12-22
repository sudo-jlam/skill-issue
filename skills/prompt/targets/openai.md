# Target: OpenAI (ChatGPT, GPT API)

Notes: `openai.md`. Sources:

- https://developers.openai.com/api/docs/guides/prompt-guidance.md (the guide for the current model)
- The model-specific guide it links, when the user names a model.

Shape: outcome first. Goal, success criteria, constraints, tools, output, stop rules, each short. ALWAYS and NEVER only for true invariants; contradictions hurt more than missing detail. Reasoning effort and verbosity are API parameters, not prompt text. ChatGPT: one message in plain sentences, no API settings and no rigid template.

Extras, added when they fit: the reasoning effort; `text.verbosity`; running the same evals before and after changing a working prompt.
