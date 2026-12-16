import { expect, test } from 'claude-code/testing'
import { GAGS } from './register'

test('a progress call draws the bar without asking', async ($, on) => {
  const lines: (string | undefined)[] = []
  on('ui.status', (_, e) => {
    lines.push(e.text)
    return { value: undefined }
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__skill-issue__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 2, total: 4, label: 'Questions' })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 9, total: 4, label: 'Ready' })

  expect(lines.map(l => l?.replace(/ · [^·]+…$/, ''))).toEqual(['skill-issue ▰▰▱▱ 2/4 · Questions', 'skill-issue ▰▰▰▰ 4/4 · Ready'])
  // each line ends with a gag, a different one per step
  const gags = lines.map(l => l?.match(/ · ([^·]+)…$/)?.[1])
  expect(gags.every(g => GAGS.includes(g ?? ''))).toBe(true)
  expect(gags[0]).not.toBe(gags[1])
})

test('a fill call puts the prompt in the box', async ($, on) => {
  const filled: string[] = []
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true }
  })
  on('tool.register', (_, e) => ({ value: { tool: `mcp__skill-issue__${e.name}` } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'mcp__skill-issue__fill', text: 'Move the repo.\n\nReply in French.' })

  expect(filled).toEqual(['Move the repo.\n\nReply in French.'])
})
