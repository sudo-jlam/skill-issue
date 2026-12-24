# Refreshing the prompting notes

Runs in a background subagent. The brief names the vendor and the notes file to write.

1. Read the sources listed in the shipped notes file (its `Sources:` lines), and the prompting page of the vendor's current model when a newer one is out. Use the Claude docs MCP when it is connected (`search_docs`, then `get_doc`), else curl the `.md` URLs.
2. Write the notes file in one write, in the layout of the shipped file (`notes/<vendor>.md` beside this brief): first line `updated: <today's date>`, a title line, `## ` headings by when rules apply, each with one `Sources:` line. Keep only rules that change how a prompt is written for the vendor's current models: structure, examples, where long context goes, tool use, reasoning or effort settings, output length and format, model quirks, older habits to drop. One short imperative rule per bullet, merged when two say the same. The skill reads this file on every run: keep it under 7 kB for Anthropic and 4 kB for the others. No personal data.
3. When a source fails, keep the existing file as it is.

Done when the file is written, or left as it was after a failure. Report one line: the file, the number of rules, the sources read.
