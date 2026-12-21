import { expect, test } from 'claude-code/testing'
import { GAGS, SEARCH_URL, UNAVAILABLE, doing, facts, lineTwo, news, short, track } from './register'

// the band above the prompt box, as the engine asks for it
const BAND = {
  plugin: 'skill-issue',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
} as const

test('the update line takes the first sentence of the version first entry', async () => {
  const log = '## [0.6.0] - 2026-12-21\n\n### Added\n\n- Session tools. More text.\n- Other.\n\n## [0.5.1]\n\n- Old.\n'
  expect(await news(Promise.resolve(log), '0.6.0')).toBe('Updated to 0.6.0: Session tools.')
  expect(await news(Promise.resolve(log), '0.7.0')).toBe('Updated to 0.7.0.')
  expect(await news(Promise.reject(new Error('ENOENT')), '0.6.0')).toBe('Updated to 0.6.0.')
})

const text = (step: number, total: number, fill: number) => track(step, total, fill).parts.map(p => p.text).join('')

test('the track puts the steps as dots on a line, the link into the current step filling', () => {
  expect(text(2, 5, 1)).toBe('✓━━━●───○───○───○')
  expect(text(2, 5, 0)).toBe('✓───●───○───○───○')
  expect(text(5, 5, 1)).toBe('✓━━━✓━━━✓━━━✓━━━●')
})

test('a track with bad numbers is clamped to a valid one', () => {
  expect(text(0, 0, 1)).toBe('●')
  expect(track(20, 20, 1).n).toBe(9)
  expect(text(9, 4, 1)).toBe('✓━━━✓━━━✓━━━●')
})

test('the facts line holds only what the run did', () => {
  expect(facts({ questions: 2, skills: 3 })).toBe('3 skills on skills.sh · 2 questions')
  expect(facts({ questions: 1, skills: -1 })).toBe('catalog only · 1 question')
  expect(facts({ questions: 0 })).toBe('')
})

const INFO = '3 skills on skills.sh · 2 questions'
const GAG = 'speedrunning the questions'
const plain = (segs: { text: string }[]) => segs.map(s => s.text).join('')

test('a plugin prefix is dropped and a long name is cut with an ellipsis', () => {
  expect(short('mattpocock-skills:tdd')).toBe('tdd')
  expect(short('a-very-long-skill-name-here')).toBe('a-very-long-s…')
})

test('line 2 names the first skill used and counts the rest, and shows nothing for none', () => {
  expect(plain(lineTwo(INFO, [], GAG, 120))).toBe('  ' + INFO + ' · ' + GAG + '…')
  expect(plain(lineTwo(INFO, ['grilling'], GAG, 120))).toBe('  ' + INFO + ' · grilling · ' + GAG + '…')
  expect(plain(lineTwo(INFO, ['grilling', 'x:tdd', 'research'], GAG, 120))).toBe('  ' + INFO + ' · grilling +2 · ' + GAG + '…')
})

test('line 2 fits 60, 80 and 120 columns: the gag goes first, then the facts are cut', () => {
  for (const width of [60, 80, 120]) {
    for (const count of [0, 1, 3, 6]) {
      const used = ['grilling', 'tdd', 'plugin-authoring', 'better-ui', 'research', 'a-very-long-skill-name-here'].slice(0, count)
      expect(plain(lineTwo(INFO, used, GAG, width)).length).toBeLessThanOrEqual(width - 3)
    }
  }
  expect(plain(lineTwo(INFO, ['grilling'], GAG, 60))).toBe('  ' + INFO + ' · grilling')
})

test('a Skill call is named on the band, once, with the prefix dropped', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await boot($, on)

  await $.tool.call({ tool: 'Skill', skill: 'mattpocock-skills:grilling' })
  await $.tool.call({ tool: 'Skill', skill: 'mattpocock-skills:grilling' })
  await $.tool.call({ tool: 'Skill', skill: 'plugin-authoring' })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 3, total: 5, label: 'Draft' })

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text', text: /grilling/ }))?.text).toBe('grilling')
  expect((await ui.find({ type: 'Text', text: /\+1/ }))?.text).toBe(' +1')
  await ui.unmount()
})

