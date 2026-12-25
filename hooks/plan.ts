// /cook's plan is one Markdown file a person can read. Its boxes are for that person: the map is drawn from what this
// plugin recorded when it ran the checks, so a box ticked by the model alone shows as open.
// x: its command passed here · ~: seen or chosen, nothing to run · !: blocked
export type Step = { mark: ' ' | 'x' | '~' | '!'; name: string; kind: 'check' | 'look' | 'ask'; check: string }
// risk: what a hidden mistake would cost here, in the planner's words; such a chapter gets a second pair of eyes
export type Chapter = { name: string; steps: Step[]; risk?: string }
export type Plan = { title: string; meta: Record<string, string>; needs: string[]; told: Record<string, number>; chapters: Chapter[]; strays: number }
// What is made decides what is asked, how it is built and how it is judged: a file of skills/cook/craft each
export const KINDS = ['game', 'site', 'app', 'feature', 'audit', 'other']

// How a step looks, everywhere it is drawn
export const MARKS = { x: { sign: '✓', tone: 'done' }, '~': { sign: '◆', tone: 'done' }, '!': { sign: '!', tone: 'blocked' }, ' ': { sign: '○', tone: 'todo' } } as const
export const NOW = '◉'

export const parsePlan = (text: string): Plan => {
  const plan: Plan = { title: '', meta: {}, needs: [], told: {}, chapters: [], strays: 0 }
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
    if (/^- \S/.test(line)) plan.told[section] = (plan.told[section] ?? 0) + 1
    const risk = section === 'chapters' && line.match(/^risk:\s*(.+?)\s*$/)?.[1]
    const chapter = plan.chapters.at(-1)
    if (risk && chapter) chapter.risk = risk
    const step = section === 'chapters' && line.match(/^- \[([ xX~!])\] (.+)$/)
    if (step && !chapter) plan.strays++
    if (step && chapter) {
      const m = (step[2] ?? '').match(/^(.*?)\s*\|\s*(check|look|ask):\s*(.*)$/)
      chapter.steps.push({ mark: (step[1] ?? ' ').toLowerCase() as Step['mark'], name: (m?.[1] ?? step[2] ?? '').trim(), kind: (m?.[2] ?? 'check') as Step['kind'], check: (m?.[3] ?? '').replace(/^`(.*)`$/, '$1').trim() })
    }
  }
  return plan
}

// The number is for people and moves when a step is added; the key does not
export const numbered = (plan: Plan) => plan.chapters.flatMap((c, i) => c.steps.map((step, j) => ({ id: i + 1 + '.' + (j + 1), key: c.name + ' › ' + step.name, step })))
const twins = (keys: string[]) => [...new Set(keys.filter((k, i) => keys.indexOf(k) !== i))]

// Outside quotes: a pipe, ";", "||" or "&" lets the last part answer for the whole
const hides = (check: string) => /^\s*(true|:|echo\b.*|exit 0)\s*$/.test(check) || /[|;]|(^|[^&])&([^&]|$)/.test(check.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 'q').replace(/\d?>&\d|&>/g, ' '))

// What the model has to fix before a plan is shown; empty when it is fine
export const problems = (plan: Plan) => {
  const steps = plan.chapters.flatMap(c => c.steps)
  return [
    plan.title ? '' : 'no "# title"',
    /^(~|\/|[a-zA-Z]:\/)/.test(plan.meta.folder ?? '') && !plan.meta.folder?.includes('..') ? '' : '"folder:" must start with ~ or /, or C:/ on Windows',
    plan.chapters.length >= 1 && plan.chapters.length <= 6 ? '' : '1 to 6 "### " chapters under "## Chapters", not ' + plan.chapters.length,
    steps.length <= 24 ? '' : '24 steps at most, not ' + steps.length,
    plan.strays > 0 ? plan.strays + ' step(s) stand before the first "### " chapter' : '',
    // A step is known by its chapter and its name
    ...twins(numbered(plan).map(n => n.key)).map(k => 'two steps are called "' + k + '": give each its own name'),
    ...plan.chapters.filter(c => c.steps.length === 0).map(c => 'chapter "' + c.name + '" has no step'),
    // What the user is asked to allow must read as it is
    ...[plan.meta.folder ?? '', ...plan.chapters.map(c => c.name), ...steps.flatMap(s => [s.name, s.check])].filter(t => /\p{Cc}|\p{Cf}/u.test(t)).map(t => 'hidden characters in "' + t.replace(/\p{Cc}|\p{Cf}/gu, '') + '"'),
    ...steps.filter(s => s.check.length > 300).map(s => 'the check of "' + s.name + '" is over 300 characters: put it in a script or a test'),
    ...steps.filter(s => !s.check).map(s => 'step "' + s.name + '" has no "| check: command", "| look: what to see" or "| ask: question"'),
    // A pipe or "|| true" answers with the exit code of its last part
    ...steps.filter(s => s.kind === 'check' && hides(s.check)).map(s => 'the check of "' + s.name + '" can hide a failure (a pipe, "||", ";" or "&"): give a command that fails when the step fails'),
    ...steps.filter(s => s.name.length > 70).map(s => 'step name over 70 characters: "' + s.name.slice(0, 40) + '…"'),
  ].filter(Boolean)
}

