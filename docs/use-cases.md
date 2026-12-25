# Who /prompt helps, and how

How people ask AI for help, where those requests fail, and what `/skill-issue:prompt` adds for each kind of user. Sources are linked; figures are left out on purpose, the linked studies hold them.

## How people ask

- Requests are short and conversational, often a dozen words, and people refine over several turns instead of stating the whole task up front ([OpenAI and NBER, How people use ChatGPT](https://openai.com/index/how-people-are-using-chatgpt/); [Laban et al., LLMs get lost in multi-turn conversation](https://arxiv.org/abs/2505.06120)).
- A large share of writing requests change a text the user already has, rather than ask for a new one ([OpenAI and NBER paper](https://cdn.openai.com/pdf/a253471f-8260-40c6-a2cc-aa93fe9f142e/economic-research-chatgpt-usage-paper.pdf)).
- People who are new to AI prompt by trial and error and expect the model to understand like a person ([Zamfirescu-Pereira et al., CHI 2023](https://dl.acm.org/doi/10.1145/3544548.3581388)).

## Where requests fail

1. Missing context: the goal, earlier attempts, facts about the project ([Missing context in developer conversations](https://arxiv.org/abs/2501.11709); [causes of code-generation errors](https://arxiv.org/abs/2508.04125)).
2. Requirements left unstated, which the model then guesses ([What prompts don't say](https://arxiv.org/abs/2505.13360)).
3. The task spread across turns: the model commits to early guesses and does not recover ([Laban et al.](https://arxiv.org/abs/2505.06120)).
4. No way to check the work, so "done" is claimed without proof ([Claude Code best practices](https://code.claude.com/docs/en/best-practices)).
5. Shouted or contradictory rules, which make models over-apply them ([Claude prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices); [GPT-5 prompting guide](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide)).

Folklore that does not help: tips and threats ([2508.00614](https://arxiv.org/abs/2508.00614)), "think step by step" on reasoning models ([Wharton report](https://gail.wharton.upenn.edu/research-and-insights/tech-report-chain-of-thought/)), expert personas for accuracy ([2512.05858](https://arxiv.org/abs/2512.05858)). `/prompt` leaves them out.

## What /prompt adds, by user

| Who | Typical request | What the prompt adds | Type | Skill or native feature |
|---|---|---|---|---|
| Small business owner | "make a website for my restaurant" | the business facts, the smallest site that works, a check on a phone-sized screen | task | frontend-design; `/run` to see it |
| Non-developer building an app | "build me an app like X" | one first slice, the assumptions listed, a plan to approve | task | plan mode |
| Student with course notes | "quiz me on my notes" | the notes attached, one question at a time, the answer held back | learn | teach, learning-output-style |
| Teacher | "a quiz on photosynthesis" | grade level, number of questions, answer key checked | writing | none needed |
| Frontend or UI developer | "make it look nicer" | taste words turned into concrete specs, scope, before and after screenshots | design | frontend-design, apple-design, better-ui |
| Designer | "it looks too AI-made, make it premium" | named generic patterns to remove, directions to pick from | design | ui-ux-pro-max, apple-design |
| Anyone with janky motion | "it stutters when I scroll" | find the property that forces layout, measure frames before and after | debug, design | animation-performance |
| Game modder | "the game freezes since I added a mod" | versions, logs, one change at a time, a backup first | debug, ops | systematic-debugging |
| Linux user | "black screen after the driver update" | evidence from the TTY first, an undo path, OK before risky commands | ops | systematic-debugging |
| Developer shipping | "release 1.2 and push, as usual" | the project's own release pattern, account check, tag and release verified | ship | `/code-review`, `/ship` |
| Developer with a long job | "migrate the tests overnight, max $10" | a machine check, a branch, a hard budget cap, a PR to review | loop | `/goal`, `claude -p` |
| Anyone waiting on a build or a deploy | "tell me when it is deployed" | what to check, what to report, when to stop | loop | `/loop` |
| Writer or office worker | "rewrite this, less stiff" | the source text in full, the reader, what stays, no new facts | writing | stop-slop |
| Non-native English speaker | short request in broken English | a clear prompt in plain English, the reply in their language | any | none needed |
| ChatGPT or Gemini user | "a prompt for ChatGPT that..." | written for that app, no Claude Code commands, no personal paths | any | none needed |

## Which skill, when: the mattpocock-skills path

[mattpocock-skills](https://github.com/mattpocock/skills) covers a project from the first idea to the last review. `/prompt` gives the first command and names the next ones.

| You want to | Type | Then |
|---|---|---|
| Create a small app | `/grill-me` and your idea | `/implement` in the same session |
| Create a big app | `/setup-matt-pocock-skills` once, then `/grill-me` | `/to-spec`, `/to-tickets` in that same session, then `/implement <ticket>` in a new session for each ticket |
| Start when the idea is still foggy | `/wayfinder` | `/to-spec` |
| Add a feature to an existing project | `/grill-with-docs` | `/implement` |
| Sort incoming issues | `/triage` | `/implement <issue>` |
| Carry the work to a new session | `/handoff` | paste it there |
| Learn from the session | `/retro`, before closing it | |

`/implement` writes tests first, runs its own review and commits on the current branch. `/grill-with-docs` calls `domain-modeling`, which failed the Snyk audit on 2026-12-22; `/grill-me` passes all three and does the same interview without writing docs. For a whole new game, site or app, `/cook` does the interview, the plan and the build in one go. `/triage` failed the Snyk audit too, on 2026-12-23, so `/prompt` no longer offers to install it.

## Sources for the personas

[Anthropic Economic Index](https://www.anthropic.com/research/anthropic-economic-index-january-2026-report), [Anthropic Education Report](https://www.anthropic.com/research/anthropic-education-report-how-university-students-use-claude), [Stack Overflow 2025 survey](https://stackoverflow.co/company/press/archive/stack-overflow-2025-developer-survey/), [Figma 2025 AI report](https://www.figma.com/blog/figma-2025-ai-report-perspectives/), [Nielsen Norman Group, the articulation barrier](https://www.nngroup.com/articles/ai-articulation-barrier/), [Liang et al., detectors and non-native writers](https://arxiv.org/abs/2304.02819).
