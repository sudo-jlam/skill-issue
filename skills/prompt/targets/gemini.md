# Target: Google Gemini

Notes: `google.md`. Sources: https://aistudio.google.com/docs/prompting-strategies and the pages the notes list.

Gemini app (a person asking for a result, the default when no code is involved): one message in plain sentences, no XML tags, since the person reads and edits it. Leave the model on Auto and say nothing about it, except for hard work: "pick the strongest model you see and set thinking to High" (a model picked by hand starts at Low). Files: 10 per message; more go in batches in the same chat, then one merged result.

Gemini API, precise and direct:

- One delimiter style, XML tags or Markdown headings, used consistently.
- Critical constraints, persona and output format in the system instruction or at the top.
- Long context: all the data first, the question at the very end, bridged with "Based on the information above...".
- Gemini answers tersely by default: ask explicitly for detail when it is wanted.
- Extras, added when they fit: the thinking level; structured output with a JSON schema instead of prompt-only formatting.

Terminal: Antigravity CLI (`agy`) for a personal account; Gemini CLI only for Code Assist Standard or Enterprise, or a paid API or Vertex key. A repo task: goal, files in scope as `@path`, limits, the check to run.
