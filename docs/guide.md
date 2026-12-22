# Using Claude well

`/prompt` writes the request. This page covers the rest: when to start over, how to check the result, what to ignore. Checked on 2026-12-22 with Claude Opus 5.6 and Claude Code 2.1.354. "App" means claude.ai, the desktop app and the phone app.

## For everyone

1. **One subject, one conversation.** Every message sends the whole conversation again, so an old subject uses up your limit and distracts Claude. App: open a new chat. Claude Code: `/clear`; `/resume` brings the old one back. ([source](https://code.claude.com/docs/en/best-practices))
2. **Say how the result will be checked.** A test that passes, a total that must match, a page that looks like the picture. Without a check, Claude stops when the work looks done. `/prompt` writes one into each prompt. ([source](https://code.claude.com/docs/en/best-practices#give-claude-a-check-to-run))
3. **Vague idea? Let Claude interview you.** "Interview me until you could write the spec, then write it to SPEC.md." Correct the file, then start a new conversation with "Build what SPEC.md describes." ([source](https://code.claude.com/docs/en/best-practices))
4. **Stop it early, and start over after two failed corrections.** Press the stop button, or `Esc` in Claude Code, as soon as it goes the wrong way. A third correction adds to a conversation full of mistakes: open a new one with a single message that includes what you learned. ([source](https://code.claude.com/docs/en/best-practices#steer-the-session))
5. **Keep the default model and effort.** After a weak result, first ask what Claude was missing: a file, an example, a clearer goal. If it had everything and still skipped part of the work, raise the effort one level. ([source](https://claude.com/resources/articles/claude-model-and-effort-level-in-claude-code))
6. **Read the proof, not the summary.** "Show me the command you ran and its output, or a screenshot. Then tell me what you could not check." ([source](https://code.claude.com/docs/en/best-practices))
7. **For an honest opinion, keep yours out of the question.** "What are the strongest arguments for and against this plan?", not "This plan is good, isn't it?" ([source](https://academy.claude.com/tutorials/can-you-trust-what-ai-tells-you))
8. **Approve anything that sends, pays or deletes.** App: choose Manually approve for those tasks, and connect one folder, not your whole disk. ([source](https://support.claude.com/en/articles/13364135-use-claude-cowork-safely))

## If you teach, write or study

9. **Ask where each fact comes from.** "For each factual claim, quote the exact passage it comes from and give the link or page number. Label the others 'unsourced'." Then open the links that matter: a convincing quote can be wrong. ([source](https://academy.claude.com/tutorials/discernment-toolkit))
10. **Put the files you reuse in a Project.** Every chat in it can use the curriculum, your course notes and your usual instructions. ([source](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects))
11. **Send documents with pictures or charts as a PDF of 100 pages or fewer.** In a Word file or a longer PDF, Claude reads only the text. ([source](https://support.claude.com/en/articles/8241126-upload-files-to-claude))

## If you code

12. **Write your test command in `CLAUDE.md`, and how much testing you want.** Opus 5.6 checks more than 5.5 did, which is slow on a small change: "Run the tests for what you changed, once. Run the full suite once at the end." Keep the file under 200 lines, with only what the project does not show. ([source](https://claude.dev/blog/getting-the-most-out-of-opus-5-6/), [source](https://code.claude.com/docs/en/memory))
13. **Get one review from fresh eyes.** `/code-review` before you push. Fix what is really wrong, then stop: a reviewer asked to find problems always finds some. ([source](https://code.claude.com/docs/en/best-practices#review-against-your-spec))
14. **Block what you could not undo.** A line in `CLAUDE.md` is a guideline; a deny rule in `/permissions`, such as `Read(./.env)`, is not up to the model. A script can still open the file. ([source](https://code.claude.com/docs/en/permissions))
15. **Leaving it alone? Give it a finish line and a limit.** On a new branch: `/goal npm test exits 0 and git status is clean, or stop after 20 turns`. ([source](https://code.claude.com/docs/en/goal))
16. **Limit dropping fast?** `/usage` names the skills, agents and habits that use the most. After a new model comes out, `/doctor prompt-audit` finds instructions written for older ones. ([source](https://code.claude.com/docs/en/costs), [source](https://code.claude.com/docs/en/memory#audit-your-instruction-files))

## Advice you can now ignore

"Think harder", "be thorough", IMPORTANT in capitals, "keep going until done", watching how full the context is. Current models do not need them. ([source](https://code.claude.com/docs/en/best-practices#what-you-can-stop-doing))
