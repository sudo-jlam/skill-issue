# Interview

Read by setup only. The interview is adaptive: each round is built from the signals and the answers so far, so two users rarely see the same questions.

## Every round

- One AskUserQuestion call, 1 to 4 questions, each one line of 15 words at most, with 2 to 4 short options drawn from common answers, the recommended or most likely one first.
- A skip: the last option of the round's first question is "Skip: build my profile from what you have". Picking it ends the interview.
- Ask only what neither the signals nor earlier answers settle. A history with hundreds of prompts already says the user is not new; `uname` already says the OS.
- Use the user's words. Someone who does not code never sees "repo", "stack", "CLI", "terminal" or "hooks".

## Round 1, everyone

1. What they use AI for (multiSelect): code; writing or teaching; studying; system setup and games; everyday questions.
2. What goes wrong most with AI (multiSelect), the frictions: replies too long; it changes more than I asked; it loses track in long sessions or big files; it makes things up or does not check. For someone who does not code, word them as: too long; does not get what I mean; makes things up; too technical.
3. How long they have used AI assistants: just starting; a few months; daily for a long time. Leave it out when the past prompts already settle it.
4. Where else their prompts run (multiSelect): only here; claude.ai; ChatGPT; Gemini.

## Round 2, one branch per use picked in round 1

Ask a branch only when its use was picked: someone who teaches gets no question about projects, the OS, tests or git.

- Code: their main projects (options: the most used folder names from the past prompts), how they check work (tests; run it and look; CI; nothing yet), what must never happen without their OK (push or publish; delete; install; spend money).
- Writing or teaching: the audience and its level, the subject, the tone.
- Studying: their level and courses, how they like to learn (explanations; quizzes; exercises).
- System setup and games: what they set up most (drivers; servers; games and mods), how they undo a change.
- Everyday questions: how answers should look (short; step by step; with tables), what must never happen without their OK (post or send something; delete files; spend money).

## Rounds 3 and 4, only for gaps

How answers should look, when not yet answered; then only a contradiction between answers, or a template section their uses touch that has no fact and no stated guess.

## Level

From the answers, never from time alone: new (just starting, vague answers, asks what terms mean); growing (names projects and goals, uses a skill or two); advanced (daily for a long time, names checks and tools, many plugins installed, or uses hooks, loops or subagents).

## Stop

The interview ends at the first of: the user skipped; every profile section their uses touch has a fact or a stated guess; 4 rounds asked. The frictions picked go to Dislikes and feed the session-tools offer.
