import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Bar, Dish, Ready, Run } from '../types'
import { TARGETS, context, flags, load, shown } from './context'
import type { Mode } from './context'
import { answered, call, chapterOver, check, follow, forget, fresh, isCooking, isPending, isWaiting, keep, protect, rest, resume, served, stir, stirred, witness } from './cook'
import { isOurs } from './guard'
import { PARTS, craft } from './craft'
import { KINDS as WORK, MARKS, NOW, dots } from './plan'
import { boosted, buttons, ended, isAlone, isFilled, offer, offerCook, running, started, stepped, submitted, worked } from './deliver'
import { UNAVAILABLE, trusted } from './owners'
import { KINDS, TYPES, remember } from './memory'
import type { Lesson } from './memory'

const SEARCH = 'mcp__skill-issue__search'
const LOAD = 'mcp__skill-issue__load'
const PLAN = 'mcp__skill-issue__plan'
const CHECK = 'mcp__skill-issue__check'
const CRAFT = 'mcp__skill-issue__craft'
const REMEMBER = 'mcp__skill-issue__remember'
const MAP = 'skill-issue-map'
// These change no file of a project
// What no keyword looks like: a path, an address, a host name, a key
const PRIVATE = /[@~\\:]|(^|\s)\/|\/\S*[/.]|[^\s/]{5,}\/|\/[^\s/]{5,}|\d+(\.\d+){3}|[\w-]+(\.[\w-]+){2,}|\.(com|org|net|fr|de|eu|local|lan|internal|corp|home)\b|\b(sk|pk|ghp|gho|xox[a-z]|key|token)[-_]\S{6,}|\S{25,}|(?=\S*\d)(?=\S*[a-z])\S{20,}/
const QUIET = /^(Read|Grep|Glob|LS|WebFetch|WebSearch|ToolSearch|AskUserQuestion|Skill|TodoWrite|searchTools|describeTool|Poll|Task(Create|Update|Get|List|Output)|mcp__skill-issue__\w+)$/

// Our Vercel function in backend/: it searches skills.sh and keeps skills that failed no audit.
export const SEARCH_URL = 'https://skill-issue-search.vercel.app/api/search'
const DAY = 86_400_000
const KEPT = 50
export { UNAVAILABLE }

// A gag after the real facts, like a game's loading screen.
export const GAGS = [
  'collecting skill points',
  'patching skill issues',
  'git gud-ing the prompt',
  'removing ALL CAPS',
  'deleting "think step by step"',
  'farming context',
  'nerfing vague words',
  'equipping the right skill',
  'speedrunning the questions',
  'rolling for context',
  'blaming the prompt, not the model',
  'making no mistakes',
  'touching grass (later)',
  'respawning the intern',
  'reading the docs so you do not have to',
  'turning "fix it" into a spec',
  'asking the right question once',
  'cutting the fluff',
  'adding a done check',
  'naming files, not vibes',
  'unlocking the next skill tree',
  'loading tokens wisely',
  'saying no to a 2,000-word prompt',
  'finding the one skill that fits',
  'translating vibes into steps',
  'leaving folklore out',
  'checking the account twice',
  'writing what a stranger needs',
  'avoiding two skills that clash',
  'trading tokens for answers',
]
// Rare, so they stay funny: about one run in four, at one step of it, and none twice before all have been seen
let gag = { text: '', step: 0 }
async function drawGag($: EngineInterface) {
  gag = { text: '', step: 0 }
  if (Math.random() >= 0.25) return
  const kept = (await $.store.get('gags').catch(() => undefined)) as number[] | undefined
  const left = Array.isArray(kept) && kept.length > 0 ? kept.filter(i => GAGS[i]) : GAGS.map((_, i) => i)
  const i = left[Math.floor(Math.random() * left.length)] ?? 0
  gag = { text: GAGS[i] ?? '', step: 1 + Math.floor(Math.random() * 3) }
  await $.store.set('gags', left.filter(x => x !== i)).catch(() => undefined)
}

// The band's state: the step shown, how far the link into it has filled, and what this run did.
export const bar = atom({ plugin: 'skill-issue', key: 'bar' } as const, null as Bar | null)
const fill = atom({ plugin: 'skill-issue', key: 'fill' } as const, 1)
const run = atom({ plugin: 'skill-issue', key: 'run' } as const, { questions: 0 } as Run)
// The same value as in deliver.ts: a file reads an atom through its own const
const ready = atom({ plugin: 'skill-issue', key: 'ready' } as const, null as Ready | null)

