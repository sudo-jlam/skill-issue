# Updates and the 7-day check

Each part ends with one line in the reply language, shown at the end of the reply.

## The plugin version changed

1. Find the version's section in `${CLAUDE_PLUGIN_ROOT}/CHANGELOG.md`: Grep `^## \[<version>\]` with line numbers, then Read from that line to the next `## [` heading. The line: "Updated to <version>: <its main change, in one short sentence>." No section for that version: "Updated to <version>." Show the line even when a write below is refused.
2. Data copies override the shipped files, so a stale one hides what the update brought. For `${CLAUDE_PLUGIN_DATA}/catalog.md` and each `${CLAUDE_PLUGIN_DATA}/notes/<vendor>.md`, compare its `updated:` line with the shipped file's (`${CLAUDE_SKILL_DIR}/catalog.md`, `${CLAUDE_SKILL_DIR}/notes/<vendor>.md`). Delete each copy that is older, or has no `updated:` line; the background refresh rebuilds it when it is due. Done when every remaining copy is as new as its shipped file.
3. Write the new version to `${CLAUDE_PLUGIN_DATA}/.version`.

## A session tool has run 7 days

For each tool in `${CLAUDE_PLUGIN_DATA}/session-tools.md` installed 7 or more days ago with no `tipped:` date: "<tool> has run 7 days: /skill-issue:skills shows what it changed." Then add `tipped: <today>` to its entry, so the line shows once.
