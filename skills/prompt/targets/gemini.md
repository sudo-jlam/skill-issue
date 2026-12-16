# Target: Google Gemini

Notes: `google.md`. Source: https://ai.google.dev/gemini-api/docs/prompting-strategies.md.txt (the sections on current Gemini models).

Shape: precise and direct.

- One delimiter style, XML tags or Markdown headings, used consistently.
- Critical constraints, persona and output format in the system instruction or at the top.
- Long context: all the data first, the question at the very end, bridged with "Based on the information above...".
- Gemini answers tersely by default: ask explicitly for detail when it is wanted.

Extras, added when they fit: the thinking level; structured output with a JSON schema instead of prompt-only formatting.
