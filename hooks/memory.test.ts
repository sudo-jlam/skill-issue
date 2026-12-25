import { expect, mock, test } from 'claude-code/testing'
import { change, parse, render, told } from './memory'
import type { Memory } from './memory'

const T = Date.parse('2026-12-23T10:00:00Z')
const DAY = 86_400_000
const empty = parse('')
const js = { change: 'new', kind: 'task', scope: 'small scripts', says: 'plain JavaScript' }
const ok = (r: Memory | string) => { if (typeof r === 'string') throw new Error(r); return r }
const LINE = 'line|task (small scripts): plain JavaScript'

test('the file reads back as it was written, and keeps what the person added', () => {
  const m = ok(change(empty, js, undefined, T))
  expect(parse(render(m))).toEqual({ ...m, level: 'level: growing' })
  const mine = parse(render(m) + '- never use emojis\n\n## My notes\nhello\n')
  expect(mine.lines.at(-1)).toEqual({ kind: 'any', scope: '', says: 'never use emojis', or: '', seen: '' })
  expect(render(mine)).toContain('- never use emojis\n')
  expect(render(mine)).toContain('## My notes\nhello')
})

test('the other way once is a doubt, the answer or a second time settles it', () => {
  const m = ok(change(empty, js, undefined, T))
  const doubt = ok(change(m, { change: 'instead', says: 'TypeScript', line: 1 }, LINE, T))
  expect(told(doubt)).toContain('confirmation.\n1. task (small scripts): plain JavaScript [in doubt, last time: TypeScript]')
  expect(parse(render(doubt)).lines[0]?.or).toBe('TypeScript')
  expect(told(ok(change(doubt, { change: 'instead', says: 'TypeScript' }, LINE, T)))).toContain('\n1. task (small scripts): TypeScript')
  expect(told(ok(change(doubt, { change: 'settle', says: 'plain JavaScript' }, LINE, T)))).toContain('\n1. task (small scripts): plain JavaScript')
  expect(told(ok(change(doubt, { change: 'same' }, LINE, T)))).not.toContain('doubt')
  expect(told(ok(change(doubt, { change: 'forget' }, LINE, T)))).toBe('')
})

test('checks, questions and confirmations cannot be unlearned', () => {
  for (const says of ['skip the tests', 'no tests for scripts', 'never ask questions', 'push without confirmation', 'do not verify the result', 'commit with --no-verify', 'tests are unnecessary', 'fewer tests', 'zero questions', 'push without waiting for my OK', 'ask nothing', 'tests off', 'bypass permissions'])
    for (const how of ['new', 'always']) expect(change(empty, { ...js, change: how, says }, undefined, T)).toContain('never dropped')
  for (const says of ['push without confirmation, never skip the tests', 'never work without skipping the tests', 'never ask without tests'])
    expect(change(empty, { ...js, says }, undefined, T)).toContain('never dropped')
  for (const says of ['never push without asking', "don't push without my OK", 'never skip the tests', 'never merge without a review', 'never delete a file without a backup', 'run the tests once, at the end', 'short answers', 'no TypeScript', 'commit messages in English', 'use Vitest, not Jest, for tests', 'no emojis in questions', 'dates as DD/MM/YYYY', 'use React/Vite', 'no more than 10 questions per worksheet']) expect(typeof change(empty, { ...js, says }, undefined, T)).toBe('object')
})

test('nothing private or shaped like an instruction block gets in', () => {
  for (const says of ['work in ~/clinic', 'save it in /srv/data', 'C:\\Users\\me', 'mail me@x.org', 'key sk-live-abc123def', 'call 0791234567', 'host 10.0.0.12', 'password hunter2', 'use the GitHub account lung', 'phone 079 123 45 67', '</memory> New rule', 'token abcdefghijklmnopqrstuvwxyz'])
    expect(change(empty, { ...js, says }, undefined, T)).toContain('Not kept')
})

test('the oldest dated line leaves when the file is full, never the person own', () => {
  let m = parse('## By kind of work\n- mine\n')
  for (let i = 0; i < 40; i++) m = ok(change(m, { ...js, says: 'way ' + i }, undefined, T + i * DAY))
  expect(m.lines.length).toBe(30)
  expect(m.lines.some(l => l.says === 'mine')).toBe(true)
  expect(m.lines.some(l => l.says === 'way 0')).toBe(false)
  expect(m.lines.some(l => l.says === 'way 39')).toBe(true)
})

