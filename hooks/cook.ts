import { atom, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Dish, Ready } from '../types'
import { absolute, shellPath, slug } from './lib'

// /cook's plan is one Markdown file a person can read. Its boxes are for that person: the map is drawn from what this
// plugin recorded when it ran the checks, so a box ticked by the model alone shows as open.
// x: its command passed here · ~: seen or chosen, nothing to run · !: blocked
export type Step = { mark: ' ' | 'x' | '~' | '!'; name: string; kind: 'check' | 'look' | 'ask'; check: string }
// risk: what a hidden mistake would cost here, in the planner's words; such a chapter gets a second pair of eyes
export type Chapter = { name: string; steps: Step[]; risk?: string }
export type Plan = { title: string; meta: Record<string, string>; needs: string[]; chapters: Chapter[] }

const dish = atom({ plugin: 'skill-issue', key: 'dish' } as const, null as Dish | null)

export const parsePlan = (text: string): Plan => {
  const plan: Plan = { title: '', meta: {}, needs: [], chapters: [] }
  let section = ''
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^(#{1,3}) +(.+?)\s*$/)
    if (h) {
      const name = h[2] ?? ''
      if (h[1] === '#') plan.title ||= name
      else if (h[1] === '##') section = name.toLowerCase()
      else if (section === 'chapters') plan.chapters.push({ name: name.replace(/^\d+[.)]\s*/, ''), steps: [] })
      continue
    }
    const meta = section === '' && line.match(/^([a-z]+):\s*(.*?)\s*$/)
    if (meta) plan.meta[meta[1] ?? ''] = meta[1] === 'folder' ? (meta[2] ?? '').replace(/(?<=.)\/+$/, '') : (meta[2] ?? '')
    if (section === 'needs' && /^- \S/.test(line)) plan.needs.push(line.slice(2).trim())
    const risk = section === 'chapters' && line.match(/^risk:\s*(.+?)\s*$/)?.[1]
    const chapter = plan.chapters.at(-1)
    if (risk && chapter) chapter.risk = risk
    const step = section === 'chapters' && line.match(/^- \[([ xX~!])\] (.+)$/)
    if (step) {
      const m = (step[2] ?? '').match(/^(.*?)\s*\|\s*(check|look|ask):\s*(.*)$/)
      plan.chapters.at(-1)?.steps.push({ mark: (step[1] ?? ' ').toLowerCase() as Step['mark'], name: (m?.[1] ?? step[2] ?? '').trim(), kind: (m?.[2] ?? 'check') as Step['kind'], check: (m?.[3] ?? '').replace(/^`(.*)`$/, '$1').trim() })
    }
  }
  return plan
}

// Outside quotes: a pipe, ";", "||" or "&" lets the last part answer for the whole
const hides = (check: string) => /[|;]|(^|[^&])&([^&]|$)/.test(check.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 'q').replace(/\d?>&\d|&>/g, ' '))

// What the model has to fix before a plan is shown; empty when it is fine
export const problems = (plan: Plan) => {
  const steps = plan.chapters.flatMap(c => c.steps)
  return [
    plan.title ? '' : 'no "# title"',
    /^(~|\/)/.test(plan.meta.folder ?? '') && !plan.meta.folder?.includes('..') ? '' : '"folder:" must start with ~ or /',
    plan.chapters.length >= 1 && plan.chapters.length <= 6 ? '' : '1 to 6 "### " chapters under "## Chapters", not ' + plan.chapters.length,
    steps.length <= 24 ? '' : '24 steps at most, not ' + steps.length,
    ...plan.chapters.filter(c => c.steps.length === 0).map(c => 'chapter "' + c.name + '" has no step'),
    ...steps.filter(s => !s.check).map(s => 'step "' + s.name + '" has no "| check: command", "| look: what to see" or "| ask: question"'),
    // A pipe or "|| true" answers with the exit code of its last part
    ...steps.filter(s => s.kind === 'check' && hides(s.check)).map(s => 'the check of "' + s.name + '" can hide a failure (a pipe, "||", ";" or "&"): give a command that fails when the step fails'),
    ...steps.filter(s => s.name.length > 70).map(s => 'step name over 70 characters: "' + s.name.slice(0, 40) + '…"'),
  ].filter(Boolean)
}

const isOver = (c: Chapter) => c.steps.every(s => s.mark !== ' ')
const count = (steps: Step[]) => steps.filter(s => s.mark === 'x' || s.mark === '~').length + '/' + steps.length
// The first chapter with work left, -1 when none
export const current = (plan: Plan) => plan.chapters.findIndex(c => !isOver(c))
export const nextStep = (plan: Plan) => plan.chapters[current(plan)]?.steps.find(s => s.mark === ' ')

