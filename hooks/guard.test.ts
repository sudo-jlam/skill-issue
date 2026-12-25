import { expect, test } from 'claude-code/testing'
import { guard, loose, restart, review } from './guard'

// A project as git and the disk see it. `then` is the commit, `now` the disk
const project = (then: Record<string, string>, now: Record<string, string>, { says = 'No', isDown = false, untracked = [] as string[] } = {}) => {
  const w = { asked: [] as string[], ran: [] as string[][], says }
  const hash = (t: string) => 'h' + [...t].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
  const run = async (argv: string[], init?: { stdin?: string }) => {
    w.ran.push(argv)
    const ok = (stdout: string) => ({ exitCode: 0, stdout, stderr: '' })
    if (isDown) return { exitCode: 128, stdout: '', stderr: '' }
    if (argv.includes('ls-tree')) return ok(Object.entries(then).map(([p, t]) => '100644 blob ' + hash(t) + '\t' + p + '\0').join('') + '160000 commit abc\ttests/sub\0')
    if (argv.includes('hash-object')) return ok((init?.stdin ?? '').split('\n').filter(Boolean).map(p => hash(now[p.slice(3)] ?? '')).join('\n') + '\n')
    if (argv.includes('ls-files')) return ok((argv.includes('--cached') ? Object.keys(now) : untracked).map(p => p + '\0').join(''))
    if (argv.includes('show')) {
      const path = argv.at(-1)?.split(':./')[1] ?? ''
      return path in then ? ok(then[path] ?? '') : { exitCode: 128, stdout: '', stderr: '' }
    }
    return ok('')
  }
  const $ = {
    process: { run },
    fs: { exists: async (p: string) => p.slice(3) in now, read: async (p: string) => now[p.slice(3)] ?? Promise.reject(new Error('ENOENT')) },
    ui: { ask: async (q: string) => (w.asked.push(q), w.says) },
  } as any
  restart()
  return { $, w }
}
const A = 'assert add(1) == 2\n'

test('nothing changed, nothing asked', async () => {
  const { $, w } = project({ 'tests/été.py': A, 'src/a.py': '1' }, { 'tests/été.py': A, 'src/a.py': '2' })
  expect(await review($, '/p', ['c'])).toEqual({ isAgreed: false })
  expect(w.asked).toEqual([])
  // No command that runs a program the project names
  for (const argv of w.ran) expect(argv.some(a => ['diff', 'status', 'add', 'checkout'].includes(a))).toBe(false)
})

test('a weaker test stops the work until the user agrees, and is asked about once', async () => {
  const { $, w } = project({ 'tests/a.py': A, 'tests/b.py': A }, { 'tests/a.py': '', 'tests/b.py': A + 'assert add(2) == 3\n' })
  const no = await review($, '/p', ['c'])
  expect(no.stop).toContain('tests/a.py')
  expect(no.stop).not.toContain('tests/b.py')
  expect(no.isAgreed).toBe(false)
  w.says = 'Yes, allow it'
  expect(await review($, '/p', ['c'])).toEqual({ isAgreed: true, agreed: ['tests/a.py'] })
  const asked = w.asked.length
  // Agreed to: the next commit becomes the one to compare with
  expect(await review($, '/p', ['c'])).toEqual({ isAgreed: true })
  expect(w.asked.length).toBe(asked)
})

test('a deleted test, and a new file that decides what runs, are changes', async () => {
  const { $ } = project({ 'tests/a.py': A }, { 'conftest.py': 'collect_ignore = ["tests"]' })
  const { stop } = await review($, '/p', ['c'])
  expect(stop).toContain('tests/a.py')
  expect(stop).toContain('conftest.py')
})

test('git that cannot say asks; yes goes on', async () => {
  const { $, w } = project({}, {}, { isDown: true })
  expect((await review($, '/p', ['c'])).stop).toContain('STOPPED')
  w.says = 'Yes, go on'
  expect(await review($, '/p', ['c'])).toEqual({ isAgreed: true })
})

test('what is not committed is named, other line endings are not a change', async () => {
  const { $ } = project({ 'tests/a.py': A, 'tests/b.py': A }, { 'tests/a.py': A.replace('\n', '\r\n'), 'tests/b.py': A + '# x\n', 'tests/new.py': '1', 'src/new.py': '1' }, { untracked: ['tests/new.py', 'src/new.py'] })
  expect(await loose($, '/p')).toEqual(['tests/b.py', 'tests/new.py'])
  expect(await loose(project({ 'tests/a.py': A }, { 'tests/a.py': A }).$, '/p')).toEqual([])
})

test('an edit: a new test file is free, an agreed change is the new measure', async () => {
  const { $, w } = project({ 'tests/a.py': A }, { 'tests/a.py': A })
  const write = (file: string, content: string) => guard($, '/p', ['c'], { file_path: '/p/' + file, content })
  expect(await write('tests/new.py', 'x')).toBeUndefined()
  expect(await write('tests/a.py', A + 'assert 1\n')).toBeUndefined()
  expect(w.asked).toEqual([])
  expect(await write('tests/a.py', 'assert True\n')).toContain('did not agree')
  w.says = 'Yes, allow it'
  expect(await write('tests/a.py', 'assert True\n')).toBeUndefined()
  w.says = 'No'
  expect(await write('tests/a.py', 'assert True\nassert 2\n')).toBeUndefined()
  // A yes to one change is no yes to the next
  expect(await write('tests/a.py', '')).toContain('did not agree')
})

test('built in one go: a changed test waits for nobody, needs its reason, and is asked about once at the end', async () => {
  const { $, w } = project({ 'tests/a.py': A }, { 'tests/a.py': A })
  const write = (later: string[]) => guard($, '/p', ['c'], { file_path: '/p/tests/a.py', content: 'assert True\n' }, later)
  expect(await write([])).toContain('decision')
  expect(await write(['src/a.py: something else'])).toContain('decision')
  const why = 'tests/a.py: Friday typed on a Friday now means today, a review finding'
  expect(await write([why])).toBeUndefined()
  expect(w.asked).toEqual([])
  const changed = project({ 'tests/a.py': A }, { 'tests/a.py': 'assert True\n' })
  expect((await review(changed.$, '/p', ['c'], [why])).stop).toContain('tests/a.py')
  expect(changed.w.asked.join()).toContain('- ' + why)
  changed.w.says = 'Yes, allow it'
  expect(await review(changed.$, '/p', ['c'], [why])).toEqual({ isAgreed: true, agreed: ['tests/a.py'] })
})
