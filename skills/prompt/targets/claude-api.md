# Target: Claude API

Shape: a system prompt and, when inputs vary, a user-message template with `{{VARIABLES}}`.

- Long inputs at the top in XML tags, instructions and the question after them.
- Model id, effort and thinking settings come from the notes and go in the API call, not in the prompt text.

Extras, added when they fit: prompt caching for a long, stable system prompt; the effort level.
