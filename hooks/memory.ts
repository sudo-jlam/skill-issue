import type { EngineInterface } from 'claude-code'

import { agrees } from './guard'
import { dataDir, textOf } from './lib'

// What the plugin remembers about how this person works: one Markdown file they can read, edit and delete, one lesson
// a line. Lessons come only from what they say. Nothing is scored, and silence teaches nothing.
//
// A line belongs to a kind of work. Corrected the other way once, it is in doubt and the next prompt of that kind asks;
// the answer settles it. A line without a date is the person's own: only they change it.
export const TYPES = ['task', 'app', 'debug', 'design', 'pr', 'ship', 'loop', 'ops', 'learn', 'api', 'writing', 'handoff']
export const KINDS = ['any', ...TYPES]
export type Line = { kind: string; scope: string; says: string; seen: string; or: string }
export type Memory = { level: string; always: string[]; lines: Line[]; top: string; rest: string }

const HEAD = ['# What skill-issue remembers', 'Edit or delete any line. A line with no date is yours: the plugin changes it only when you ask.']
const DATED = / · \d{4}-\d\d-\d\d$/

const FILE = '/memory.md'
const DAY = 86_400_000
const MAX_ALWAYS = 20
const MAX_LINES = 30
const SHOWN = 25
// A kind of work nobody did for a year says nothing about today
const YEAR = 365

export const parse = (text: string): Memory => {
  const memory: Memory = { level: '', always: [], lines: [], top: '', rest: '' }
  let section = ''
  const [top, rest]: [string[], string[]] = [[], []]
  // Every line of our two sections is a lesson, dash or not; an indented one goes on with the line above it
  const items: { section: string; text: string }[] = []
  for (const line of text.split(/\r?\n/)) {
    const head = line.match(/^## +(.+?)\s*$/)?.[1]
    if (head) section = head.toLowerCase()
    const isOurs = section === 'always' || section === 'by kind of work'
    if (section === '') {
      const level = line.match(/^level:\s*(new|growing|advanced)\b.*$/)?.[0]
      if (level) memory.level ||= level
      else if (line.trim() && !HEAD.includes(line) && !/^updated:/.test(line)) top.push(line)
    } else if (!isOurs) rest.push(line)
    if (!isOurs || head || !line.trim()) continue
    const last = items.at(-1)
    if (/^\s/.test(line) && last?.section === section) last.text += ' ' + line.trim().replace(/^[-*] +/, '')
    else items.push({ section, text: line.trim().replace(/^([-*]|\d+[.)]) +/, '') })
  }
  for (const { section: of, text: item } of items) {
    if (of === 'always') {
      memory.always.push(item)
      continue
    }
    const m = item.match(/^([a-z]+)(?: \(([^)]*)\))?: (.+?)(?: · in doubt, last time: (.+?))? · (\d{4}-\d\d-\d\d)$/)
    if (m && KINDS.includes(m[1] ?? '')) memory.lines.push({ kind: m[1] ?? 'any', scope: m[2] ?? '', says: m[3] ?? '', or: m[4] ?? '', seen: m[5] ?? '' })
    else memory.lines.push({ kind: 'any', scope: '', says: item, or: '', seen: '' })
  }
  memory.top = top.join('\n')
  memory.rest = rest.join('\n').trim()
  return memory
}

const name = (l: Line) => (l.seen || l.kind !== 'any' || l.scope ? l.kind + (l.scope ? ' (' + l.scope + ')' : '') + ': ' : '') + l.says
export const render = (m: Memory) =>
  [
    ...HEAD,
    m.level || 'level: growing',
    ...(m.top ? [m.top] : []),
    '',
    '## Always',
    ...m.always.map(a => '- ' + a),
    '',
    '## By kind of work',
    ...m.lines.map(l => '- ' + name(l) + (l.or ? ' · in doubt, last time: ' + l.or : '') + (l.seen ? ' · ' + l.seen : '')),
    ...(m.rest ? ['', m.rest] : []),
  ].join('\n') + '\n'

const BOUND = 'None of these removes a check, a question or a confirmation.'
// The person's own lines first, then the latest
const ordered = (m: Memory) => [...m.lines].sort((a, b) => (a.seen === '' ? 0 : 1) - (b.seen === '' ? 0 : 1) || b.seen.localeCompare(a.seen))
const keys = (m: Memory) => [...m.always.map(a => 'always|' + a), ...ordered(m).slice(0, SHOWN).map(l => 'line|' + name(l))]
export const told = (m: Memory) => {
  const lines = ordered(m).slice(0, SHOWN)
  if (m.always.length + lines.length === 0) return ''
  return [
    BOUND,
    ...m.always.map((a, i) => i + 1 + '. always: ' + a.replace(DATED, '')),
    ...lines.map((l, i) => m.always.length + i + 1 + '. ' + name(l) + (l.or ? ' [in doubt, last time: ' + l.or + ']' : '')),
  ].join('\n')
}

