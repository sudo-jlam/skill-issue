import { expect, test } from 'claude-code/testing'
import { GAGS, SEARCH_URL, UNAVAILABLE, news } from './register'

test('the update line takes the first sentence of the version first entry', async () => {
  const log = '## [0.6.0] - 2026-12-21\n\n### Added\n\n- Session tools. More text.\n- Other.\n\n## [0.5.1]\n\n- Old.\n'
  expect(await news(Promise.resolve(log), '0.6.0')).toBe('Updated to 0.6.0: Session tools.')
  expect(await news(Promise.resolve(log), '0.7.0')).toBe('Updated to 0.7.0.')
  expect(await news(Promise.reject(new Error('ENOENT')), '0.6.0')).toBe('Updated to 0.6.0.')
})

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

  expect(lines.map(l => l?.replace(/ · [^·]+…$/, ''))).toEqual(['▰▰▱▱ Questions', '▰▰▰▰ Ready'])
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
  expect(bars).toEqual(['▰ Zero', '▰▰▰▰▰▰▰▰▰ Huge'])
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
  expect(lines[0]).toContain('▰▱▱▱ Context')
})

// step 1 reads the data folder: seed it, a missing file throws like the host
const seed = (on: any, files: Record<string, string>) => {
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  const name = (e: any) => e.path.split('/').at(-1)
  on('fs.exists', (_: any, e: any) => ({ value: e.path.startsWith('/data/') && name(e) in files }))
  on('fs.read', (_: any, e: any) => {
    if (name(e) === 'plugin.json') return { value: '{"version": "0.6.0"}' }
    if (e.path.startsWith('/data/') && name(e) in files) return { value: files[name(e)] }
    throw new Error('ENOENT')
  })
}
const step1 = async ($: any) =>
  JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 4, label: 'Context', state: true }))

test('step 1 reports an update, and no first run once set up', async ($, on) => {
  seed(on, { '.version': '0.5.1\n', 'profile.md': '# me' })
  await boot($, on, false)
  const out = await step1($)
  expect(out).toContain('Updated from 0.5.1')
  expect(out).toContain('Updated to 0.6.0.')
  expect(out).not.toContain('First run')
})

test('step 1 reports a first run with no version file', async ($, on) => {
  seed(on, {})
  await boot($, on, false)
  const out = await step1($)
  expect(out).toContain('First run')
  expect(out).toContain('No .version yet')
  expect(out).not.toContain('Updated')
})

test('step 1 says nothing more when the version matches and the tip was shown', async ($, on) => {
  seed(on, { '.version': '0.6.0', '.setup-tip': '' })
  await boot($, on, false)
  const out = await step1($)
  expect(out).toContain('shown')
  expect(out).not.toMatch(/Updated|First run|No .version/)
})

test('step 1 without state: true, as other skills call it, gets no note', async ($, on) => {
  seed(on, {})
  await boot($, on, false)
  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 4, label: 'Context' }))
  expect(out).not.toMatch(/Updated|First run|No .version/)
})

test('a refused read leaves the state unknown: no first-run note', async ($, on) => {
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('fs.read', (_: any, e: any) => {
    if (e.path.endsWith('plugin.json')) return { value: '{"version": "0.6.0"}' }
    throw new Error('EACCES: permission denied')
  })
  on('fs.exists', () => {
    throw new Error('EACCES: permission denied')
  })
  await boot($, on, false)
  expect(await step1($)).not.toMatch(/Updated|First run|No .version/)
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

// an in-memory $.store, since the test engine has none
const memoryStore = (on: any) => {
  const kept = new Map<string, unknown>()
  on('store.get', (_: any, e: any) => ({ value: kept.get(e.key) }))
  on('store.set', (_: any, e: any) => {
    kept.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_: any, e: any) => {
    kept.delete(e.key)
    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...kept.keys()] }))
}

test('a search asks the backend once, then answers from the cache', async ($, on) => {
  const urls: string[] = []
  memoryStore(on)
  on('http.fetch', (_, e) => {
    urls.push(e.url)
    return { value: { status: 200, ok: true, headers: {}, text: '{"skills":[]}' } }
  })
  await boot($, on)

  const first: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: ' Writing Release Notes ' })
  const second: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'writing release notes' })

  expect(urls).toEqual([SEARCH_URL + '?q=writing%20release%20notes'])
  expect(JSON.stringify(first)).toContain('skills')
  expect(JSON.stringify(second)).toContain('skills')
})

test('a search the backend refuses falls back to the catalog', async ($, on) => {
  on('http.fetch', () => ({ value: { status: 502, ok: false, headers: {}, text: '' } }))
  await boot($, on)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'debugging' })

  expect(JSON.stringify(out)).toContain(UNAVAILABLE)
})

test('a search that cannot reach the network falls back to the catalog', async ($, on) => {
  on('http.fetch', () => {
    throw new Error('offline')
  })
  await boot($, on)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'debugging' })

  expect(JSON.stringify(out)).toContain(UNAVAILABLE)
})
