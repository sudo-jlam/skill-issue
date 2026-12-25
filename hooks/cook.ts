import { atom, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { Dish, Ready } from '../types'
import { agrees, guard, head, isTest, loose, restart, review } from './guard'
import { absolute, inside, shellPath, slug } from './lib'
import { blocked, boxes, current, decisions, factsOf, gaps, goal, isOver, line, nextStep, noted, numbered, parsePlan, problems, reopened, tree } from './plan'
import type { Facts, Plan, Step } from './plan'

const dish = atom({ plugin: 'skill-issue', key: 'dish' } as const, null as Dish | null)

// The projects /cook can come back to, and for each the record: what the user approved by pressing Start, and what
// happened since. A step is known by its chapter and name, so adding one leaves the others where they are.
type Kept = { path: string; name: string }
type Result = { mark: Step['mark']; fails: number; at: number; commit?: string }
type Approved = Pick<Step, 'kind' | 'check'>
type Book = { folder?: string; needs?: number; allAt?: number; facts?: Record<string, string>; decisions?: string[]; settled?: string[]; approved: Record<string, Approved>; results: Record<string, Result> }

const same = (a: Approved | undefined, b: Approved) => a?.kind === b.kind && a.check === b.check
const lost = (plan: Plan, book: Book) => {
  const there = new Set(numbered(plan).map(n => n.key))
  return Object.keys(book.approved).filter(k => !there.has(k))
}
// From the file, where the user reads them, and from the record, in case the file was closed to us. A reason the user
// has said yes to is used up: the next change needs its own
const decided = (at: { text: string; book: Book }) => [...decisions(at.text), ...(at.book.decisions ?? [])].filter(d => !at.book.settled?.includes(d))
// The plan with the marks this plugin recorded, whatever its boxes say
export const recorded = (plan: Plan, book: Book): Plan => ({
  ...plan,
  chapters: plan.chapters.map(c => ({
    ...c,
    steps: c.steps.map(s => {
      const key = c.name + ' › ' + s.name
      const mark = book.results[key]?.mark ?? ' '
      // Added or changed by hand after Start: it was never approved like this, so it can only be blocked
      return { ...s, mark: same(book.approved[key], s) || mark === '!' ? mark : ' ' }
    }),
  })),
})
// The work runs to the end, unless the user wants to try each chapter first
const isStopping = (plan: Plan) => plan.meta.stops === 'chapter'
const commitsOf = (book: Book) => [...new Set(Object.values(book.results).flatMap(r => r.commit ?? []))]

async function kept($: EngineInterface) {
  return ((await $.store.get('cooks').catch(() => undefined)) as Kept[] | undefined) ?? []
}
// Throws when the store cannot be read: that is not "never approved"
async function bookOf($: EngineInterface, path: string) {
  return ((await $.store.get('cook:' + path)) as Book | undefined) ?? { approved: {}, results: {} }
}
async function open($: EngineInterface, path: string) {
  const file = await absolute($, path)
  const text = file && (await $.fs.exists(file).catch(() => false)) ? await $.fs.read(file).catch(() => '') : ''
  if (!file || !text) return undefined
  const book = await bookOf($, path).catch(() => undefined)
  if (!book) return undefined
  const plan = recorded(parsePlan(text), book)
  // The file may have been closed to us when these were noted
  return { file, text, book, plan: { ...plan, meta: { ...plan.meta, ...book.facts } } }
}

// Kept by the `plan` tool in this turn, drawn when it ends
let pending: { path: string; text: string; isNew: boolean } | undefined
// Shown and not started: it stays on offer for a few messages, so "show the plan" or a question does not lose it
let waiting: { path: string; text: string; isNew: boolean; turns: number } | undefined
// The plan shown last: a change asked in the next message is still that project
let latest: string | undefined
export const isPending = () => pending !== undefined
// A new /cook starts
export const fresh = () => {
  latest = waiting = undefined
}
// isReport: a background task says it is done, nobody wrote anything
export const forget = (isReport = false) => {
  // The turn that made it was cut short
  if (pending) waiting = { ...pending, turns: 5 }
  pending = undefined
  if (waiting && !isReport && --waiting.turns < 0) waiting = undefined
}

// The `plan` tool: the plan is checked and kept, and the answer is the map for the reply
export async function keep($: EngineInterface, text: string) {
  const plan = parsePlan(text)
  const wrong = [...problems(plan), ...gaps(plan)]
  if (wrong.length > 0) return 'Not kept. Fix this and call again:\n- ' + wrong.join('\n- ')
  let path = pending?.path ?? latest ?? ''
  // Another project's plan is never written over
  for (let i = 1; !path; i++) {
    const candidate = '~/.claude/plans/' + slug(plan.title) + (i > 1 ? '-' + i : '') + '.md'
    const isFree = !(await drafts($)).some(d => d.path === candidate) && !(await open($, candidate)) && !(await $.store.get('cook:' + candidate).catch(() => undefined))
    if (i > 50 || isFree) path = candidate
  }
  // A changed plan shows what is done already, and keeps what was decided on the way
  const book = await bookOf($, path)
  const now = recorded(plan, book)
  const whole = (book.decisions ?? []).reduce((t, d) => noted(t, {}, d), text)
  latest = path
  pending = { path, text: boxes(whole, now).trim(), isNew: true }
  await $.store.set('drafts', [{ path, name: plan.title, text: pending.text }, ...(await drafts($)).filter(d => d.path !== path)].slice(0, 5))
  return 'Kept. Show this map in a code block, exactly as it is:\n\n' + tree(now)
}

// isNew: the text is a version the user has not started yet, and not what the file holds
async function readyFor($: EngineInterface, path: string, text: string, isNew = false): Promise<Ready> {
  const book = await bookOf($, path)
  const plan = reopened(recorded(parsePlan(text), book))
  const folder = plan.meta.folder ?? '~'
  const there = await absolute($, folder)
  const hasMore = plan.chapters.filter(c => !isOver(c)).length > 1
  // A project that does not exist yet starts from the home folder
  const isThere = !!there && (await $.fs.exists(there).catch(() => false))
  const hasStops = isStopping(plan)
  return {
    text: goal(plan, path, hasStops),
    path: '',
    name: plan.title.replace(/["`]/g, '').slice(0, 40),
    folder: isThere ? folder : '~',
    plan: { path, text: text.trimEnd() },
    cook: { hasMore, hasStops, isNew, isStarted: Object.keys(book.results).length > 0, chapter: Math.max(0, current(plan)) + 1, chapters: plan.chapters.length },
  }
}

export async function served($: EngineInterface) {
  if (pending) waiting = { ...pending, turns: 5 }
  pending = undefined
  return waiting && readyFor($, waiting.path, waiting.text, waiting.isNew)
}
export const isWaiting = () => waiting !== undefined
// Drawn and not started: `/cook` alone finds it again, in another session too
type Draft = Kept & { text: string }
async function drafts($: EngineInterface) {
  return ((await $.store.get('drafts').catch(() => undefined)) as Draft[] | undefined) ?? []
}
// Started, and on the disk: no draft any more
export async function begun($: EngineInterface, path: string, isNew = false) {
  waiting = undefined
  if (!isNew) return
  await $.store.set('drafts', (await drafts($)).filter(d => d.path !== path)).catch(() => undefined)
}

// Pressing Start or Continue. The user sees, from the plugin itself and not from a reply, where the work happens and
// every command it may run: all of them the first time, then only what is new. The answer is what to start.
export async function approve($: EngineInterface, r: Ready, stops?: 'none' | 'chapter'): Promise<Ready | undefined> {
  if (!r.plan) return undefined
  const { path } = r.plan
  const now = await bookOf($, path).catch(() => undefined)
  if (!now) {
    $.ui.toast('What you approved could not be read: try again')
    return undefined
  }
  const isKnown = Object.keys(now.approved).length > 0
  // The file may have been edited while the button was there, unless the plan on offer is itself a new version
  const file = isKnown && !r.cook?.isNew ? (await open($, path))?.text : undefined
  const text = (file ?? r.plan.text).trimEnd()
  const wanted = !stops ? text : /^stops:.*$/m.test(text) ? text.replace(/^stops:.*$/m, 'stops: ' + stops) : text.replace(/^(# .*)$/m, '$1\nstops: ' + stops)
  const plan = parsePlan(wanted)
  const wrong = problems(plan)
  if (wrong.length > 0) {
    $.ui.toast('The plan file is broken: ' + wrong[0])
    return undefined
  }
  const steps = numbered(plan)
  const news = steps.filter(({ key, step }) => !same(now.approved[key], step))
  const say = ({ step }: { step: Step }) => '- ' + (step.kind === 'check' ? 'run: ' + step.check : step.kind === 'look' ? 'only look at "' + step.name + '": ' + step.check : 'ask you "' + step.name + '": ' + step.check)
  if (!isKnown) {
    const runs = [...new Set(steps.filter(n => n.step.kind === 'check').map(say))]
    if (!(await agrees($, 'Start in the folder ' + plan.meta.folder + (runs.length > 0 ? ' and let these checks run on your computer?\n' + runs.join('\n') : '?'), 'No, stop here', 'Yes, go on'))) return undefined
  } else {
    const list = [...(now.folder !== plan.meta.folder ? ['- work in the folder ' + plan.meta.folder] : []), ...news.map(say), ...lost(plan, now).map(k => '- taken out: ' + k)]
    if (list.length > 0 && !(await agrees($, 'The plan changed since you approved it. Go on with this?\n' + list.join('\n'), 'No, stop here', 'Yes, go on'))) return undefined
  }
  // Another session may have worked on it while the question was open
  const late = await bookOf($, path).catch(() => now)
  const book: Book = { folder: plan.meta.folder, needs: plan.needs.length, facts: late.facts, decisions: late.decisions, settled: late.settled, approved: {}, results: {} }
  const again = current(recorded(plan, late)) < 0
  for (const { key, step } of steps) {
    book.approved[key] = { kind: step.kind, check: step.check }
    const result = late.results[key]
    if (!result || !same(late.approved[key], step) || late.folder !== plan.meta.folder) continue
    // Only blocked steps are left: they are the work now
    book.results[key] = again && result.mark === '!' ? { ...result, mark: ' ', fails: 0 } : result
  }
  await $.store.set('cook:' + path, book)
  const list = (await kept($)).filter(k => k.path !== path)
  await $.store.set('cooks', [{ path, name: plan.title }, ...list].slice(0, 20))
  for (const k of list.slice(19)) await $.store.delete('cook:' + k.path).catch(() => undefined)
  answers = 0
  if (active?.path === path) active = { ...active, chapter: Math.max(0, current(recorded(plan, book))), isPaused: false }
  const next = await readyFor($, path, boxes(wanted, recorded(plan, book)), r.cook?.isNew)
  await $.fs.write(r.path, next.text + '\n')
  return { ...next, path: r.path, isElsewhere: r.isElsewhere }
}

async function unfinished($: EngineInterface) {
  const found: { k: Kept; text: string; plan: Plan; home?: string }[] = []
  for (const k of await kept($)) {
    const at = await open($, k.path)
    // Blocked is not done: the missing key may be there now
    if (at && (current(at.plan) >= 0 || blocked(at.plan).length > 0)) found.push({ k, text: at.text, plan: at.plan, home: await absolute($, at.plan.meta.folder ?? '~') })
  }
  return found
}
async function here($: EngineInterface, found: { k: Kept; text: string; plan: Plan; home?: string }[]) {
  const cwd = await $.session.cwd().catch(() => '')
  return found.find(f => f.home && inside(f.home, cwd) !== undefined)
}

// /cook with no request, or with the name of a project: where it stands
export async function resume($: EngineInterface, request: string) {
  const found = await unfinished($)
  const plain = (name: string) => name.normalize('NFC').toLowerCase().trim()
  const kepts = await Promise.all((await drafts($)).map(async d => ({ k: d as Kept, text: d.text, plan: recorded(parsePlan(d.text), await bookOf($, d.path)), isNew: true })))
  const named: { k: Kept; text: string; plan: Plan; isNew?: boolean }[] = [...kepts, ...found].filter(f => plain(f.k.name) === plain(request))
  const one: { k: Kept; text: string; plan: Plan; isNew?: boolean } | undefined = request ? (named.find(f => f.k.path !== waiting?.path || !!f.isNew !== waiting.isNew) ?? named[0]) : (kepts.find(d => d.k.path === (waiting ?? pending)?.path) ?? (await here($, found)) ?? found[0] ?? kepts[0])
  if (!one) return ''
  latest = one.k.path
  waiting = undefined
  pending = { path: one.k.path, text: one.text, isNew: !!one.isNew }
  const { shot, start, try: attempt } = one.plan.meta
  return [
    'An unfinished project. Follow "Coming back" and nothing else.',
    '',
    tree(one.plan),
    '',
    'Next step: ' + nextStep(reopened(one.plan))?.name,
    'Blocked: ' + (blocked(one.plan).join('; ') || 'nothing'),
    'Last screenshot: ' + (shot || 'none'),
    'Opens with: ' + (start || 'not known'),
    'To try: ' + (attempt || 'not known'),
    'Needed from the user: ' + (one.plan.needs.join('; ') || 'nothing'),
    'Other unfinished projects: ' + ([...new Set([...found, ...kepts].filter(f => f.text !== one.text).map(f => f.k.name))].join('; ') || 'none'),
  ].join('\n')
}

// The plan the running work reads, followed until its last step. isPaused: its chapter is over, the next not started
let active: { path: string; file: string; chapter: number; isPaused: boolean } | undefined
// What the user said since the last "ask" step was settled: such a step needs a real answer
let answers = 0
export const answered = (count = 1) => {
  answers += count
}
export const isCooking = () => active !== undefined && !active.isPaused

async function draw($: EngineInterface) {
  const now = active && (await open($, active.path))
  if (now) await update($, dish, () => ({ title: now.plan.title, map: tree(now.plan), chapters: now.plan.chapters, next: nextStep(now.plan)?.name ?? '' }))
}

// Reading its plan is how the work starts, in this session or a new one
export async function follow($: EngineInterface, input: unknown) {
  const file = ((input as { file_path?: string }).file_path ?? '').replaceAll('\\', '/')
  if (!/\/\.claude\/plans\/[^/]+\.md$/.test(file)) return
  for (const k of await kept($)) {
    const path = await absolute($, k.path)
    if (!path || inside(path, file) === undefined) continue
    const at = await open($, k.path)
    if (!at) return
    // Read again in the middle of the work: where it stands does not move
    if (active?.path !== k.path) {
      restart()
      const chapter = current(at.plan)
      active = { path: k.path, file: path, chapter: chapter < 0 ? at.plan.chapters.length : chapter, isPaused: false }
      answers = 0
    }
    await draw($)
  }
}

// The work goes on in another session, or this one turns to something else
export async function leave($: EngineInterface) {
  active = undefined
  await rest($)
}
// The project is over: its line leaves the box at the next message
export async function rest($: EngineInterface) {
  if (!active) await update($, dish, () => null)
}

// A sign to come back: a notification, and a short sound. On Linux the sound needs a player of the system
export async function call($: EngineInterface, title: string, text: string) {
  await $.ui.notify(text, { title }).catch(() => undefined)
  const file = $.plugin.root + '/sounds/ready.wav'
  const ran = await $.process.run(['sh', '-c', 'for p in pw-play paplay aplay; do command -v "$p" >/dev/null && exec "$p" "$1"; done; exit 1', 'sh', file], { timeoutMs: 3000 }).catch(() => undefined)
  if (ran?.exitCode !== 0) void $.audio.play({ asset: 'sounds/ready.wav' }).catch(() => undefined)
}

// Before Claude edits a file of the project
export async function protect($: EngineInterface, input: unknown) {
  const now = active && (await open($, active.path))
  const folder = now && (await absolute($, now.plan.meta.folder ?? '~'))
  // The plan itself may be the file to write back
  if (active && !now && isTest(((input as { file_path?: string }).file_path ?? '').replaceAll('\\', '/'))) return 'What was approved could not be read: ask the user before changing a test.'
  return folder ? guard($, folder, commitsOf(now.book), input, isStopping(now.plan) ? undefined : decided(now)) : undefined
}

type Ran = { isGreen: boolean; isDenied: boolean; text: string }
// What the engine answered to a command, not what anyone says about it
const outcome = (did: { deny?: string; isError?: boolean; text?: unknown; result?: unknown }): Ran => {
  const record = (did.result ?? {}) as { interrupted?: boolean; backgroundTaskId?: string; returnCodeInterpretation?: string }
  return {
    isGreen: did.deny === undefined && !did.isError && !record.interrupted && !record.backgroundTaskId && !record.returnCodeInterpretation,
    isDenied: did.deny !== undefined,
    text: String(did.deny ?? did.text ?? '').trim().slice(-1500),
  }
}
// In auto mode only the calls Claude writes may run. Then Claude runs the approved command, word for word, and the
// plugin reads what the engine answers. Undefined: asked for and not run yet. One run settles one call of `check`
const asked = new Map<string, Ran | undefined>()
// How often it was asked for without a run being seen
const tries = new Map<string, number>()
let stirs = 0
export const stirred = () => stirs
// since: `stirred()` when the command began. The code changed under it: the answer is about neither version
export const witness = (command: string, did: Parameters<typeof outcome>[0], since: number) => {
  if (!asked.has(command.trim())) return stir()
  tries.delete(command.trim())
  if (since === stirs) asked.set(command.trim(), outcome(did))
}
// Something else was done: what the commands answered is no longer about this code
export const stir = () => {
  stirs++
  for (const c of asked.keys()) asked.set(c, undefined)
}

// The `check` tool. The model says which step; the command is the one approved with the plan, run with the
// permissions of the session. Only this turns a step green.
type Call = { step?: string; note?: string; blocked?: string } & Facts
// One at a time: two calls in one message would each write back an old record
let queue: Promise<unknown> = Promise.resolve()
// signal: the user stopped the turn, and with it the command that runs
export async function check($: EngineInterface, input: Call, signal?: AbortSignal) {
  const mine = queue.then(() => checkNow($, input, signal))
  queue = mine.catch(() => undefined)
  return mine
}
async function checkNow($: EngineInterface, input: Call, signal?: AbortSignal) {
  if (!active) {
    const one = await here($, await unfinished($))
    if (!one) return 'No plan is running here: read the plan file first.'
    active = { path: one.k.path, file: (await absolute($, one.k.path)) ?? '', chapter: current(one.plan), isPaused: false }
  }
  // Running everything again after a chapter starts no new one
  if (input.step && input.step !== 'all' && parseInt(input.step) - 1 >= active.chapter) active.isPaused = false
  if (waiting && waiting.path === active.path && !waiting.isNew) waiting = undefined
  const { path } = active
  const book = await bookOf($, path)
  const now = await open($, path)
  if (!now) return 'The plan file is gone: ' + path
  const gone = lost(now.plan, book)
  if (gone.length > 0) return 'CHANGED: these approved steps are no longer in the plan: ' + gone.join('; ') + '. Put them back in the plan file, word for word, this one time. The user changes a plan with /cook.'
  if (book.folder !== now.plan.meta.folder) return 'CHANGED: the user approved the folder ' + book.folder + ', and the plan now says ' + now.plan.meta.folder + '. Put it back. The user changes a plan with /cook.'
  const facts = factsOf(input)
  if (input.decision) {
    book.decisions = [...(book.decisions ?? []), line(input.decision)]
    book.settled = book.settled?.filter(d => d !== line(input.decision ?? ''))
  }
  if (!input.step) {
    if (Object.keys(facts).length === 0 && !input.decision) return 'Give the number of a step, or "all".'
    book.facts = { ...book.facts, ...facts }
    await $.store.set('cook:' + path, book)
    const isIn = await $.fs.write(now.file, noted(now.text, facts, input.decision)).then(() => true, () => false)
    return 'Noted.' + (isIn || !input.decision ? '' : ' The plan file is closed: say this decision in your last message.')
  }
  // Kept first: the answer below may only ask for a command
  if (Object.keys(facts).length > 0 || input.decision) {
    book.facts = { ...book.facts, ...facts }
    await $.store.set('cook:' + path, book)
    await $.fs.write(now.file, noted(now.text, facts, input.decision)).catch(() => undefined)
  }
  const steps = numbered(now.plan)
  const isAll = input.step === 'all'
  const wanted = steps.filter(n => (isAll ? n.step.mark === 'x' : n.id === input.step))
  if (wanted.length === 0 && !isAll) return 'No step ' + input.step + '. Steps: ' + steps.map(n => n.id).join(', ')
  const out: string[] = []
  const folder = (await absolute($, now.plan.meta.folder ?? '~')) ?? ''
  const commit = await head($, folder)
  const seen: { isAgreed: boolean; stop?: string; agreed?: string[] } = isAll && wanted.length > 0 ? await review($, folder, commitsOf({ ...book, results: Object.fromEntries(wanted.flatMap(n => (book.results[n.key] ? [[n.key, book.results[n.key] as Result]] : []))) }), decided({ text: now.text, book })) : { isAgreed: false }
  if (seen.stop) return seen.stop
  if (seen.agreed) {
    book.settled = [...(book.settled ?? []), ...decided({ text: now.text, book }).filter(d => seen.agreed?.some(f => d.startsWith(f + ':')))]
    await $.store.set('cook:' + path, book)
  }
  // Four steps proved by one command run it once
  const ran = new Map<string, Ran>()
  const toRun: string[] = []
  const results: Record<string, Result> = {}
  let isBare = false
  for (const { id, key, step } of wanted) {
    const old = book.results[key] ?? { mark: ' ' as const, fails: 0, at: 0 }
    const approved = book.approved[key]
    const at = await $.clock.now()
    if (!approved) {
      if (input.blocked) results[key] = { ...old, mark: '!', at }
      out.push(input.blocked ? 'BLOCKED ' + id + ': not approved yet' : 'NOT APPROVED ' + id + ': this step came into the plan after Start, so its check may not run. Leave it there, call again with `blocked`, go on with the rest, and say in your last message that /cook will ask about it.')
    } else if (!same(approved, step)) {
      if (input.blocked) results[key] = { ...old, mark: '!', at }
      out.push(input.blocked ? 'BLOCKED ' + id + ': its check was changed after Start' : 'CHANGED ' + id + ': the check of this step is not the one the user approved, which was "' + approved.kind + ': ' + approved.check + '". Your change: put it back. Not yours: the user edited the plan, so leave it, call again with `blocked`, go on with the rest, and say in your last message that /cook will ask about it.')
    } else if (input.blocked) {
      if (approved.kind === 'check' && old.fails < 2 && (book.needs ?? 0) === 0) out.push('NOT YET ' + id + ': blocked needs two failed checks, this step has ' + old.fails + '.')
      else {
        results[key] = { ...old, mark: '!', at }
        out.push('BLOCKED ' + id + ': ' + input.blocked.slice(0, 200))
      }
    } else if (approved.kind !== 'check') {
      if (!input.note?.trim()) out.push('NOT YET ' + id + ': pass as `note` ' + (approved.kind === 'look' ? 'what you saw. Expected: ' : 'what the user answered to: ') + approved.check)
      else if (approved.kind === 'ask' && answers === 0) out.push('NOT YET ' + id + ': the user was not asked. Ask with AskUserQuestion: ' + approved.check)
      else {
        if (approved.kind === 'ask') answers--
        results[key] = { ...old, mark: '~', at }
        out.push('SEEN ' + id + ': ' + input.note.slice(0, 200))
      }
    } else {
      // Checks hold no ";", "|" or "||", so a folder that is gone fails the whole line
      const command = 'cd ' + shellPath(now.plan.meta.folder ?? '~') + ' && ' + approved.check
      const isAgain = ran.has(command)
      const run = ran.get(command) ?? asked.get(command) ?? outcome(await $.agent.call({ tool: 'Bash', input: { command, description: 'Check step ' + id + ': ' + step.name, timeout: 600_000 } }, { signal }))
      if (signal?.aborted) return 'Stopped by the user: nothing was recorded.'
      ran.set(command, run)
      // Not seen to run: ask again, and only after a third time call it a command that cannot run here
      if (run.isDenied && !asked.get(command) && (tries.get(command) ?? 0) < 2) {
        if (!isAgain) toRun.push(command)
        continue
      }
      // The first commit that passed stays the one its tests are compared with, also after a failure
      const base = seen.isAgreed ? commit : (old.commit ?? commit)
      results[key] = run.isGreen ? { mark: 'x', fails: 0, at, commit: base } : { mark: ' ', fails: run.isDenied ? 2 : old.fails + 1, at, commit: old.commit }
      if (run.isGreen && !base) isBare = true
      out.push((run.isGreen ? 'PASS ' : run.isDenied ? 'NOT RUN ' : 'FAIL ') + id + (isAgain ? ' (same command)' : ' $ ' + approved.check + '\n' + run.text))
    }
  }
  for (const c of ran.keys()) {
    asked.delete(c)
    if (!toRun.includes(c)) tries.delete(c)
  }
  if (toRun.length > 0) {
    // Half of "all" proves nothing: everything is settled in the call that follows
    for (const c of toRun) {
      asked.set(c, undefined)
      tries.set(c, (tries.get(c) ?? 0) + 1)
    }
    if (isAll) for (const [c, r] of ran) if (!r.isDenied) asked.set(c, r)
    return 'NOT RUN yet: this session lets only you run commands. Run ' + (toRun.length > 1 ? 'each of these' : 'this') + ' with the Bash tool, alone and word for word, in the foreground, then call this tool again with step "' + input.step + '". The plugin reads the result itself.\n\n' + toRun.join('\n')
  }
  // The checks took minutes: what was written meanwhile stays, and only these steps change
  const late = await bookOf($, path)
  Object.assign(late.results, results)
  if (isAll && wanted.every(n => results[n.key]?.mark === 'x')) late.allAt = await $.clock.now()
  await $.store.set('cook:' + path, late)
  const text = (await open($, path))?.text ?? now.text
  // Claude Code may keep us out of this file, after a refused edit of it for one. The record above is what counts, and
  // the map is drawn from it; only the boxes of the file stay behind
  const isIn = await $.fs.write(now.file, noted(boxes(text, recorded(parsePlan(text), late)), facts, input.decision)).then(() => true, () => false)
  if (!isIn) out.push('The result is kept, but the plan file could not be written: its boxes are behind, the map is right. Do not edit it.' + (input.decision ? ' Say the decision in your last message.' : ''))
  await draw($)
  if (isAll && wanted.length === 0) out.push('PASS all: no tested step yet.')
  if (isBare) out.push('No commit yet: the tests of this step are not protected against a later change. Commit, then check it again.')
  else if (out.some(o => o.startsWith('PASS')) && commit) {
    const tests = await loose($, folder)
    if (tests.length > 0) out.push('Not committed, so not protected against a later change: ' + tests.slice(0, 5).join(', ') + '. Commit them, then check this step again.')
  }
  const after = await open($, path)
  return out.join('\n\n') + '\n\nNext: ' + ((after && nextStep(after.plan)?.name) || (isAll ? 'nothing left, once the reviewers have been and their repairs are made.' : 'every step has its answer. What the goal asks after the last step comes now, then step "all"'))
}

// A turn of the work ended. A chapter just finished: the next one is offered, unless the user asked for no stops
export async function chapterOver($: EngineInterface): Promise<Ready | undefined> {
  if (!active) return undefined
  const now = await open($, active.path)
  if (!now || lost(now.plan, now.book).length > 0) return undefined
  const { path, chapter } = active
  const at = current(now.plan)
  const isSame = at === chapter || (at < 0 && chapter >= now.plan.chapters.length)
  // A word in between does not take the button away
  if (isSame) return active.isPaused ? readyFor($, path, now.text) : undefined
  // The last results came after the last run of everything
  const { allAt } = now.book
  const isProved = allAt !== undefined && !Object.values(now.book.results).some(r => r.mark === 'x' && r.at > allAt)
  // Every step has its answer, and the reviewers of the finished result are still at work: the news waits for "all"
  if (at < 0 && !isProved) return undefined
  active = { ...active, chapter: at }
  // Something that worked is broken again: that is work, not news
  if (at >= 0 && at < chapter) {
    active.isPaused = false
    return undefined
  }
  const hasStops = isStopping(now.plan)
  if (at >= 0 && !hasStops) return undefined
  const left = blocked(now.plan)
  const doubt = isProved ? '' : ' Its earlier checks were not run again.'
  await call($, now.plan.title, at >= 0 ? 'Chapter ' + at + ' is ready to taste.' + doubt : left.length > 0 ? 'Done, except what is blocked: ' + left.join('; ') + '. /cook goes on with it.' : 'Served. Everything on the map is done.')
  if (at < 0) {
    active = undefined
    restart()
    return undefined
  }
  active.isPaused = true
  return readyFor($, path, now.text)
}