// What the builder and the reviewer, who never saw the conversation, would miss. Asked of a new plan only
export const gaps = (plan: Plan) => {
  const kind = plan.meta.kind ?? ''
  const has = (section: string, least: number) => (plan.told[section] ?? 0) >= least
  const hasScreen = ['game', 'site', 'app'].includes(kind)
  return [
    KINDS.includes(kind) ? '' : '"kind:" must be one of ' + KINDS.join(', '),
    has('what you said', 1) ? '' : 'no "## What you said": one line for each answer of the user, in their words',
    !hasScreen || has('look', 4) ? '' : '"## Look" needs at least 4 lines: reference, colours as values, typefaces by name, movement, the detail people remember',
    kind === 'audit' || has('good when', 3) ? '' : '"## Good when" needs at least 3 sentences someone can judge by using the result',
    !hasScreen || plan.chapters.some(c => c.steps.some(s => s.kind === 'look')) ? '' : 'no "look:" step: a result with a screen is also judged by eye',
  ].filter(Boolean)
}

export const isOver = (c: Chapter) => c.steps.every(s => s.mark !== ' ')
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
    shown.forEach((s, j) => out.push((isLast ? '   ' : '│  ') + (j === shown.length - 1 ? '└─ ' : '├─ ') + (s === next && !isNew ? NOW : MARKS[s.mark].sign) + ' ' + s.name))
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
      const tone = j === next ? 'now' : MARKS[s.mark].tone
      if (j > 0) out.push({ text: tone === 'todo' ? '──' : '━━', tone: tone === 'blocked' ? 'todo' : tone })
      out.push({ text: j === next ? NOW : MARKS[s.mark].sign, tone })
    })
  })
  out.push({ text: '   ' + count(chapters.flatMap(c => c.steps)), tone: 'now' })
  return out
}

// Someone tries to break a chapter where a hidden mistake is dear. The finished result gets its own review, always
export const risky = (plan: Plan, from: number, to: number) => plan.chapters.flatMap((c, i) => (i >= from && i <= to && c.risk ? [{ at: i, why: c.risk }] : []))

