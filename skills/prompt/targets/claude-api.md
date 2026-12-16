# Target: Claude API

Notes: `anthropic.md` (sources in targets/claude-code.md).

Shape: a system prompt and, when inputs vary, a user-message template with `{{VARIABLES}}`.

- Role in one sentence, the audience, and the product it runs in.
- Long inputs at the top in XML tags, instructions and the question after them.
- Tools: each one, when to use it, and what needs the user's confirmation.
- Output: length, format and voice, described as writing choices.
- 3 to 5 examples in `<example>` tags when tone or format matters.
- Model id, effort and thinking settings come from the notes and go in the API call, not in the prompt text.

Extras, added when they fit: a test-drive on 2 or 3 sample inputs before shipping; prompt caching for a long, stable system prompt; the effort level.