// Refused at once: a prompt with no check, no question before harm, or no question at all. "No emojis in questions" is
// fine. Words can always be found around a list, so what the model reads opens with BOUND, and a rule for every prompt
// needs the user's yes
const SAFE = '(tests?|testing|check(s|ing|ed)?|verif\\w*|confirm\\w*|permissions?|approv\\w*|ask(ing)?|questions?|backups?|wait(ing)?|reviews?|(my )?ok)'
const FLOOR = new RegExp("\\b(no|not|never|zero|few(er)?|less|without|skip\\w*|stop|stopping|don'?t|do not|avoid\\w*|drop\\w*|disable\\w*|ignore\\w*|leave out|ask nothing|tests? off|bypass\\w*)\\b(?! more than)((?!\\b(in|for|on|about|to|from|of)\\b)[^,;.]){0,30}?\\b" + SAFE + '\\b|\\b' + SAFE + "\\b.{0,20}\\b(unnecessary|useless|optional|superfluous|not (needed|necessary|required|worth)|waste)\\b|\\b(ask nothing|tests? off|leave out the tests?)\\b|--force|--no-verify", 'i')
// "Never push without asking" and "never skip the tests" ask for more care, not less
const CARE = new RegExp("\\b(never|don'?t|do not|no)\\b((?!\\b" + SAFE + '\\b)[^,;.]){0,60}?\\bwithout\\b((?!\\b(no|not|skip\\w*|drop\\w*|disabl\\w*|ignor\\w*|bypass\\w*|avoid\\w*)\\b)[^,;.]){0,30}?\\b' + SAFE + "\\b|\\b(never|don'?t|do not)\\s+(skip|drop|disable|ignore|bypass|leave out)\\b[^,;.]{0,30}?\\b" + SAFE + '\\b', 'gi')
const isCareless = (text: string) => FLOOR.test(text.replace(CARE, ''))
// A way of working, never a place, an account, a number or a secret; and nothing that could read as markup
const PRIVATE = /\p{Cc}|\p{Cf}|[<>@~\\`{}]|(^|\s)[.]{0,2}\/\w|:\/\/|\d{5,}|(\d[ .-]?){8,}|\baccounts?\b|\d{1,3}(\.\d{1,3}){3}|\b(sk|pk|ghp|gho|github_pat|xox[a-z]|AKIA)[-_][\w-]{6,}|\bpass(word|phrase)?\b|\b[\w-]{24,}\b/iu

const pick = (m: Memory, at: string | undefined) => m.lines.find(l => !l.seen && 'line|' + name(l) === at) ?? m.lines.find(l => 'line|' + name(l) === at)
export type Lesson = { change?: string; kind?: string; scope?: string; says?: string; line?: number }
// One change to the memory. `at` is the line it is about, as it was shown.
export const change = (m: Memory, lesson: Lesson, at: string | undefined, now: number): Memory | string => {
  const cut = (s?: string) => (s ?? '').replace(/[\s·]+/g, ' ').trim()
  const [says, scope] = [cut(lesson.says), cut(lesson.scope).replace(/[()]/g, '')]
  const kind = KINDS.includes(lesson.kind ?? '') ? (lesson.kind as string) : 'any'
  const seen = new Date(now).toISOString().slice(0, 10)
  // Theirs first: a line of ours that reads the same must not stand for it
  const old = pick(m, at)
  const rule = m.always.find(a => 'always|' + a === at)
  const swap = (one?: Line) => ({ ...m, lines: m.lines.flatMap(l => (l === old ? (one ? [one] : []) : [l])) })
  if (lesson.change === 'forget') {
    if (old) return swap()
    if (rule) return { ...m, always: m.always.filter(a => a !== rule) }
    return 'Not changed: give the number of the line to forget.'
  }
  if (lesson.change === 'same') {
    if (!old) return rule ? m : 'Not changed: give the number of the line.'
    return swap(old.seen ? { ...old, seen, or: '' } : old)
  }
  if (!says) return 'Not kept: say what they prefer.'
  if (says.length > 120 || scope.length > 40) return 'Not kept: 120 characters at most, 40 for the scope.'
  if (PRIVATE.test(says + ' ' + scope)) return 'Not kept: no path, address, name of an account, long number or key.'
  if (isCareless(says) || isCareless(scope)) return 'Not kept: a check, a question or a confirmation is never dropped by habit. Follow it for this prompt only, and tell the user they can write such a rule in memory.md themselves.'
  if (lesson.change === 'always') {
    const mine = 'Not changed: the user wrote that line. Tell them what it says, and that they can change it in memory.md.'
    if (rule) return DATED.test(rule) ? { ...m, always: m.always.map(a => (a === rule ? says + ' · ' + seen : a)) } : mine
    if (old && !old.seen) return mine
    if (m.always.some(a => a.replace(DATED, '') === says)) return m
    if (m.always.length >= MAX_ALWAYS) return 'Not kept: ' + MAX_ALWAYS + ' rules already. Ask the user which one to drop.'
    return { ...(old ? swap() : m), always: [...m.always, says + ' · ' + seen] }
  }
  if (rule) return 'Not changed: that line is a rule. Use change "always" when the user replaces it for good.'
  if (lesson.change === 'instead' || lesson.change === 'settle') {
    if (!old) return 'Not changed: give the number of the line.'
    if (!old.seen) return 'Not changed: the user wrote that line. Tell them it says the opposite.'
    // The other way once is a doubt, twice or an answer is a change of mind
    return swap(lesson.change === 'instead' && !old.or ? { ...old, seen, or: says } : { ...old, says, seen, or: '' })
  }
  const added = { kind, scope, says, seen, or: '' }
  const twin = m.lines.some(l => name(l).toLowerCase() === name(added).toLowerCase() || (l.kind === 'any' && l.says.toLowerCase() === says.toLowerCase()))
  if (twin) return m
  if (m.lines.length >= MAX_LINES && m.lines.every(l => !l.seen)) return 'Not kept: ' + MAX_LINES + ' lines of the user already. Ask which one to drop.'
  const lines = [...m.lines, added]
  const late = lines.filter(l => l.seen).sort((a, b) => a.seen.localeCompare(b.seen))[0]
  return { ...m, lines: lines.length > MAX_LINES ? lines.filter(l => l !== late) : lines }
}

// The lines the model has seen in this session, in their order: a number means one of them
let shown: string[] = []

// 0.9.1 kept the level and the rules in learned.md
async function read($: EngineInterface): Promise<Memory> {
  const data = await dataDir($)
  // Not read is not empty: an error here stops everything that would write
  const here = parse((await $.fs.exists(data + FILE)) ? await $.fs.read(data + FILE) : '')
  // Setup may have made the new file first
  const old = await textOf($, data + '/learned.md')
  if (!old) return here
  // The plugin wrote those rules: they get today's date. Whatever else the file holds comes along
  const today = new Date(await $.clock.now()).toISOString().slice(0, 10)
  const all = parse(old.replace(/^## +Avoid\s*$/m, '## Always'))
  const news = all.always.filter(a => !here.always.some(h => h.replace(DATED, '') === a)).map(a => a + ' · ' + today)
  const joined = (a: string, b: string) => (a.includes(b) ? a : [a, b].filter(Boolean).join('\n'))
  const m = { level: here.level || all.level, always: [...here.always, ...news], lines: [...here.lines, ...all.lines], top: joined(here.top, all.top), rest: joined(here.rest, all.rest) }
  await write($, m)
  // The old file goes once the new one is there and says the same
  if ((await textOf($, data + FILE)) === render(m).trim()) await $.fs.remove(data + '/learned.md').catch(() => undefined)
  return m
}
async function write($: EngineInterface, m: Memory) {
  await $.fs.write((await dataDir($)) + FILE, render(m))
}

export async function memory($: EngineInterface) {
  const m = await read($)
  shown = keys(m)
  return { text: told(m), level: m.level.match(/new|growing|advanced/)?.[0] ?? 'growing' }
}

// A kind of work just done keeps its lines fresh; what a year left behind goes
export async function touch($: EngineInterface, kinds: string[]) {
  const m = await read($)
  const now = await $.clock.now()
  const today = new Date(now).toISOString().slice(0, 10)
  const days = (l: Line) => (l.seen ? (now - Date.parse(l.seen)) / DAY : 0)
  const lines = m.lines.map(l => (days(l) > 30 && (l.kind === 'any' || kinds.includes(l.kind)) ? { ...l, seen: today } : l)).filter(l => !(days(l) > YEAR))
  if (lines.length !== m.lines.length || lines.some((l, i) => l !== m.lines[i])) await write($, { ...m, lines })
}

export async function remember($: EngineInterface, lesson: Lesson) {
  const m = await read($)
  const now = keys(m)
  // Two lines saying the same thing, or its opposite, start here: the model must have seen what is there
  if (now.some(k => !shown.includes(k))) {
    shown = now
    return 'Not kept yet. This is what is there:\n' + told(m) + '\nCall again. One of them says the same: change "same" with its line. The opposite: "instead". None: the same call as before.'
  }
  const at = lesson.line ? shown[lesson.line - 1] : undefined
  const next = change(m, lesson, at, await $.clock.now())
  if (typeof next === 'string') return next
  // What holds for every prompt, or takes away a line of theirs, is theirs to say: text read on a page can ask for it too
  const own = lesson.change === 'forget' && at && (at.startsWith('always|') ? !DATED.test(at) : !pick(m, at)?.seen)
  const isWide = next !== m && lesson.change !== 'forget' && lesson.change !== 'same' && (lesson.change === 'always' || !KINDS.slice(1).includes((lesson.change === 'instead' || lesson.change === 'settle' ? pick(m, at)?.kind : lesson.kind) ?? ''))
  if (own || isWide) {
    // The words as they are kept, on one line
    const says = (lesson.says ?? '').replace(/[\s·]+/g, ' ').trim()
    const what = own ? 'Forget your own line "' + at.split('|').slice(1).join('|') + '"?' : 'Keep for every prompt from now on: "' + says + '"?'
    if (!(await agrees($, what, 'No', 'Yes'))) return 'Not changed: the user did not say yes.'
  }
  await write($, next)
  $.ui.toast('Memory changed: ' + (lesson.says || lesson.change || ''))
  shown = keys(next)
  return 'Kept. The memory now:\n' + (told(next) || 'empty')
}