test('a skill loaded by its full name and named bare by progress counts once', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await boot($, on)

  await $.tool.call({ tool: 'Skill', skill: 'mattpocock-skills:grilling' })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 3, total: 5, label: 'Draft', skill: 'grilling' })

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text', text: /grilling/ }))?.text).toBe('grilling')
  expect(await ui.find({ type: 'Text', text: /\+1/ })).toBeUndefined()
  await ui.unmount()
})

test('line 2 says what the step does, then the target, the files read and the rest', () => {
  expect(doing('Context')).toBe('reading your profile and notes')
  expect(doing('Draft')).toBe('writing the prompt')
  expect(doing('Something else')).toBe('')
  expect(facts({ questions: 1, skills: 3, files: 6, target: 'Claude Code · ship' })).toBe('Claude Code · ship · 6 files read · 3 skills on skills.sh · 1 question')
  expect(facts({ questions: 0, files: 1 })).toBe('1 file read')
})

test('there are many gags, all different', () => {
  expect(GAGS.length).toBeGreaterThanOrEqual(30)
  expect(new Set(GAGS).size).toBe(GAGS.length)
})

test('the band counts the files read and shows the target the progress call names', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await boot($, on)

  await $.tool.call({ tool: 'Read', file_path: '/a' })
  await $.tool.call({ tool: 'Read', file_path: '/b' })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 3, total: 5, label: 'Draft', target: 'Claude Code · ship' })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /writing the prompt · Claude Code · ship · 2 files read/ })).toBeDefined()
  await ui.unmount()
})

const Q = { question: 'Which?', header: 'Pick', multiSelect: false, options: [{ label: 'A', description: 'a' }, { label: 'B', description: 'b' }] }

test('the What now menu at Deliver is not counted as a question', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await boot($, on)

  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 2, total: 5, label: 'Questions' })
  await $.tool.call({ tool: 'AskUserQuestion', questions: [Q, Q] })
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 4, total: 5, label: 'Deliver' })
  await $.tool.call({ tool: 'AskUserQuestion', questions: [Q] })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /2 questions/ })).toBeDefined()
  await ui.unmount()
})

test('a fill call puts the prompt in the box', async ($, on) => {
  const filled: string[] = []
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true }
  })
  on('tool.register', (_, e) => ({ value: { tool: 'mcp__skill-issue__' + e.name } }))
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

test('a progress call draws the band without asking, the step and the skill named', async ($, on) => {
  await boot($, on)

  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 3, total: 5, label: 'Draft', skill: 'grilling' }))
  expect(out).toContain('shown')

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text', text: /Draft/ }))?.text).toContain('Draft')
  expect((await ui.find({ type: 'Text', text: /3\/5/ }))?.text).toContain('3/5')
  expect((await ui.find({ type: 'Text', text: /grilling/ }))?.text).toContain('grilling')
  await ui.unmount()
})

test('a progress call still answers in a non-interactive run', async ($, on) => {
  await boot($, on, false)
  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 5, label: 'Context' }))
  expect(out).toContain('shown')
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
  JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 5, label: 'Context', state: true }))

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
  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 5, label: 'Context' }))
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

test('the band goes away when the turn completes', async ($, on) => {
  on('turn.complete', () => ({ text: 'Done.' }))
  await boot($, on)

  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 2, label: 'Context' })
  await $.turn.complete({ answer: 'Done.', reason: 'answer', durationMs: 1, isAborted: false, turnId: 't1' })

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /Context/ })).toBeFalsy()
  await ui.unmount()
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
    return { value: { status: 200, ok: true, headers: {}, text: '{"skills":[{"id":"a/b/c"}]}' } }
  })
  await boot($, on)

  const first: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: ' Writing Release Notes ' })
  const second: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'writing release notes' })

  expect(urls).toEqual([SEARCH_URL + '?q=writing%20release%20notes'])
  expect(JSON.stringify(first)).toContain('skills')
  expect(JSON.stringify(second)).toContain('skills')

  // the band counts what the search found
  await $.tool.call({ tool: 'mcp__skill-issue__progress', step: 1, total: 5, label: 'Context' })
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text', text: /skills\.sh/ }))?.text).toContain('1 skill on skills.sh')
  await ui.unmount()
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