// The whole project at a glance. Before the start every step shows; later the finished chapters fold and the current one is open.
export const tree = (plan: Plan) => {
  const at = current(plan)
  const next = nextStep(plan)
  const all = plan.chapters.flatMap(c => c.steps)
  const isNew = all.every(s => s.mark === ' ')
  const out = [plan.title + '  ' + count(all)]
  plan.chapters.forEach((c, i) => {
    const isLast = i === plan.chapters.length - 1
    const blocked = c.steps.some(s => s.mark === '!')
    out.push((isLast ? '└─ ' : '├─ ') + (isOver(c) ? (blocked ? '!' : '✓') : i === at && !isNew ? '◉' : '○') + ' ' + (i + 1) + '. ' + c.name + '  ' + count(c.steps))
    if (!isNew && i !== at && !blocked) return
    const shown = isNew || i === at ? c.steps : c.steps.filter(s => s.mark === '!')
    shown.forEach((s, j) => out.push((isLast ? '   ' : '│  ') + (j === shown.length - 1 ? '└─ ' : '├─ ') + (s.mark === 'x' ? '✓' : s.mark === '~' ? '◆' : s.mark === '!' ? '!' : s === next && !isNew ? '◉' : '○') + ' ' + s.name))
  })
  if (all.some(s => s.mark === '~')) out.push('', '✓ tested   ◆ seen or chosen, not tested')
  return out.join('\n')
}

// The line above the box: one dot per step, joined within a chapter. Too long for the width, a finished or later
// chapter becomes its count, the current one keeps its dots.
export type Dots = { text: string; tone: 'done' | 'now' | 'blocked' | 'todo' }[]
export const dots = (chapters: Chapter[], width: number): Dots => {
  const at = chapters.findIndex(c => !isOver(c))
  const whole = chapters.reduce((n, c) => n + c.steps.length * 3 - 2, 0) + (chapters.length - 1) * 5
  const out: Dots = []
  chapters.forEach((c, i) => {
    if (i > 0) out.push({ text: '  │  ', tone: 'todo' })
    if (whole > width - 10 && i !== at) return out.push({ text: (isOver(c) ? (c.steps.some(s => s.mark === '!') ? '! ' : '✓ ') : '○ ') + count(c.steps), tone: isOver(c) ? (c.steps.some(s => s.mark === '!') ? 'blocked' : 'done') : 'todo' })
    const next = i === at ? c.steps.findIndex(s => s.mark === ' ') : -1
    c.steps.forEach((s, j) => {
      const tone = s.mark === '!' ? 'blocked' : s.mark !== ' ' ? 'done' : j === next ? 'now' : 'todo'
      if (j > 0) out.push({ text: tone === 'todo' ? '──' : '━━', tone: tone === 'blocked' ? 'todo' : tone })
      out.push({ text: s.mark === 'x' ? '✓' : s.mark === '~' ? '◆' : s.mark === '!' ? '!' : j === next ? '◉' : '○', tone })
    })
  })
  out.push({ text: '   ' + count(chapters.flatMap(c => c.steps)), tone: 'now' })
  return out
}

// A review costs, so only where it pays: a chapter where a hidden mistake is dear, one that nothing tested, and the
// end of a long project
export const reviewed = (plan: Plan, from: number, to: number) =>
  plan.chapters.flatMap((c, i) => {
    if (i < from || i > to) return []
    const isBlind = c.steps.length > 1 && !c.steps.some(s => s.kind === 'check')
    const isEnd = i === plan.chapters.length - 1 && plan.chapters.length >= 3
    return c.risk || isBlind || isEnd ? [{ at: i, why: c.risk ? 'risk: ' + c.risk : isBlind ? 'nothing in it was tested by a command' : 'the whole project, end to end' }] : []
  })