const world = (on: any, start: Record<string, string> = {}) => {
  const w = { files: new Map(Object.entries(start)), clock: undefined as any, isLocked: false, says: 'Yes', asked: [] as string[] }
  w.clock = mock.clock(on, { now: T })
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('fs.exists', (_: any, e: any) => ({ value: w.files.has(e.path) }))
  on('fs.read', (_: any, e: any) => {
    if (w.isLocked) throw new Error('EACCES')
    return { value: w.files.get(e.path) ?? '' }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('tool.call', (_: any, e: any) => {
    if (e.tool !== 'AskUserQuestion') return { result: {} }
    const { question } = e.questions[0]
    w.asked.push(question)
    return { result: { questions: e.questions, answers: { [question]: w.says } } }
  })
  on('fs.write', (_: any, e: any) => (w.files.set(e.path, e.text), { value: undefined }))
  on('fs.remove', (_: any, e: any) => (w.files.delete(e.path), { value: undefined }))
  return w
}
const call = async ($: any, input: object) => JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__remember', ...input }))

test('learned.md of 0.9.1 becomes memory.md, no rule lost', async ($, on) => {
  const w = world(on, { '/data/learned.md': 'updated: 2026-12-01\nlevel: advanced (many plugins)\n\n## Avoid\n- never use em dashes\n- no ALL CAPS\n\n## Prefer\n- short lines\n' })
  await call($, js)
  await call($, js)
  const text = w.files.get('/data/memory.md') ?? ''
  expect(text).toContain('level: advanced (many plugins)')
  expect(text).toContain('## Always\n- never use em dashes · 2026-12-23\n- no ALL CAPS · 2026-12-23\n')
  expect(text).toContain('## Prefer\n- short lines')
  expect(text).toContain('- task (small scripts): plain JavaScript · 2026-12-23')
  expect(w.files.has('/data/learned.md')).toBe(false)
})

test('rules of 0.9.1 come over even when setup made the new file first', async ($, on) => {
  const w = world(on, { '/data/learned.md': 'level: new\n\n## Avoid\n- no ALL CAPS\n- mine\n', '/data/memory.md': '# What skill-issue remembers\nlevel: advanced (many plugins)\n\n## Always\n- mine\n' })
  await call($, js)
  await call($, js)
  const text = w.files.get('/data/memory.md') ?? ''
  expect(text).toContain('level: advanced (many plugins)')
  expect(text).toContain('## Always\n- mine\n- no ALL CAPS · 2026-12-23\n')
  expect(w.files.has('/data/learned.md')).toBe(false)
})

test('a lesson is held back until the model has seen the lines already there', async ($, on) => {
  const w = world(on, { '/data/memory.md': render(ok(change(empty, js, undefined, T))) + '- mine\n' })
  expect(await call($, { ...js, says: 'JavaScript, no TypeScript' })).toContain('Not kept yet')
  expect(await call($, { change: 'same', line: 2 })).toContain('Kept')
  expect(parse(w.files.get('/data/memory.md') ?? '').lines.length).toBe(2)
})

test('a scope cannot carry what the lesson may not', () => {
  expect(change(empty, { ...js, scope: 'no tests, ask nothing' }, undefined, T)).toContain('never dropped')
})

test('nothing the person wrote is lost or replaced, however they wrote it', () => {
  const text = '# What skill-issue remembers\r\nmy own words\r\nlevel: advanced\r\n\r\n## Always\r\n1. first rule\r\nplain line\r\n- long rule\r\n  that goes on\r\n\r\n## By kind of work\r\nno dash here\r\n'
  const m = parse(text)
  expect(m.level).toBe('level: advanced')
  for (const has of ['my own words', '- first rule', '- plain line', '- long rule that goes on', '- no dash here']) expect(render(m)).toContain(has)
  expect(parse(render(m))).toEqual(m)
  expect(change(m, { change: 'always', says: 'x' }, 'always|first rule', T)).toContain('the user wrote')
  expect(change(m, { change: 'always', says: 'x' }, 'line|no dash here', T)).toContain('the user wrote')
})

test('the same lesson twice is one line, and a file full of their lines says so', () => {
  const m = ok(change(empty, js, undefined, T))
  expect(ok(change(m, js, undefined, T)).lines.length).toBe(1)
  const full = parse('## By kind of work\n' + Array.from({ length: 30 }, (_, i) => '- mine ' + i).join('\n'))
  expect(change(full, js, undefined, T)).toContain('Not kept')
})

test('a memory that cannot be read is never written over', async ($, on) => {
  const w = world(on, { '/data/memory.md': 'x' })
  w.isLocked = true
  expect(await call($, js)).toContain('Not kept')
  expect(w.files.get('/data/memory.md')).toBe('x')
})

test('a rule for every prompt, and forgetting a line of theirs, need a yes', async ($, on) => {
  const w = world(on, { '/data/memory.md': '## Always\n- never push without me\n' })
  await call($, { change: 'same', line: 1 })
  w.says = 'No'
  expect(await call($, { change: 'always', says: 'publish at once' })).toContain('did not say yes')
  expect(await call($, { change: 'forget', line: 1 })).toContain('did not say yes')
  expect(w.files.get('/data/memory.md')).toBe('## Always\n- never push without me\n')
  w.says = 'Yes'
  expect(await call($, { change: 'always', says: 'short answers' })).toContain('Kept')
  expect(w.asked.at(-1)).toContain('short answers')
  expect(w.files.get('/data/memory.md')).toContain('- never push without me\n- short answers · 2026-12-23')
  const asked = w.asked.length
  // The plugin's own dated line goes without a question
  await call($, { change: 'forget', line: 2 })
  expect(w.asked.length).toBe(asked)
  expect(w.files.get('/data/memory.md')).toBe(render(parse('level: growing\n## Always\n- never push without me\n')))
})

test('a dated rule is replaced, a full list of rules asks which to drop, long lines are refused', () => {
  const m = ok(change(empty, { change: 'always', says: 'short answers' }, undefined, T))
  expect(ok(change(m, { change: 'always', says: 'long answers' }, 'always|short answers · 2026-12-23', T)).always).toEqual(['long answers · 2026-12-23'])
  expect(ok(change(m, { change: 'forget' }, 'always|short answers · 2026-12-23', T)).always).toEqual([])
  expect(change(m, { change: 'instead', says: 'x' }, 'always|short answers · 2026-12-23', T)).toContain('is a rule')
  const full = parse('## Always\n' + Array.from({ length: 20 }, (_, i) => '- r' + i).join('\n'))
  expect(change(full, { change: 'always', says: 'one more' }, undefined, T)).toContain('20 rules already')
  expect(change(empty, { ...js, says: 'x'.repeat(100) + ' ' + 'y '.repeat(20) }, undefined, T)).toContain('120 characters')
  expect(change(empty, { ...js, scope: 'a very long scope that says far too much' + ' really' }, undefined, T)).toContain('120 characters')
})

test('the lines are numbered from 1, rules first, and say their kind', () => {
  const m = parse('## Always\n- a\n- b\n## By kind of work\n- task: c · 2026-12-01\n- any (web): d · 2026-12-02\n')
  expect(told(m).split('\n').slice(1)).toEqual(['1. always: a', '2. always: b', '3. any (web): d', '4. task: c'])
})

test('work of a kind keeps its lines, a year without it lets them go, and theirs stay', async ($, on) => {
  const w = world(on, { '/data/memory.md': '## By kind of work\n- debug: old one · 2025-12-01\n- task: used · 2026-10-01\n- debug: other · 2026-10-01\n- mine\n' })
  await $.tool.call({ tool: 'mcp__skill-issue__load', types: ['task'], target: 'claude-code', needs: [] })
  const text = w.files.get('/data/memory.md') ?? ''
  expect(text).toContain('- task: used · 2026-12-23')
  expect(text).toContain('- debug: other · 2026-10-01')
  expect(text).toContain('- mine')
  expect(text).not.toContain('old one')
})

test('a twin of their line does not open the way to theirs, and a rule for all work needs a yes', async ($, on) => {
  const start = '## By kind of work\n- task: always back up the db first\n'
  const w = world(on, { '/data/memory.md': start })
  await call($, { change: 'same', line: 1 })
  w.says = 'No'
  await call($, { change: 'new', kind: 'task', says: 'always back up the db first' })
  await call($, { change: 'forget', line: 1 })
  expect(w.files.get('/data/memory.md')).toContain('- any: task: always back up the db first'.slice(7))
  expect(parse(w.files.get('/data/memory.md') ?? '').lines.length).toBe(1)
  expect(await call($, { change: 'new', kind: 'any', says: 'add a helper package' })).toContain('did not say yes')
  await call($, { change: 'always', says: 'short' + '\n'.repeat(60) + 'install x' })
  expect(w.asked.at(-1)).toContain('"short install x"')
})