// The prompt is the plugin's own text: what changes from one project to the next is in the plan, and how work of its
// kind is done well comes from the `craft` tool
export const goal = (plan: Plan, path: string, hasStops: boolean) => {
  const at = Math.max(0, current(plan))
  const last = hasStops ? at : plan.chapters.length - 1
  const isEnd = last === plan.chapters.length - 1
  const todo = plan.chapters.slice(at, last + 1).flatMap(c => c.steps).filter(s => s.mark === ' ').length
  const isFresh = plan.chapters.every(c => c.steps.every(s => s.mark === ' '))
  const scope = hasStops ? 'chapter ' + (at + 1) + ' ("' + (plan.chapters[at]?.name ?? '') + '")' : 'every chapter'
  const folder = plan.meta.folder ?? '~'
  const kind = KINDS.includes(plan.meta.kind ?? '') ? plan.meta.kind : 'other'
  const dear = risky(plan, at, last)
  return [
    '/goal Every step of ' + scope + ' in ' + path + ' was answered PASS, SEEN or BLOCKED by mcp__skill-issue__check in this conversation or before it, ' + (isEnd ? 'new subagents that did not build it used the finished result, twice, and what they found is repaired or named with the reason, ' : '') + 'and the last call of that tool, with step "all", failed nothing. Or stop after ' + (todo * 4 + (isEnd ? 16 : 4)) + ' turns, or as soon as only an answer from the user can move it on.',
    '',
    'Read the whole plan, then call `mcp__skill-issue__craft` with kind "' + kind + '" and part "build". "What you said" and "Look" come before your own taste, and "Good when" is how the result is judged. The project is in ' + folder + '; create the folder if it is missing.' + (isFresh ? '' : ' Part of it is done: call `mcp__skill-issue__check` with step "all", and look at `git status`, before you go on.'),
    '',
    '- The user expects work they would be proud to show, and is not there to help. A mode of this session that wants the smallest version is about the code, never about what they get.',
    '- Work on ' + scope + (hasStops ? ' only, and leave the later ones for the user to start.' : ', without stopping between two.') + ' Take the first open step, build it, commit, then call `mcp__skill-issue__check` with its number ("' + (at + 1) + '.1"). The tool runs the check the user approved and ticks the plan. Never tick a box or change a check yourself.',
    '- For a "look" step, open the real result, compare it with "Look", repair what is weak, and pass what you saw as `note`. For an "ask" step, ask with AskUserQuestion and pass the answer.',
    ...(dear.length > 0 ? ['- After ' + dear.map(d => 'chapter ' + (d.at + 1) + ' (risk: ' + d.why + ')').join(', ') + ', start one new subagent for each: "Call mcp__skill-issue__craft with kind ' + kind + ' and part break, and follow it", with the plan, the chapter, the folder and the commit the chapter started from. Run what it reports yourself: what really fails gets a test and a repair.'] : []),
    ...(isEnd ? ['- When the last step is done, start a new subagent with only this: "Call mcp__skill-issue__craft with kind ' + kind + ' and part review, and follow it. Plan: ' + path + '. Folder: ' + folder + '", and none of your opinion. Make its repairs, what changes the impression most first, unless one goes against the plan. Then a second new subagent, the same way, with the list of the first one to verify, and repair again.'] : []),
    '- Last, call the check tool with step "all": it runs every passed check again. Repair what broke.',
    '- Work on a branch, not on main, and give its name to the tool as `branch`. The plan file is the plugin\'s: never edit it yourself.',
    '- Never weaken, skip or delete a check or a test to make it pass. After two failures for the same reason, try another way once, then call the tool with `blocked` and one line saying why, and go on with what does not depend on it. Something under Needs is missing: do the rest first, then ask once.',
    '- Ask before you push, publish, deploy, pay, send, install outside the project, or delete anything you did not create. Never show or commit a secret.',
    '- What the plan does not settle: take what fits "What you said" best and can be undone, and give it to the tool as `decision`, with its reason, in one line.',
    '- With the last step of a chapter give the tool `start` (one command that opens the result from nothing), `try` (one thing to try now) and, when there is a screen, `shot`: a real screenshot saved as ' + path.replace(/\.md$/, '') + '-' + (last + 1) + '.png. Stop every server and watcher you started before your last message.',
    '',
    'Your last message is for someone who was away: 15 lines at most. How to open it, three short things to try now, the screenshot as a link, then what is blocked, left out or was not checked, and what to do about it. Plain words, nothing about how it was built or reviewed, no file list. Everything the user reads is in the language of the plan.',
  ].join('\n')
}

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

// Nothing left but what is blocked: these steps are the work again
export const reopened = (plan: Plan): Plan =>
  current(plan) >= 0 ? plan : { ...plan, chapters: plan.chapters.map(c => ({ ...c, steps: c.steps.map(s => (s.mark === '!' ? { ...s, mark: ' ' as const } : s)) })) }
export const blocked = (plan: Plan) => plan.chapters.flatMap(c => c.steps.filter(s => s.mark === '!').map(s => s.name))

// What the work learned about itself, written where the person reads it
const FACTS = ['branch', 'start', 'try', 'shot'] as const
export type Facts = Partial<Record<(typeof FACTS)[number] | 'decision', string>>
export const line = (s: string | undefined) => (s ?? '').replace(/\p{Cc}|\p{Cf}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 300)
export const factsOf = (input: Facts): Record<string, string> => Object.fromEntries(FACTS.map(k => [k, line(input[k])]).filter(([, v]) => v))
export const decisions = (text: string) => (text.match(/^## Decisions[ \t]*$([\s\S]*?)(?=^## |$(?![\s\S]))/im)?.[1] ?? '').split('\n').flatMap(l => l.match(/^- (.+)$/)?.[1] ?? [])
export const noted = (text: string, facts: Record<string, string>, decision?: string) => {
  let out = text
  for (const [k, v] of Object.entries(facts)) out = new RegExp('^' + k + ':.*$', 'm').test(out) ? out.replace(new RegExp('^' + k + ':.*$', 'm'), () => k + ': ' + v) : out.replace(/^(# .*)$/m, m => m + '\n' + k + ': ' + v)
  const added = line(decision)
  if (!added || out.includes('- ' + added)) return out
  return /^## Decisions[ \t]*$/im.test(out) ? out.replace(/^## Decisions[ \t]*$/im, () => '## Decisions\n- ' + added) : out.replace(/^## Chapters[ \t]*$/im, m => '## Decisions\n- ' + added + '\n\n' + m)
}