const dish = atom({ plugin: 'skill-issue', key: 'dish' } as const, null as Dish | null)
const view = atom({ plugin: 'skill-issue', key: 'view' } as const, 'columns' as 'columns' | 'tree')
const TONES = { done: 'success', now: 'claude', blocked: 'warning', todo: undefined } as const

// The track: one dot per step on a line, the link into the current step filled by `fill`.
export const track = (step: number, total: number, fill: number) => {
  const all = Math.min(Math.max(1, Math.round(total) || 1), 9)
  const n = Math.min(Math.max(1, Math.round(step) || 1), all)
  const SEG = 3
  const parts: { text: string; isLit: boolean; isNow: boolean }[] = []
  for (let i = 1; i <= all; i++) {
    parts.push({ text: i < n ? '✓' : i === n ? '●' : '○', isLit: i <= n, isNow: i === n })
    if (i === all) break
    const lit = i < n - 1 ? SEG : i === n - 1 ? Math.round(Math.min(1, Math.max(0, fill)) * SEG) : 0
    parts.push({ text: '━'.repeat(lit), isLit: true, isNow: false }, { text: '─'.repeat(SEG - lit), isLit: false, isNow: false })
  }
  return { n, all, parts }
}

// The facts line: only what this run really did, so nothing costs the model a token.
export const facts = (r: Run) =>
  [
    r.target ?? '',
    r.files ? r.files + (r.files === 1 ? ' file read' : ' files read') : '',
    r.skills === undefined ? '' : r.skills < 0 ? 'catalog only' : r.skills + (r.skills === 1 ? ' skill' : ' skills') + ' on skills.sh',
    r.questions > 0 ? r.questions + (r.questions === 1 ? ' question' : ' questions') : '',
  ]
    .filter(Boolean)
    .join(' · ')

// What each step of /prompt does, said first on line 2, so the band explains the wait
const DOING: Record<string, string> = {
  context: 'reading your profile and notes',
  quick: 'reading your profile, no questions',
  questions: 'asking what is unclear',
  draft: 'writing the prompt',
}
export const doing = (label: string) => DOING[label.trim().toLowerCase()] ?? ''

// The skills this run used: the first one named, the rest counted ("grilling +2"). A plugin prefix is dropped.
export type Seg = { text: string; tone: 'accent' | 'dim' | 'gag' }
export const short = (name: string) => {
  const n = name.split(':').pop() || name
  return n.length > 14 ? n.slice(0, 13) + '…' : n
}
export const usedSegs = (used: string[]): Seg[] =>
  used.length === 0 ? [] : [{ text: short(used[0] ?? ''), tone: 'accent' }, ...(used.length > 1 ? [{ text: ' +' + (used.length - 1), tone: 'dim' as const }] : [])]

// Line 2: facts, skills used, gag. When the width is short the gag goes first, then the facts are cut with an ellipsis.
export const lineTwo = (info: string, used: string[], gag: string, width: number): Seg[] => {
  const room = Math.max(10, width - 3)
  const sep: Seg = { text: ' · ', tone: 'dim' }
  const join = (groups: Seg[][]) => groups.filter(g => g.length > 0).flatMap((g, i) => (i === 0 ? g : [sep, ...g]))
  const size = (segs: Seg[]) => segs.reduce((a, s) => a + s.text.length, 0)
  const facts: Seg[] = info ? [{ text: info, tone: 'dim' }] : []
  const sk = usedSegs(used)
  for (const line of [join([facts, sk, gag ? [{ text: gag + '…', tone: 'gag' }] : []]), join([facts, sk])]) {
    if (2 + size(line) <= room) return [{ text: '  ', tone: 'dim' }, ...line]
  }
  const left = room - 2 - size(sk) - (sk.length > 0 ? sep.text.length : 0)
  return [{ text: '  ', tone: 'dim' }, ...join([[{ text: left > 1 ? info.slice(0, left - 1) + '…' : '', tone: 'dim' }], sk])]
}

