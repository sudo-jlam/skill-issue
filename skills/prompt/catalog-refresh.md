# Refreshing the skills catalog

Runs in a background subagent. The brief names the file to write.

1. Start from the shipped catalog (`catalog.md` beside this file): same needs, same type tags, same one-line-per-skill format (`<tags> | <need> | <skill line>`), the Excluded section last.
2. Read the skills.sh leaderboard (https://skills.sh/, tags stripped), https://skills.sh/trending and https://skills.sh/audits. For each need, keep the 1 to 3 best skills: high all-time installs, steady recent activity, no Critical or High risk from any of the three audits. Read the SKILL.md of any new entry on GitHub before adding it, and note whether it is "/command only" (`disable-model-invocation: true`), its license, and its install command (a Claude Code marketplace when the repo has `.claude-plugin/marketplace.json`, else `npx skills add <owner>/<repo> --skill <skill> -a claude-code -g`). A skill that fails an audit moves to Excluded with the reason.
3. Update install counts and audit verdicts of the entries you keep.
4. Write the file in one write, first line `updated: <today's date>`, under 150 lines. No personal data.
5. When a source fails, keep the existing file as it is.

Report one line: the file, the number of skills, what changed.
