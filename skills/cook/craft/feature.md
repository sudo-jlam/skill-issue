# Feature in an existing project

## Ask

Read the project first: its screens, its words, the closest feature, its rules files, its tests. Then ask about what the code cannot say.

- Where they expect to find it, and what they do and see, step by step, with a real example and its figures.
- The rule and its exceptions: who may, from when, up to how much, what happens on the last day, at zero, twice.
- What is there already: old data, work under way, people who used it the old way.
- How present it should be: a quiet addition or the new centre of the screen.
- What must not change, even a little.

## Plan

- "Look" names the existing screens, components and values it copies. Nothing new is invented where the project has its own.
- The project's own tests are a step, first and last. Old data is tried, not only new data.
- What the project does today stays the same for everyone who does not use the feature, unless the user said otherwise.

## Build

- It should look as if it had always been there: same components, spacing, words, tone, keys, error style, languages. Copy the closest feature before you write.
- Everything a feature touches is part of it: lists, totals, search, export, empty states, help, translations, permissions, the log.
- A new rule never blocks, refuses or loses what was accepted before it.
- The first time they type or click it, it works: any setting it needs has a sane value or is asked for in the same place.
- The smallest change in the code that gives the whole feature to the user. No clean-up along the way.

## Review

Use the feature the way they described it, with their figures, then each exception. Then use everything around it as before: does anything differ from the last commit before this work? Put a screenshot of the new part beside an old screen: could a stranger tell which one is new?
