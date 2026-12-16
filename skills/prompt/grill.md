# Improve: a deeper round of questions

The user chose Improve: sharpen the prompt by asking what would most change it, the way a senior colleague would before starting the work.

1. List the open decisions the prompt depends on: the type file's "Grill" list, the assumptions you stated, and what the user's earlier answers opened up. Facts the receiving AI can find itself (files, versions, logs) stay out of the questions and become "find X" instructions in the prompt.
2. Ask the ones that can be answered now without guessing an earlier answer: one AskUserQuestion, up to 4 questions, each one line with 2 to 4 options, your recommended answer first and marked as recommended, ordered by how much the answer changes the prompt. Leave out what the user already answered.
3. Redraft the prompt with the answers and go back to step 4 of SKILL.md: show the prompt and the menu. Choosing Improve again asks the next round.

Done when no assumption is left that the user could settle in one answer. Then say so in one line, and the menu offers Copy and Done only.