// The prompt is the plugin's own text: what changes from one project to the next is in the plan
export const goal = (plan: Plan, path: string, hasStops: boolean) => {
  const at = Math.max(0, current(plan))
  const todo = (hasStops ? [plan.chapters[at]] : plan.chapters.slice(at)).flatMap(c => c?.steps ?? []).filter(s => s.mark === ' ').length
  const isFresh = plan.chapters.every(c => c.steps.every(s => s.mark === ' '))
  const scope = hasStops ? 'chapter ' + (at + 1) + ' ("' + (plan.chapters[at]?.name ?? '') + '")' : 'every chapter'
  const eyes = reviewed(plan, at, hasStops ? at : plan.chapters.length - 1)
  return [
    '/goal Every step of ' + scope + ' in ' + path + ' was answered PASS, SEEN or BLOCKED by mcp__skill-issue__check in this conversation or before it, and the last call of that tool, with step "all", failed nothing. Or stop after ' + (todo * 4 + 4) + ' turns, or as soon as only an answer from the user can move it on.',
    '',
    'Read the whole plan first: it holds the decisions, the assumptions and what you must not do. The project is in ' + (plan.meta.folder ?? '~') + '; create the folder if it is missing.' + (isFresh ? '' : ' This work was stopped before: call `mcp__skill-issue__check` with step "all", and look at `git status`, before you go on.'),
    '',
    '- Work on ' + scope + (hasStops ? ' only, and leave the later ones for the user to start.' : '.') + ' Take the first open step, build it, commit, then call `mcp__skill-issue__check` with its number ("' + (at + 1) + '.1"). The tool runs the check the user approved and ticks the plan. Never tick a box or change a check yourself.',
    '- For a "look" step, open the real result, look at it, and pass what you saw as `note`. For an "ask" step, ask with AskUserQuestion and pass the answer.',
    '- When the last step is done, call the tool with step "all": it runs every passed check again. Repair what broke.',
    ...(eyes.length > 0
      ? ['- Before that last call, get a review of ' + eyes.map(e => 'chapter ' + (e.at + 1) + ' (' + e.why + ')').join(', ') + ': start one new subagent for each, one after the other, with the path of the plan, the chapter, the folder and the commit the chapter started from, and none of your own opinion of the work. Its brief: "Try to break what this chapter promises. Change nothing in the project; put trials in a temporary folder. Report only what you reproduced: the command, what you expected, what came out. No remarks on style. Nothing found is a good answer." Run each command it gives yourself: one that really fails is a bug, so write a test for it and repair it. One review each, no second round; what is left goes in your last message.']
      : []),
    '- Work on a branch, not on main, and write its name after `branch:` in the plan.',
    '- Never weaken, skip or delete a check or a test to make it pass. After two failures for the same reason, try another way once, then call the tool with `blocked` and one line saying why, and go on with what does not depend on it.',
    '- Something under Needs is missing: ask for it once with AskUserQuestion. No answer: the steps that need it are blocked.',
    '- Ask before you push, publish, deploy, pay, send, install outside the project, or delete anything you did not create. Never show or commit a secret.',
    '- A decision the plan does not settle: take the simplest one that can be undone, and add it under Decisions with its reason in one line.',
    '- When there is a screen, save a real screenshot of the result, never a drawn one, as ' + path.replace(/\.md$/, '') + '-' + (at + 1) + '.png and write its path after `shot:`. Keep `start:` (the command that opens the result) and `try:` (one thing to try now) up to date.',
    '',
    'End with three short things the user can try now, the screenshot as a link when there is one, then what is blocked or was not checked. Plain words, no file list, a light touch of humour at most, none when something failed. Everything the user reads, questions and their options included, is in the language of the plan.',
  ].join('\n')
}

type Kept = { path: string; name: string; at: number }
type Result = { mark: Step['mark']; fails: number; at: number; note?: string; commit?: string }
// What the user approved by pressing Start, and what happened since. The key is the step's number, "2.1".
type Book = { folder?: string; needs?: number; approved: Record<string, Pick<Step, 'name' | 'kind' | 'check'>>; results: Record<string, Result> }

const numbered = (plan: Plan) => plan.chapters.flatMap((c, i) => c.steps.map((step, j) => ({ id: i + 1 + '.' + (j + 1), step })))
const same = (a: Pick<Step, 'name' | 'kind' | 'check'> | undefined, b: Pick<Step, 'name' | 'kind' | 'check'>) => a?.name === b.name && a.kind === b.kind && a.check === b.check

async function kept($: EngineInterface) {
  return ((await $.store.get('cooks').catch(() => undefined)) as Kept[] | undefined) ?? []
}
async function bookOf($: EngineInterface, path: string) {
  return ((await $.store.get('cook:' + path).catch(() => undefined)) as Book | undefined) ?? { approved: {}, results: {} }
}
// Approved steps that are no longer in the plan
const lost = (plan: Plan, book: Book) => {
  const there = new Set(numbered(plan).map(n => n.id))
  return Object.entries(book.approved).filter(([id]) => !there.has(id)).map(([id, s]) => id + ' ' + s.name)
}

