# Refreshing the skills catalog

Runs in a background subagent. The brief names the file to write.

1. Start from the shipped catalog (`catalog.md` beside this file): same needs, same type tags, same one-line-per-skill format (`<tags> | <need> | <skill line>`), Claude Code built-ins first in their need, the Excluded section last.
2. Read https://skills.sh/trending, then the page of each repo in the catalog and of any candidate (`https://skills.sh/<owner>/<repo>`) and of each skill (`https://skills.sh/<owner>/<repo>/<skill>`), tags stripped. The leaderboard collapses most ranks, so use the repo pages. The skill page's "Security Audits" block gives Gen Agent Trust Hub, Socket and Snyk, each Pass, Warn or Fail.
3. For each need, keep the 1 to 3 best skills: high installs, steady recent activity. A new entry needs Pass on all three audits; an entry with a Fail moves to Excluded with the reason. Read the SKILL.md of any new entry on GitHub before adding it, and note whether it is "/command only" (`disable-model-invocation: true`), its license, and its install command in one step: `claude plugin install <plugin>@claude-plugins-official` when the official marketplace has it, `claude plugin install <plugin> --marketplace <owner>/<repo>` when the repo has `.claude-plugin/marketplace.json`, else `npx skills add <owner>/<repo> --skill <skill> -a claude-code -g -y`.
4. Update install counts and audit verdicts of the entries you keep. In the plugin repository, `node scripts/check-audits.mjs` lists the verdicts that changed.
5. `#session` lines (session tools, plugins without a skills.sh audit) follow the trust rule instead: the official marketplace, or a repo with a license, a commit in the last 90 days and 5,000 stars or more. For each, read `https://api.github.com/repos/<owner>/<repo>` (stars, license, last push) and the plugin manifest and hooks files in the repo, then update stars, license, last commit, what it runs and its requirements. A tool that no longer meets the rule moves to Excluded with the reason; a new one is added only when it meets the rule and fills a need no line covers. Keep the measured numbers and their date as they are, since only `scripts/session-tool-gain.sh` produces them; when the hooks changed since that date, add "measured on an older version".
6. Write the file in one write, first line `updated: <today's date>`, under 150 lines. No personal data.
7. When a source fails, keep the existing file as it is.

Report one line: the file, the number of skills, what changed.
