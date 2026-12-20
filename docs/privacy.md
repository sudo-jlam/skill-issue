# Privacy

- Your profile and what the plugin learns live in `~/.claude/plugins/data/`, outside the repo. They are deleted when you uninstall the plugin.
- Setup starts with an interview. It reads your past prompts or GitHub only if you pick them, and only the folders you choose. Like everything in Claude Code, what it reads goes to the model provider to be processed.
- `learned.md` keeps what you picked and what you corrected: no prompt text, no paths.
- Prompts meant for ChatGPT, Gemini or claude.ai leave out personal details the task doesn't need.
- The plugin ships prompting notes from each vendor's official guide. With Refresh prompting notes on, it re-reads those public guides in the background every 14 days.
- With Search skills.sh on, `/prompt` sends the need in a few English words (such as "writing release notes") to the skill-issue server at skill-issue-search.vercel.app, which asks skills.sh. Never your request text, paths, names or profile. Answers are cached for a day on your machine and on the server. Turn it off in the settings to use the shipped catalog only.
- Nothing is installed without your OK.
