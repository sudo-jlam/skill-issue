# API: system prompt, agent prompt, skill or instruction file

An instruction prompt carries:

- The role in one sentence, the audience, and the product it runs in.
- Goal and success criteria.
- Tools: each one, when to use it, and the autonomy rule: what runs alone and what asks first.
- Output: length, format and voice, described as writing choices. A spoken assistant answers in short sentences without markdown.
- 3 to 5 examples in `<example>` tags when tone or format matters.

For a skill, a CLAUDE.md or an AGENTS.md: write only what the reader cannot find by looking, keep it short, and use a skill-writing skill when the session has one.

Questions worth asking: model; who reads the output.

Suggest a test-drive on 2 or 3 sample inputs before shipping.

## Grill

- Who talks to it, and what do they expect back?
- Which tools can it use, and which actions need a confirmation?
- Voice or text, and how long are the answers?
- Which 2 or 3 sample inputs show the hard cases?
