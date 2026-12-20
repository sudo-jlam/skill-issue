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

// shared setup: the session registers both tools, like a real start
const boot = async ($: any, on: any, isInteractive = true) => {
  on('tool.register', (_: any, e: any) => ({ value: { tool: ['mcp__skill-issue', e.name].join('__') } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive })
}

test('a progress call with bad numbers is clamped to a valid bar', async ($, on) => {
  const lines: (string | undefined)[] = []
  on('ui.status', (_, e) => {
    lines.push(e.text)
    return { value: undefined }
  })
  await boot($, on)

  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 0, total: 0, label: 'Zero' })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 20, total: 20, label: 'Huge' })

  const bars = lines.map(l => l?.replace(/ · [^·]+…$/, ''))
  expect(bars).toEqual(['skill-issue ▰ 1/1 · Zero', 'skill-issue ▰▰▰▰▰▰▰▰▰ 9/9 · Huge'])
})

test('a progress call still draws in a non-interactive run', async ($, on) => {
  const lines: (string | undefined)[] = []
  on('ui.status', (_, e) => {
    lines.push(e.text)
    return { value: undefined }
  })
  await boot($, on, false)

  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 4, label: 'Context' })

  expect(lines).toHaveLength(1)
  expect(lines[0]).toContain('1/4 · Context')
})

test('a refused fill tells the model to copy the prompt', async ($, on) => {
  on('prompt.fill', () => ({ isFilled: false }))
  await boot($, on, false)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__fill', text: 'A prompt.' })

  expect(JSON.stringify(out)).toContain('not filled (refused): copy it instead')
})

test('a fill that throws falls back to copy instead of failing the run', async ($, on) => {
  on('prompt.fill', () => {
    throw new Error('box unavailable')
  })
  await boot($, on)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__fill', text: 'A prompt.' })

  expect(JSON.stringify(out)).toContain('not filled: copy it instead')
})

test('the status line is cleared when the turn completes', async ($, on) => {
  const lines: (string | undefined)[] = []
  on('ui.status', (_, e) => {
    lines.push(e.text)
    return { value: undefined }
  })
  on('turn.complete', () => ({ text: 'Done.' }))
  await boot($, on)

  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 2, label: 'Context' })
  await $.turn.complete({ answer: 'Done.', reason: 'answer', durationMs: 1, isAborted: false, turnId: 't1' })

  expect(lines.at(-1)).toBeUndefined()
})