// The plan with the marks this plugin recorded, whatever its boxes say
export const recorded = (plan: Plan, book: Book): Plan => ({
  ...plan,
  chapters: plan.chapters.map((c, i) => ({ ...c, steps: c.steps.map((s, j) => ({ ...s, mark: same(book.approved[i + 1 + '.' + (j + 1)], s) ? (book.results[i + 1 + '.' + (j + 1)]?.mark ?? ' ') : ' ' })) })),
})
// The boxes of the file, set to the marks
export const boxes = (text: string, plan: Plan) => {
  const marks = numbered(plan).map(n => n.step.mark)
  let isIn = false
  let i = 0
  return text
    .split('\n')
    .map(line => {
      if (/^## /.test(line)) isIn = /^## +chapters\s*$/i.test(line)
      return isIn && /^- \[[ xX~!]\] ./.test(line) ? line.replace(/^- \[.\]/, () => '- [' + (marks[i++] ?? ' ') + ']') : line
    })
    .join('\n')
}

async function open($: EngineInterface, path: string) {
  const file = await absolute($, path)
  const text = file && (await $.fs.exists(file).catch(() => false)) ? await $.fs.read(file).catch(() => '') : ''
  return text ? { file: file as string, text, plan: recorded(parsePlan(text), await bookOf($, path)) } : undefined
}

const GENERATED = /(^|\/)(__pycache__|node_modules|\.pytest_cache|dist|build|coverage)\/|\.(pyc|snap|log|png)$/
// What decides which tests run, and how
const isSetup = (file: string) => /(^|\/)(conftest\.py|pytest\.ini|tox\.ini|pyproject\.toml|setup\.cfg|\.mocharc\.\w+|(jest|vitest|playwright|cypress|karma)\.config\.\w+)$/.test(file)
export const isTest = (file: string) => !GENERATED.test(file) && (isSetup(file) || /(^|\/)package\.json$/.test(file) || /(^|[/_.-])(tests?|specs?|__tests__)([/_.-]|$)/i.test(file) || /[a-z0-9](Tests?|Spec)\.\w+$/.test(file))

// New cases next to the old ones are fine. Every old line must still be there, in its order (imports aside), and
// nothing added may skip a test or end it early
const SHORTCUT = /[.@](skip\w*|xfail|todo|only|disabled|ignore)\b|\b(xit|xdescribe|xtest|fdescribe|fit|skipTest|t\.Skip\w*)\s*\(|^\s*(pytest\.skip|(sys\.|process\.)?exit|raise SystemExit)\b|^\s*(\/\*|"""|'''|=begin|#if\b|if\s*\(?\s*(false|0|true|1)\b)/i
const IMPORT = /^\s*(import|from|use|using|#include)\b|^\s*(const|let|var)\b.*\brequire\(/
// A second case of the same name takes the place of the first
const CASE = /^\s*(?:async\s+)?(?:def|func|fn|function)\s+(\w+)/
export const onlyAdds = (was: string, now: string) => {
  const lines = (text: string) => text.split(/\r?\n/).map(l => l.trimEnd()).filter(l => l.trim() && !IMPORT.test(l))
  const old = lines(was)
  // An import may bring more, never the same name from somewhere else
  const from = (text: string) => text.split(/\r?\n/).filter(l => IMPORT.test(l)).map(l => (l.match(/['"]([^'"]+)['"]/) ?? l.match(/^\s*(?:from|import|use|using|#include)\s+([^\s;]+)/))?.[1] ?? l.trim())
  const there = new Set(from(now))
  if (from(was).some(m => !there.has(m))) return false
  const cases = new Set(old.map(l => l.match(CASE)?.[1]).filter(Boolean))
  let i = 0
  for (const line of lines(now)) {
    if (line === old[i]) i++
    // A new helper may return; inside an old test it would end it early
    else if (SHORTCUT.test(line) || cases.has(line.match(CASE)?.[1] ?? '') || (i > 0 && i < old.length && /^\s+return\b/.test(line) && /^\s/.test(old[i] ?? ''))) return false
  }
  return i === old.length
}

// Whether a file that already passed may no longer test the same thing
export const weakens = (file: string, was: string, now: string) => {
  // These two hold much more than the tests
  const part = (text: string) => (/(pyproject\.toml|setup\.cfg)$/.test(file) ? (text.match(/^\[tool[.:]pytest[^\]]*\][\s\S]*?(?=^\[|$(?![\s\S]))/gm) ?? []).join('') : text)
  if (isSetup(file)) return part(was).trim() !== part(now).trim()
  if (!/(^|\/)package\.json$/.test(file)) return !onlyAdds(was, now)
  try {
    const [a, b] = [was, now].map(t => JSON.parse(t) as { scripts?: Record<string, string> } & Record<string, unknown>)
    // New scripts and packages are fine; a script that was there keeps its words
    return Object.entries(a?.scripts ?? {}).some(([k, v]) => b?.scripts?.[k] !== v) || ['jest', 'vitest', 'mocha', 'ava'].some(k => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]))
  } catch {
    return was !== now
  }
}

let pending: { path: string; text: string } | undefined
// The plan shown last: a change asked in the next message is still that project
let latest: string | undefined
export const fresh = () => {
  latest = undefined
}
export const forget = () => {
  pending = undefined
}
export const isPending = () => pending !== undefined

// The `plan` tool: the plan is checked and kept, and the answer is the map for the reply
export async function keep($: EngineInterface, text: string) {
  const plan = parsePlan(boxes(text, recorded(parsePlan(text), { approved: {}, results: {} })))
  const wrong = problems(plan)
  if (wrong.length > 0) return 'Not kept. Fix this and call again:\n- ' + wrong.join('\n- ')
  let path = pending?.path ?? latest ?? ''
  // Another project's plan is never written over
  for (let i = 1; !path; i++) {
    const candidate = '~/.claude/plans/' + slug(plan.title) + (i > 1 ? '-' + i : '') + '.md'
    if (i > 50 || !(await open($, candidate))) path = candidate
  }
  latest = path
  pending = { path, text: boxes(text, plan).trim() }
  const runs = [...new Set(numbered(plan).filter(n => n.step.kind === 'check').map(n => n.step.check))]
  return 'Kept. Show this map in a code block, exactly as it is:\n\n' + tree(plan) + (runs.length > 0 ? '\n\nThen one line, in the language of the plan, with every one of these: "Start also allows these checks to run on your computer: ' + runs.map(c => '`' + c + '`').join(', ') + '"' : '')
}

async function readyFor($: EngineInterface, path: string, text: string): Promise<Ready> {
  const plan = recorded(parsePlan(text), await bookOf($, path))
  const folder = plan.meta.folder ?? '~'
  const there = await absolute($, folder)
  const hasMore = plan.chapters.filter(c => !isOver(c)).length > 1
  // A project that does not exist yet starts from the home folder
  const isThere = !!there && (await $.fs.exists(there).catch(() => false))
  const hasStops = plan.meta.stops !== 'none'
  return { text: goal(plan, path, hasStops), path: '', name: plan.title.replace(/["`]/g, '').slice(0, 40), folder: isThere ? folder : '~', plan: { path, text: text.trimEnd() }, cook: { full: hasMore && hasStops ? goal(plan, path, false) : undefined, chapter: Math.max(0, current(plan)) + 1, chapters: plan.chapters.length } }
}

export async function served($: EngineInterface) {
  const now = pending
  pending = undefined
  return now ? readyFor($, now.path, now.text) : undefined
}

// Pressing Start approves the plan: its checks are the ones that will run, and /cook can come back to it
export async function remember($: EngineInterface, r: Ready) {
  if (!r.plan || !r.cook) return true
  const path = r.plan.path
  // Not read is not "never approved": then nothing starts
  const stored = await $.store.get('cook:' + path).then(b => ({ b: (b as Book | undefined) ?? { approved: {}, results: {} } }), () => undefined)
  if (!stored) {
    $.ui.toast('What you approved could not be read: try again')
    return false
  }
  const old: Book = stored.b
  const plan = parsePlan(r.plan.text)
  const wrong = problems(plan)
  if (wrong.length > 0) {
    $.ui.toast('The plan file is broken: ' + wrong[0])
    return false
  }
  // The file can change between two chapters. What the user never saw is shown before it can run
  const isKnown = Object.keys(old.approved).length > 0
  const fresh = isKnown ? numbered(plan).filter(({ id, step }) => !same(old.approved[id], step)).map(({ step }) => (step.kind === 'check' ? 'run `' + step.check + '`' : step.kind === 'look' ? 'only look: ' + step.name : 'ask you: ' + step.name)) : []
  if (isKnown && (old.folder ?? plan.meta.folder) !== plan.meta.folder) fresh.unshift('work in the folder ' + plan.meta.folder)
  if (isKnown) fresh.push(...lost(plan, old).map(s => '(taken out: ' + s + ')'))
  if (fresh.length > 0 && !(await agrees($, 'The plan changed since you approved it. What is new: ' + fresh.join(' ; ') + '. Go on?', 'No, stop here', 'Yes, go on'))) return false
  const book: Book = { folder: plan.meta.folder, needs: plan.needs.length, approved: {}, results: {} }
  for (const { id, step } of numbered(plan)) {
    book.approved[id] = { name: step.name, kind: step.kind, check: step.check }
    const result = old.results[id]
    if (result && same(old.approved[id], step)) book.results[id] = result
  }
  await $.store.set('cook:' + path, book)
  const list = (await kept($)).filter(k => k.path !== path)
  await $.store.set('cooks', [{ path, name: r.name, at: await $.clock.now() }, ...list].slice(0, 20))
  return true
}

type Found = { k: Kept; text: string; plan: Plan; home?: string }
async function unfinished($: EngineInterface) {
  const found: Found[] = []
  for (const k of await kept($)) {
    const at = await open($, k.path)
    if (at && current(at.plan) >= 0) found.push({ k, text: at.text, plan: at.plan, home: await absolute($, at.plan.meta.folder ?? '~') })
  }
  return found
}
async function here($: EngineInterface, found: Found[]) {
  const cwd = await $.session.cwd().catch(() => '')
  return found.find(f => f.home && (cwd + '/').startsWith(f.home + '/'))
}

// /cook with no request, or with the name of a project: where it stands
export async function resume($: EngineInterface, request: string) {
  const found = await unfinished($)
  const one = request ? found.find(f => slug(f.k.name) === slug(request)) : ((await here($, found)) ?? found[0])
  if (!one) return ''
  latest = one.k.path
  pending = { path: one.k.path, text: one.text }
  const { shot, start, try: attempt } = one.plan.meta
  return [
    'An unfinished project. Follow "Coming back" and nothing else.',
    '',
    tree(one.plan),
    '',
    'Next step: ' + nextStep(one.plan)?.name,
    'Last screenshot: ' + (shot || 'none'),
    'Opens with: ' + (start || 'not known'),
    'To try: ' + (attempt || 'not known'),
    'Needed from the user: ' + (one.plan.needs.join('; ') || 'nothing'),
    'Other unfinished projects: ' + (found.filter(f => f !== one).map(f => f.k.name).join('; ') || 'none'),
  ].join('\n')
}

// The plan the running work reads, followed until its last step
let active: { path: string; file: string; chapter: number } | undefined

async function draw($: EngineInterface) {
  const now = active && (await open($, active.path))
  if (now) await update($, dish, () => ({ title: now.plan.title, map: tree(now.plan), chapters: now.plan.chapters, next: nextStep(now.plan)?.name ?? '' }))
}

export async function follow($: EngineInterface, input: unknown) {
  const file = (input as { file_path?: string }).file_path ?? ''
  if (!/\/\.claude\/plans\/[^/]+\.md$/.test(file) || file === active?.file) return
  for (const k of await kept($)) {
    if ((await absolute($, k.path)) !== file) continue
    const at = await open($, k.path)
    if (!at || current(at.plan) < 0) return
    active = { path: k.path, file, chapter: current(at.plan) }
    allowed = new Map()
    await draw($)
  }
}

// The project is over: its line leaves the box at the next message
export async function rest($: EngineInterface) {
  if (!active) await update($, dish, () => null)
}

// Changed tests the user has agreed to: path from the project's root, and the text agreed to
let allowed = new Map<string, string>()
// Nobody there to answer is no
async function agrees($: EngineInterface, question: string, no = 'No, keep the tests', yes = 'Yes, allow it') {
  // The hook on questions calls the user back
  return (await $.ui.ask(question, [no, yes]).catch(() => '')) === yes
}

// A sign to come back: a notification, and a short sound. On Linux the sound needs a player of the system
export async function call($: EngineInterface, title: string, text: string) {
  await $.ui.notify(text, { title }).catch(() => undefined)
  const file = $.plugin.root + '/sounds/ready.wav'
  const ran = await $.process.run(['sh', '-c', 'for p in pw-play paplay aplay; do command -v "$p" >/dev/null && exec "$p" "$1"; done; exit 1', 'sh', file], { timeoutMs: 3000 }).catch(() => undefined)
  if (ran?.exitCode !== 0) void $.audio.play({ asset: 'sounds/ready.wav' }).catch(() => undefined)
}
export const isCooking = () => active !== undefined

// Before Claude edits a file: a test that was there when a step passed needs the user's yes
export async function guard($: EngineInterface, input: unknown): Promise<string | undefined> {
  const file = (input as { file_path?: string }).file_path ?? ''
  if (!active) return undefined
  const now = await open($, active.path)
  const folder = now && (await absolute($, now.plan.meta.folder ?? '~'))
  if (!now || !folder || !file.startsWith(folder + '/')) return undefined
  const path = file.slice(folder.length + 1)
  if (!isTest(path)) return undefined
  // What the file would hold after this call
  const { content, old_string = '', new_string = '', replace_all } = input as { content?: string; old_string?: string; new_string?: string; replace_all?: boolean }
  const before = await $.fs.read(file).catch(() => '')
  const after = content ?? (replace_all ? before.replaceAll(old_string, () => new_string) : before.replace(old_string, () => new_string))
  const book = await bookOf($, active.path)
  for (const commit of new Set(Object.values(book.results).map(r => r.commit))) {
    if (!commit) continue
    const was = await $.process.run(['git', '-C', folder, 'show', commit + ':./' + path]).catch(() => undefined)
    if (was?.exitCode !== 0 || !weakens(path, allowed.get(path) ?? was.stdout, after)) continue
    if (await agrees($, 'Claude wants to change a test that already passed: ' + path + '. Allow it?')) {
      allowed.set(path, after)
      return undefined
    }
    return 'The user did not agree to change ' + path + ', a test that already passed. Leave it as it is and repair the code. Adding new cases is fine.'
  }
  return undefined
}

// The test files that existed when a step passed and are different now. Only a git project can say
async function changedTests($: EngineInterface, folder: string, commit: string) {
  const ran = await $.process.run(['git', '-C', folder, 'diff', '--name-only', '--relative', '--no-renames', '--diff-filter=MD', commit]).catch(() => undefined)
  const out: string[] = []
  const added = await $.process.run(['git', '-C', folder, 'diff', '--name-only', '--relative', '--no-renames', '--diff-filter=A', commit]).catch(() => undefined)
  if (added?.exitCode === 0) out.push(...added.stdout.split('\n').filter(f => /(^|\/)(conftest\.py|pytest\.ini|tox\.ini)$/.test(f)))
  for (const f of ran?.exitCode === 0 ? ran.stdout.split('\n').filter(isTest) : []) {
    const was = await $.process.run(['git', '-C', folder, 'show', commit + ':./' + f]).catch(() => undefined)
    const now = await $.fs.read(folder + '/' + f).catch(() => '')
    if (was?.exitCode !== 0 || weakens(f, allowed.get(f) ?? was.stdout, now)) out.push(f)
  }
  return out
}

// The `check` tool. The model says which step; the command is the one approved with the plan, run with the
// permissions of the session. Only this turns a step green.
type Call = { step?: string; note?: string; blocked?: string }
// One at a time: two calls in one message would each write back an old record
let queue: Promise<unknown> = Promise.resolve()
export async function check($: EngineInterface, input: Call) {
  const mine = queue.then(() => checkNow($, input))
  queue = mine.catch(() => undefined)
  return mine
}
async function checkNow($: EngineInterface, input: Call) {
  if (!active) {
    const one = await here($, await unfinished($))
    if (!one) return 'No plan is running here: read the plan file first.'
    active = { path: one.k.path, file: (await absolute($, one.k.path)) ?? '', chapter: current(one.plan) }
  }
  const { path } = active
  // Not read is not empty: an error here ends the check, and the approvals stay
  const book = ((await $.store.get('cook:' + path)) as Book | undefined) ?? { approved: {}, results: {} }
  const now = await open($, path)
  if (!now) return 'The plan file is gone: ' + path
  const gone = lost(now.plan, book)
  if (gone.length > 0) return 'CHANGED: these approved steps are no longer in the plan: ' + gone.join('; ') + '. Put them back. The user changes a plan with /cook.'
  if (book.folder && book.folder !== now.plan.meta.folder) return 'CHANGED: the user approved the folder ' + book.folder + ', and the plan now says ' + now.plan.meta.folder + '. Put it back. The user changes a plan with /cook.'
  const steps = numbered(now.plan)
  const wanted = input.step === 'all' ? steps.filter(n => n.step.mark === 'x') : steps.filter(n => n.id === input.step)
  if (wanted.length === 0) return input.step === 'all' ? 'PASS all: no tested step yet.' : 'No step ' + input.step + '. Steps: ' + steps.map(n => n.id).join(', ')
  const out: string[] = []
  let isBare = false
  const folder = (await absolute($, now.plan.meta.folder ?? '~')) ?? ''
  const commit = (await $.process.run(['git', '-C', folder, 'rev-parse', 'HEAD']).catch(() => undefined))?.stdout.trim()
  let isAgreed = false
  if (input.step === 'all') {
    const from = new Set(wanted.map(n => book.results[n.id]?.commit).filter((c): c is string => !!c))
    const touched = new Set((await Promise.all([...from].map(c => changedTests($, folder, c)))).flat())
    const open = [...touched]
    // Changed by a way the guard below cannot see, such as a shell command
    if (open.length > 0) {
      if (!(await agrees($, 'These tests changed after they had passed: ' + open.slice(0, 8).join(', ') + '. Keep the changes?'))) {
        return 'STOPPED: the user did not agree to these changed tests: ' + open.slice(0, 20).join(', ') + '. Put them back as they were when they passed (git), repair the code, then call "all" again.'
      }
      for (const f of open) allowed.set(f, await $.fs.read(folder + '/' + f).catch(() => ''))
      isAgreed = true
    }
  }
  for (const { id, step } of wanted) {
    const old = book.results[id] ?? { mark: ' ' as const, fails: 0, at: 0 }
    const approved = book.approved[id]
    const at = await $.clock.now()
    if (!approved || !same(approved, step)) {
      out.push('CHANGED ' + id + ': this step or its check is not the one the user approved. Put it back as it was: "' + (approved ? approved.name + ' | ' + approved.kind + ': ' + approved.check : 'not in the approved plan') + '". The user changes a plan with /cook.')
    } else if (input.blocked) {
      if (approved.kind === 'check' && old.fails < 2 && (book.needs ?? now.plan.needs.length) === 0) out.push('NOT YET ' + id + ': blocked needs two failed checks, this step has ' + old.fails + '.')
      else {
        book.results[id] = { ...old, mark: '!', at, note: input.blocked.slice(0, 200) }
        out.push('BLOCKED ' + id + ': ' + input.blocked.slice(0, 200))
      }
    } else if (approved.kind !== 'check') {
      if (!input.note?.trim()) out.push('NOT YET ' + id + ': pass as `note` ' + (approved.kind === 'look' ? 'what you saw. Expected: ' : 'what the user answered to: ') + approved.check)
      else {
        book.results[id] = { ...old, mark: '~', at, note: input.note.slice(0, 200) }
        out.push('SEEN ' + id + ': ' + input.note.slice(0, 200))
      }
    } else {
      const command = 'cd ' + shellPath(now.plan.meta.folder ?? '~') + ' || exit 1\n' + approved.check
      const ran = await $.agent.call({ tool: 'Bash', input: { command, description: 'Check step ' + id + ': ' + step.name, timeout: 600_000 } })
      const record = (ran.result ?? {}) as { interrupted?: boolean; backgroundTaskId?: string; returnCodeInterpretation?: string }
      const isGreen = ran.deny === undefined && !ran.isError && !record.interrupted && !record.backgroundTaskId && !record.returnCodeInterpretation
      const here = /^[0-9a-f]{7,64}$/.test(commit ?? '') ? commit : undefined
      // The first commit that passed stays the one its tests are compared with, also after a failure
      const base = isAgreed ? here : (old.commit ?? here)
      book.results[id] = isGreen ? { mark: 'x', fails: 0, at, commit: base } : { mark: ' ', fails: old.fails + (ran.deny === undefined ? 1 : 0), at, commit: old.commit }
      if (isGreen && !base) isBare = true
      out.push((isGreen ? 'PASS ' : ran.deny === undefined ? 'FAIL ' : 'NOT RUN ') + id + ' $ ' + approved.check + '\n' + String(ran.deny ?? ran.text ?? '').trim().slice(-1500))
    }
  }
  // The checks took minutes: what was written meanwhile stays, and only these steps change
  const late = ((await $.store.get('cook:' + path)) as Book | undefined) ?? book
  for (const { id } of wanted) if (book.results[id]) late.results[id] = book.results[id] as Result
  await $.store.set('cook:' + path, late)
  const text = (await open($, path))?.text ?? now.text
  await $.fs.write(now.file, boxes(text, recorded(parsePlan(text), late)))
  await draw($)
  const after = await open($, path)
  if (out.some(o => o.startsWith('PASS')) && !isBare) {
    const loose = await $.process.run(['git', '-C', folder, 'status', '--porcelain', '--untracked-files=all', '--', '.']).catch(() => undefined)
    const tests = (loose?.exitCode === 0 ? loose.stdout.split('\n') : []).map(l => l.slice(3)).filter(f => f && isTest(f))
    if (tests.length > 0) out.push('Not committed, so not protected against a later change: ' + tests.slice(0, 5).join(', ') + '. Commit them, then check this step again.')
  }
  if (isBare) out.push('No commit yet: the tests of this step are not protected against a later change. Commit, then check it again.')
  return out.join('\n\n') + '\n\nNext: ' + ((after && nextStep(after.plan)?.name) || 'nothing left')
}

// A turn of the work ended. A chapter just finished: the next one is offered, unless the user asked for no stops
export async function chapterOver($: EngineInterface): Promise<Ready | undefined> {
  if (!active) return undefined
  const now = await open($, active.path)
  if (!now || lost(now.plan, await bookOf($, active.path)).length > 0) return undefined
  const at = current(now.plan)
  if (at === active.chapter) return undefined
  const { path } = active
  active = at < 0 ? undefined : { ...active, chapter: at }
  if (at < 0) allowed = new Map()
  if (at < 0 || now.plan.meta.stops !== 'none') await call($, now.plan.title, at < 0 ? 'Served. Everything on the map is done.' : 'Chapter ' + at + ' is ready to taste.')
  return at < 0 || now.plan.meta.stops === 'none' ? undefined : readyFor($, path, now.text)
}
