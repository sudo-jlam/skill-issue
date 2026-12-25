## Quick run (-q)

The user wants the prompt now. These steps replace steps 1 to 3. Ask no question: what is open goes into the prompt. Only an empty request gets one: what the prompt is for.

First, two cases that need no new prompt:

- A question or a doubt about what this conversation just said: answer it in two or three plain sentences. Write a prompt only when work is left; otherwise say so in one line and stop.
- A small request for Claude Code on a project in this folder, already complete (its words leave one right result, as in a rename): say in one line that it is ready to send as it is, and deliver the user's own words, typos fixed.

Otherwise write the prompt from the request, the conversation, and the profile, memory, project and target parts.

1. Target: Claude Code for work on this machine, or the app the request names (claude-api, claude-chat, openai, codex, gemini).
2. Read only a file the request names, and only to name things right. Finding the cause or the answer is the job of the AI that receives the prompt.
3. Call `mcp__skill-issue__load`, with no needs, only when the request is to ship (merge, tag, release, push), to change a system or a server (ops), to run unattended (loop), or for another target than the target file you have. Hooks off: Read types/<type>.md or targets/<target>.md instead.

The prompt, for a reader with no memory of this conversation:

- Aim for 120 words or fewer. Go longer only for the user's own constraints and the limits below: those are never cut.
- The goal, what stays as it is, every constraint the user stated, and one check that proves it is done.
- A rule only the user knows (who it applies to, amounts, hours, exceptions, the exact command or words to type) is never guessed. Name the open ones you can see and add: "Before editing, read the code, then ask me in one go, 4 questions at most, about these and any other rule only I know." The check does not settle one either ("points are reversed on a refund" is a rule): it says "as I answered". Leave this out when nothing is open.
- A run nobody watches cannot ask: list the open points there as assumptions, and choose for each what deletes, sends and pays nothing.
- Limits: the GitHub account the profile maps to this project, with the token per command (`GH_TOKEN=$(gh auth token --user <account>)`, checked with `gh api user --jq .login`, no `gh auth switch`, the token never printed). The user's OK comes before a push, a release, a deletion, a restart, an install or a paid call that the request did not ask for.
- A fact nobody gave (a path, a version, a framework, a screen, a checkout, a payment service) is something to check, never written as known. You have not seen the project: say "where orders are totalled", not "at checkout".
- For a target other than Claude Code: no personal details the task does not need (home paths, account names, addresses, other people's names), and no Claude Code commands.
- Claude Code, when the words ask for it without naming it: "until it all passes" opens the prompt with `/goal <condition the command's output proves>, or stop after 20 turns`; "tell me when" opens it with `/loop <interval>` and what ends it; "every Monday", "computer off" with `/schedule`. A one-step change gets none.
- One skill at most, only when it is listed in this session and does the job: "Use the <skill> skill." Offer none to install and do not search.
- When the prompt language differs from the reply language, the last line is "Reply in <reply language>."

No personas, no ALL CAPS, no "think step by step", nothing for the user to fill in.

Then deliver as in step 4, with one line under the prompt whatever the "Under the prompt" setting, unless it is none: what the prompt will make the AI do, and what it will ask about.
