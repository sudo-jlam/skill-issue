# Privacy

- Your profile and what the plugin learns live in `~/.claude/plugins/data/`, outside the repo. They are deleted when you uninstall the plugin.
- Setup starts with an interview. It reads your past prompts or GitHub only if you pick them, and only the folders you choose. Like everything in Claude Code, what it reads goes to the model provider to be processed.
- `memory.md` keeps your level and what you said about how you like to work: short phrases, no prompt text, path, account or key. Edit it or delete it any time.
- `/cook` runs git in the project's folder to compare tests, with the programs the project's own git settings could name turned off.
- `/cook` keeps its plans in `~/.claude/plans/`, and in the plugin's store what you approved, the result of each check, your unfinished projects and the last five plans you did not start, with your answers in them. The checks run on your computer, with the permissions of your session.
- For a project, `/prompt` and `/cook` read names in its folder: language, frameworks from a fixed list, commands, which rules files exist.
- Each prompt is saved in `prompts/` in the same folder, so the buttons under it can open it in a new session. Delete them any time.
- Prompts meant for ChatGPT, Gemini or claude.ai leave out personal details the task doesn't need.
- The plugin ships prompting notes from each vendor's official guide. With Refresh prompting notes on, it re-reads those public guides in the background every 14 days, and the skill catalog from skills.sh and GitHub every 30 days.
- With Search skills.sh on, `/prompt` sends the need in a few English words (such as "writing release notes") to the skill-issue server at skill-issue-search.vercel.app, which asks skills.sh. Never your request text, paths, names or profile. A search with more than 6 words, or something like a path, an address, a host name or a key, is not sent. Answers are cached for a day on your machine and on the server. Turn it off in the settings to use the shipped catalog only.
- Setup and `/skill-issue:skills` count signals in your local Claude Code transcripts with `skills/skills/signals.sh`: sessions, large tool results, compactions, reply length, "too long" complaints, edited lines. The script prints counts only, never message text, paths or names, and only those counts reach the model.
- When you install a session tool from setup, `session-tools.md` in the data folder keeps its name, install date and style.
- Auto-update is turned on only if you say yes in setup. It sets `autoUpdate` on the skill-issue entry of `extraKnownMarketplaces` in `~/.claude/settings.json`, the same switch as `/plugin`, then Marketplaces. Claude Code then checks the marketplace itself; skill-issue runs no update server.
- Nothing is installed without your OK, and the Install button runs only commands from the catalog shipped with the plugin or for authors on its reviewed list. Audits can pass a harmful skill: read one before you install it.
