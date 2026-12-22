# Privacy

- Your profile and what the plugin learns live in `~/.claude/plugins/data/`, outside the repo. They are deleted when you uninstall the plugin.
- Setup starts with an interview. It reads your past prompts or GitHub only if you pick them, and only the folders you choose. Like everything in Claude Code, what it reads goes to the model provider to be processed.
- `learned.md` keeps your level and the rules your corrections left: no prompt text, no paths.
- Each prompt is saved in `prompts/` in the same folder, so the buttons under it can open it in a new session. Delete them any time.
- Prompts meant for ChatGPT, Gemini or claude.ai leave out personal details the task doesn't need.
- The plugin ships prompting notes from each vendor's official guide. With Refresh prompting notes on, it re-reads those public guides in the background every 14 days.
- With Search skills.sh on, `/prompt` sends the need in a few English words (such as "writing release notes") to the skill-issue server at skill-issue-search.vercel.app, which asks skills.sh. Never your request text, paths, names or profile. Answers are cached for a day on your machine and on the server. Turn it off in the settings to use the shipped catalog only.
- Setup and `/skill-issue:skills` count signals in your local Claude Code transcripts with `skills/skills/signals.sh`: sessions, large tool results, compactions, reply length, "too long" complaints, edited lines. The script prints counts only, never message text, paths or names, and only those counts reach the model.
- When you install a session tool from setup, `session-tools.md` in the data folder keeps its name, install date, style and the counts from before, so the 7-day check can compare before and after.
- Auto-update is turned on only if you say yes in setup. It sets `autoUpdate` on the skill-issue entry of `extraKnownMarketplaces` in `~/.claude/settings.json`, the same switch as `/plugin`, then Marketplaces. Claude Code then checks the marketplace itself; skill-issue runs no update server.
- Nothing is installed without your OK.