// The re-attached skills without /prompt and /cook, which are done once its turn ends; setup and skills go on over several. Null when no other is left
export const withoutOurs = (text: string) => {
  const [head = '', ...skills] = text.split(/^(?=### Skill: )/m)
  const kept = skills.filter(s => !/^### Skill: skill-issue:(prompt|cook)\n/.test(s))
  return kept.length > 0 ? head + kept.join('') : null
}

// The skill's text for this run: the flag taken out, the Questions setting it stands for, and for -q the quick steps in
// place of steps 1 to 3. The last heading is ours: a request can hold the same words.
export const shaped = (text: string, mode: Mode, request: string, quick: string) => {
  const out = text.replace(/Request: [\s\S]*?(?=\n\nIf the request is empty)/, () => 'Request: ' + request)
  if (!mode) return out
  const at = out.lastIndexOf('\n## Settings\n')
  const asked = mode === 'full' ? 'always (asked for with --full: ask even when the request looks complete)' : 'none (asked for with -q)'
  const set = at < 0 ? out + '\n\n- Questions: ' + asked : out.slice(0, at) + out.slice(at).replace(/^- Questions: .*$/m, () => '- Questions: ' + asked)
  if (mode === 'full') return set
  const from = set.lastIndexOf('\n## 1. Context\n')
  const to = set.lastIndexOf('\n## 4. Deliver\n')
  return from < 0 || to < from ? set + '\n\n' + quick : set.slice(0, from) + '\n' + quick.trim() + '\n' + set.slice(to)
}

const NAMES: Record<string, string> = { 'claude-code': 'Claude Code', 'claude-api': 'Claude API', 'claude-chat': 'claude.ai', openai: 'OpenAI', codex: 'Codex', gemini: 'Gemini' }

let filling: Timer | undefined
// What the flag of the running /prompt asks for
let mode: Mode

// /prompt runs on Sonnet, which reads the whole conversation again at full price. Past about this many tokens the
// session's own model, whose cache is warm, costs less (docs/evals.md). It is the model of the last step before the run.
const LONG = 100_000
let warm: string | undefined
let stay: string | undefined

// Which model this run uses: the session's own when its long conversation is cached
async function settle($: EngineInterface) {
  const usage = await $.session.usage().catch(() => undefined)
  // Haiku writes worse prompts (docs/evals.md), so its long sessions still switch to Sonnet
  stay = !/haiku/i.test(warm ?? '') && usage?.promptCache?.isWarm && (usage.context.tokens ?? 0) > LONG ? warm : undefined
}

// A skill the run used, keyed by its bare name, so two calls name it once
async function useSkill($: EngineInterface, skill: unknown) {
  const name = String(skill ?? '').split(':').pop()?.slice(0, 60) ?? ''
  if (name) await update($, run, r => ({ ...r, used: (r.used ?? []).includes(name) ? r.used : [...(r.used ?? []), name] }))
}

// The link into a new step fills in 4 frames (about 240 ms, ease-out), then the band stays still.
async function show($: EngineInterface, step: number, label: string) {
  if ((await read($, bar))?.step === step) return
  await update($, bar, () => ({ step, total: mode === 'quick' ? 2 : 3, label }))
  filling?.cancel()
  let f = 0
  await update($, fill, () => 0)
  filling = $.clock.every(60, async () => {
    f += 1
    await update($, fill, () => 1 - Math.pow(1 - Math.min(1, f / 4), 3))
    if (f >= 4) filling?.cancel()
  })
}

// How many skills a search answer holds; -1 when the search fell back to the catalog.
async function noteSearch($: EngineInterface, text: string) {
  const count = text === UNAVAILABLE ? -1 : (text.match(/"id":/g) ?? []).length
  await update($, run, r => ({ ...r, skills: count }))
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    const out = await next(e)
    await $.tool.register({
      name: 'load',
      description: 'skill-issue:prompt and skill-issue:cook only: the type files, the target file and the skills that serve the needs of one prompt, in one call.',
      inputSchema: {
        type: 'object',
        properties: {
          types: { type: 'array', items: { type: 'string', enum: TYPES }, minItems: 1, maxItems: 2 },
          target: { type: 'string', enum: TARGETS },
          needs: { type: 'array', items: { type: 'string', maxLength: 80 }, maxItems: 3, description: 'The needs of the request, each the exact name of a line of the needs part. Empty when a skill would add nothing, which is common' },
        },
        required: ['types', 'target', 'needs'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
      name: 'plan',
      description: 'skill-issue:cook only: checks the plan of a project, keeps it for the Start button and answers the map to show. Without `text`: where the last unfinished project stands, or the one called `project`.',
      inputSchema: { type: 'object', properties: { text: { type: 'string', minLength: 20, maxLength: 20000, description: 'The whole plan file, in the format of the cook skill' }, project: { type: 'string', maxLength: 60, description: 'The name of an unfinished project' } } },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
      name: 'craft',
      description: 'The work of /cook only: how one kind of work is done well. ask: what to ask the user and how to plan it. build: how to build it and how it should look. review: how to judge the finished result. break: how to look for what fails.',
      inputSchema: { type: 'object', properties: { kind: { type: 'string', enum: WORK }, part: { type: 'string', enum: PARTS } }, required: ['kind', 'part'] },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
      name: 'check',
      description: 'The work of a /cook plan only: runs the approved check of one step, records the result and ticks the plan. "all" runs every passed check again. It also writes in the plan what the work learned.',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'string', maxLength: 8, description: 'The step number, such as "2.1", or "all"' },
          note: { type: 'string', maxLength: 300, description: 'look: what you saw. ask: what the user answered' },
          blocked: { type: 'string', maxLength: 300, description: 'Why the step cannot be done now' },
          branch: { type: 'string', maxLength: 300, description: 'The branch of the work, once' },
          start: { type: 'string', maxLength: 300, description: 'The command that opens the result' },
          try: { type: 'string', maxLength: 300, description: 'One thing the user can try now' },
          shot: { type: 'string', maxLength: 300, description: 'The path of the latest screenshot' },
          decision: { type: 'string', maxLength: 300, description: 'A decision the plan did not settle, and why' },
        },
      },
      isDeferred: false,
    })
    await $.tool.register({
      name: 'remember',
      description: 'skill-issue only: keeps what the user said about how they like a kind of work, or changes what is kept.',
      inputSchema: {
        type: 'object',
        properties: {
          change: { type: 'string', enum: ['new', 'same', 'instead', 'settle', 'always', 'forget'], description: 'new: nothing in the memory is about it. same: line says it already. instead: they now want the opposite of line. settle: they answered the question on a line in doubt. always: a rule for every prompt. forget: drop line' },
          line: { type: 'integer', minimum: 1, description: 'The number of the line of the memory it is about' },
          kind: { type: 'string', enum: KINDS, description: 'The kind of work; any when it holds for all' },
          scope: { type: 'string', maxLength: 40, description: 'Narrower than the kind, only when they said so: "small scripts"' },
          says: { type: 'string', maxLength: 120, description: 'What they prefer, in English: "plain JavaScript, no TypeScript"' },
        },
        required: ['change'],
      },
      isDeferred: false,
    })
    if (options.skill_search !== false) await $.tool.register({
      name: 'search',
      description:
        'skill-issue only: find skills on skills.sh for one need, from known authors only. Send the need in 2 or 3 English keywords, never the request text, paths or names.',
      inputSchema: {
        type: 'object',
        properties: { query: { type: 'string', minLength: 2, maxLength: 100, description: 'The need, such as "writing release notes"' } },
        required: ['query'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    return out
  })

  // A new request starts a new run: its facts and its gags. One delivered into a running turn does not.
  on('prompt.submit', async ($, e, next) => {
    await submitted($, e)
    if (e.turnId) return next(e)
    forget(isAlone(e))
    stir()
    // The person typed or said it: a report of a background task is no answer
    if ((e.origin?.kind === 'composer' || e.origin?.kind === 'bridge') && !isFilled()) answered()
    await rest($)
    await drawGag($)
    await update($, run, () => ({ questions: 0 }))
    return next(e)
  })

  // Typed first or called at the end of a message, /prompt starts here: its context comes with its text.
  on('skill.prompt', { skill: 'skill-issue:prompt' }, async ($, e, next) => {
    const out = await next(e)
    const asked = flags(out.text.match(/Request: ([\s\S]*?)\n\nIf the request is empty/)?.[1] ?? '')
    const { request } = asked
    // Without its file a quick run is an ordinary one
    const quick = asked.mode === 'quick' ? await $.fs.read($.plugin.root + '/skills/prompt/quick.md').catch(() => '') : ''
    mode = asked.mode === 'quick' && !quick ? undefined : asked.mode
    started(request)
    await show($, 1, mode === 'quick' ? 'Quick' : 'Context')
    await settle($)
    return { text: shaped(out.text, mode, request, quick) + '\n\n' + (await context($, request, options, mode)) }
  })

  // /cook starts the same way. Its work always runs in Claude Code, whatever app the request names ("an app like ChatGPT").
  on('skill.prompt', { skill: 'skill-issue:cook' }, async ($, e, next) => {
    const out = await next(e)
    const request = out.text.match(/Request: ([\s\S]*?)\n\nIf the request is empty/)?.[1] ?? ''
    mode = undefined
    started(request)
    await show($, 1, 'Context')
    await settle($)
    const back = await resume($, request.trim()).catch(() => '')
    if (!back) fresh()
    // Coming back needs the project, not the prompting notes
    if (back) return { text: out.text + '\n\n# Context for this run\n\n<resume>\n' + back + '\n</resume>' }
    return { text: out.text + '\n\n' + (await context($, '', options, undefined, true)) }
  })

  on('tool.call', { tool: PLAN }, async ($, e) => {
    const { text, project } = e as unknown as { text?: string; project?: string }
    return { result: text ? await keep($, text) : (await resume($, project ?? '')) || 'No unfinished project.' }
  }).catch(() => ({ result: 'plan failed: write the plan in the reply, as with the hooks off' }))
  on('tool.call', { tool: CRAFT }, async ($, e) => {
    const { kind = '', part = '' } = e as unknown as { kind?: string; part?: string }
    return { result: await craft($, kind, part) }
  }).catch(() => ({ result: 'craft failed: go on with your own judgment' }))
  on('tool.call', { tool: REMEMBER }, async ($, e) => ({ result: await remember($, e as unknown as Lesson) })).catch(() => ({ result: 'Not kept: the plugin could not write it.' }))
  // Anything that goes wrong here is no pass, and says what it was
  on('tool.call', { tool: CHECK }, async ($, e, next) => ({ result: await check($, e as unknown as Parameters<typeof check>[1], next.signal) })).catch((_, __, next) => ({ result: 'NOT RUN: the check tool failed, the step stays open. ' + String((next as unknown as { error?: { message?: string } }).error?.message ?? '').slice(0, 300) }))

  on('tool.call', { tool: LOAD }, async ($, e) => {
    const { types = [], target = 'claude-code', needs = [] } = e as unknown as { types?: string[]; target?: string; needs?: string[] }
    await update($, run, r => ({ ...r, target: [NAMES[target] ?? target, types[0]].filter(Boolean).join(' · ') }))
    return { result: await load($, types, target, needs) }
  }).catch(() => ({ result: 'load failed: Read the type and target files next to SKILL.md and Grep the catalog instead' }))

  // A test that already passed is changed only with the user's yes. A guard that breaks lets nothing through
  on('tool.call', { tool: /^(Edit|Write)$/ }, async ($, e, next) => {
    const no = await protect($, e).catch(() => 'The check on changed tests failed: ask the user before changing a test.')
    return no ? { deny: no } : next(e)
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    if (isCooking() && !running() && !e.agentId) void call($, 'Cook needs you', 'There is a question for you.').catch(() => {})
    const { questions } = e as unknown as { questions?: unknown[] }
    await update($, run, r => ({ ...r, questions: r.questions + (Array.isArray(questions) ? questions.length : 1) }))
    if (running() && !e.agentId && mode !== 'quick') await show($, 2, 'Questions')
    const out = await next(e)
    // Our own questions settle no step of a plan
    if (!isOurs()) answered(Object.keys((out as { result?: { answers?: object } }).result?.answers ?? {}).length)
    return out
  })

  // Each file the run reads: the band counts them. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    if (!e.agentId && running()) await update($, run, r => ({ ...r, files: (r.files ?? 0) + 1 }))
    return next(e)
  })

  // A skill the run loads through the Skill tool: the band names it. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Skill' }, async ($, e, next) => {
    if (!e.agentId) await useSkill($, (e as unknown as { skill?: string }).skill)
    return next(e)
  })

  // What the turn did besides reading decides whether "Here" may take the run out of the conversation.
  on('tool.call', async ($, e, next) => {
    if (!e.agentId) worked(QUIET.test(e.tool), e.tool === 'Bash' ? ((e as unknown as { command?: string }).command ?? '') : undefined)
    const since = stirred()
    const out = await next(e)
    if (e.tool === 'Bash') witness((e as unknown as { command?: string }).command ?? '', out as Parameters<typeof witness>[1], since)
    // Whatever may have changed the code, a tool this plugin does not know included
    else if (!QUIET.test(e.tool)) stir()
    // Reading its plan is how the work of a /cook starts, in this session or a new one
    if (!e.agentId && !running() && e.tool === 'Read') await follow($, e).catch(() => {})
    return out
  })

  // After a compaction the engine puts every invoked skill back: a finished run of ours has nothing left to say.
  on('prompt.attachment', { type: 'invoked_skills' }, async ($, e, next) => {
    if (running()) return next(e)
    const text = withoutOurs(e.text)
    return text ? next({ ...e, text }) : { text: null }
  })

  // A day-long cache in the plugin's store, so a repeated need costs no request; any failure falls back to the catalog.
  on('tool.call', { tool: SEARCH }, async ($, e) => {
    const query = String((e as unknown as { query?: string }).query ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 100)
    if (query.length < 2 || options.skill_search === false) return { result: UNAVAILABLE }
    // The privacy page promises it: no request text, path or address leaves the machine
    if (query.split(' ').length > 6 || PRIVATE.test(query)) return { result: 'Not sent: use 2 or 3 plain keywords' }
    const key = 'search:' + query
    const hit = (await $.store.get(key)) as { at: number; text: string } | undefined
    if (hit && Date.now() - hit.at < DAY) {
      const text = trusted(hit.text)
      await noteSearch($, text)
      return { result: text }
    }
    const res = await $.http.fetch(SEARCH_URL + '?q=' + encodeURIComponent(query), { timeoutMs: 5000 })
    if (!res.ok) {
      await noteSearch($, UNAVAILABLE)
      return { result: UNAVAILABLE }
    }
    await $.store.delete(key)
    // The server says when a skill page did not answer: the full list comes back within minutes
    if (!res.text.includes('"partial":true')) await $.store.set(key, { at: Date.now(), text: res.text })
    const old = (await $.store.keys()).filter(k => k.startsWith('search:')).slice(0, -KEPT)
    for (const k of old) await $.store.delete(k)
    const text = trusted(res.text)
    await noteSearch($, text)
    return { result: text }
  }).catch(() => ({ result: UNAVAILABLE }))

  // The band: while /prompt works, the track and the step, the run's facts and a gag; then the buttons for its prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, bar)
    const done = await read($, ready)
    const cooking = await read($, dish)
    if ((!now && !done && !cooking) || e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    if (!now && !done && cooking) {
      const line = dots(cooking.chapters, e.props.bodyColumns)
      const now = cooking.chapters.find(c => c.steps.some(x => x.mark === ' '))
      return (
        <Box flexDirection="column">
          <Box>
            {line.map(d => (
              <Text color={TONES[d.tone]} dimColor={d.tone === 'todo'} bold={d.tone === 'now'}>
                {d.text}
              </Text>
            ))}
          </Box>
          <Box columnGap={2}>
            <Text dimColor>{now ? now.name + ': ' + cooking.next : e.props.isWorking ? 'All steps done, now tried and polished' : isCooking() ? 'Not all checks were run again' : 'Finished'}</Text>
            <Button key="map" plain label="Map" onPress={async () => { await $.ui.open({ id: MAP, title: 'Map', placement: 'full', closeOnEscape: true }) }} />
          </Box>
        </Box>
      )
    }
    if (!now) {
      return (
        <Box columnGap={2} flexWrap="wrap">
          <Text bold>{done?.cook ? (done.cook.isStarted ? 'Chapter ' + done.cook.chapter + ' of ' + done.cook.chapters : 'Ready to cook') : 'Prompt ready'}</Text>
          {buttons($, done as Ready).map(b => (
            <Button key={b.key} plain hotkey={b.hotkey} label={b.label} onPress={press => { void b.run(press).catch(() => $.ui.toast('That did not work: try again')) }} />
          ))}
        </Box>
      )
    }
    const { n, all, parts } = track(now.step, now.total, await read($, fill))
    const state = await read($, run)
    const second = lineTwo([doing(now.label), facts(state)].filter(Boolean).join(' · '), state.used ?? [], n === gag.step ? gag.text : '', e.props.bodyColumns)
    return (
      <Box flexDirection="column">
        <Box>
          {parts.map(p => (
            <Text color={p.isLit ? 'claude' : undefined} dimColor={!p.isLit} bold={p.isNow}>
              {p.text}
            </Text>
          ))}
          <Text bold>{'  ' + now.label}</Text>
          <Text dimColor>{'  ' + n + '/' + all}</Text>
        </Box>
        <Box>
          {second.map(g => (
            <Text color={g.tone === 'accent' ? 'claude' : undefined} dimColor={g.tone !== 'accent'} italic={g.tone === 'gag'}>
              {g.text}
            </Text>
          ))}
        </Box>
      </Box>
    )
  })

  // The whole project at a glance, opened by the Map button
  on('ui.render', { component: 'Pane', requestId: MAP }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const now = await read($, dish)
    if (!now) return <Text dimColor>Nothing is cooking</Text>
    const width = e.props.bodyColumns
    // Under 22 columns a chapter, names are cut to pieces: the tree reads better
    const canSplit = width / now.chapters.length >= 22
    const isTree = !canSplit || (await read($, view)) === 'tree'
    const current = now.chapters.find(c => c.steps.some(x => x.mark === ' '))
    return (
      <Box flexDirection="column">
        <Box columnGap={3}>
          <Text bold>{now.title}</Text>
          {canSplit ? <Button key="view" plain label={isTree ? 'Columns' : 'Tree'} onPress={async () => { await update($, view, v => (v === 'tree' ? 'columns' : 'tree')) }} /> : <Text> </Text>}
        </Box>
        {isTree ? (
          <Box flexDirection="column">
            {now.map.split('\n').slice(1).map(line => (
              <Text color={/◉/.test(line) ? 'claude' : /! /.test(line) ? 'warning' : /[✓◆]/.test(line) ? 'success' : undefined} dimColor={/○/.test(line)} bold={/◉/.test(line)}>
                {line || ' '}
              </Text>
            ))}
          </Box>
        ) : (
          <Box columnGap={2}>
            {now.chapters.map(c => {
              const done = c.steps.filter(x => x.mark === 'x' || x.mark === '~').length
              const tone = c.steps.some(x => x.mark === '!') ? 'blocked' : c === current ? 'now' : done === c.steps.length ? 'done' : 'todo'
              const next = c === current ? c.steps.find(x => x.mark === ' ') : undefined
              return (
                <Box flexDirection="column" width={Math.floor(width / now.chapters.length) - 2}>
                  <Text bold color={TONES[tone]}>{c.name + ' ' + done + '/' + c.steps.length}</Text>
                  {c.steps.map(x => (
                    <Text color={x === next ? 'claude' : TONES[MARKS[x.mark].tone]} dimColor={x.mark === ' ' && x !== next} bold={x === next}>
                      {(x === next ? NOW : MARKS[x.mark].sign) + ' ' + x.name}
                    </Text>
                  ))}
                </Box>
              )
            })}
          </Box>
        )}
        <Text dimColor>✓ tested   ◆ seen or chosen   ◉ now   ! blocked   ○ to do</Text>
      </Box>
    )
  })

  on('turn.step', async function* ($, e, next) {
    // The first request reads, the ones after it write. A quick run has all it needs, so its first one writes
    if (!e.agentId && running() && (e.index > 0 || mode === 'quick')) await show($, mode === 'quick' ? 2 : 3, 'Draft')
    if (!e.agentId && !running()) warm = e.model
    const out = yield* next(e.agentId ? e : { ...e, ...(running() && stay ? { model: stay } : undefined), ...boosted() })
    if (!e.agentId) stepped(out.answer)
    return out
  })

  on('turn.complete', async ($, e, next) => {
    // A background agent ending is not the run ending
    if (e.agentId) return next(e)
    filling?.cancel()
    await update($, bar, () => null)
    const isRun = running()
    const reply = ended(isPending())
    if (e.reason === 'answer' && (isPending() || (!isRun && !reply))) {
      const dishReady = await (isPending() || isWaiting() ? served($) : chapterOver($)).catch(() => undefined)
      if (dishReady) await offerCook($, dishReady).catch(() => {})
      if (dishReady) {
        await shown($, reply || e.answer).catch(() => {})
        return next(e)
      }
    }
    if (reply && e.reason === 'answer') {
      await offer($, reply).catch(() => {})
      await shown($, reply).catch(() => {})
    }
    return next(e)
  })
}
