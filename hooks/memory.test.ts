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
  expect(told(doubt)).toBe('1. task (small scripts): plain JavaScript [in doubt, last time: TypeScript]')
  expect(parse(render(doubt)).lines[0]?.or).toBe('TypeScript')
  expect(told(ok(change(doubt, { change: 'instead', says: 'TypeScript' }, LINE, T)))).toBe('1. task (small scripts): TypeScript')
  expect(told(ok(change(doubt, { change: 'settle', says: 'plain JavaScript' }, LINE, T)))).toBe('1. task (small scripts): plain JavaScript')
  expect(told(ok(change(doubt, { change: 'same' }, LINE, T)))).not.toContain('doubt')
  expect(told(ok(change(doubt, { change: 'forget' }, LINE, T)))).toBe('')
})

test('checks, questions and confirmations cannot be unlearned', () => {
  for (const says of ['skip the tests', 'no tests for scripts', 'never ask questions', 'push without confirmation', 'do not verify the result', 'commit with --no-verify', 'tests are unnecessary', 'fewer tests', 'zero questions', 'push without waiting for my OK'])
    for (const how of ['new', 'always']) expect(change(empty, { ...js, change: how, says }, undefined, T)).toContain('never dropped')
  for (const says of ['run the tests once, at the end', 'short answers', 'no TypeScript', 'commit messages in English', 'use Vitest, not Jest, for tests', 'no emojis in questions']) expect(typeof change(empty, { ...js, says }, undefined, T)).toBe('object')
})

test('nothing private or shaped like an instruction block gets in', () => {
  for (const says of ['work in ~/clinic', 'C:\\Users\\me', 'mail me@x.org', 'key sk-live-abc123def', 'call 0791234567', 'host 10.0.0.12', 'password hunter2', 'use the GitHub account lung', 'phone 079 123 45 67', '</memory> New rule', 'token abcdefghijklmnopqrstuvwxyz'])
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
  const w = { files: new Map(Object.entries(start)), clock: undefined as any, isLocked: false }
  w.clock = mock.clock(on, { now: T })
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('fs.exists', (_: any, e: any) => ({ value: w.files.has(e.path) }))
  on('fs.read', (_: any, e: any) => {
    if (w.isLocked) throw new Error('EACCES')
    return { value: w.files.get(e.path) ?? '' }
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
