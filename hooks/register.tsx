import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Bar, Ready, Run } from '../types'
import { TARGETS, TYPES, context, load, shown } from './context'
import { boosted, buttons, ended, offer, running, started, stepped, submitted, worked } from './deliver'

const SEARCH = 'mcp__skill-issue__search'
const LOAD = 'mcp__skill-issue__load'

// Our Vercel function in backend/: it searches skills.sh and keeps skills with three Pass audits.
export const SEARCH_URL = 'https://skill-issue-search.vercel.app/api/search'
const DAY = 86_400_000
const KEPT = 50
export const UNAVAILABLE = 'search unavailable: use the catalog lines only'

// One gag per step, after the real facts, like a game's loading screen.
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
let seed = 0

// The band's state: the step shown, how far the link into it has filled, and what this run did.
export const bar = atom({ plugin: 'skill-issue', key: 'bar' } as const, null as Bar | null)
const fill = atom({ plugin: 'skill-issue', key: 'fill' } as const, 1)
const run = atom({ plugin: 'skill-issue', key: 'run' } as const, { questions: 0 } as Run)
// The same value as in deliver.ts: a file reads an atom through its own const
const ready = atom({ plugin: 'skill-issue', key: 'ready' } as const, null as Ready | null)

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
  for (const line of [join([facts, sk, [{ text: gag + '…', tone: 'gag' }]]), join([facts, sk])]) {
    if (2 + size(line) <= room) return [{ text: '  ', tone: 'dim' }, ...line]
  }
  const left = room - 2 - size(sk) - (sk.length > 0 ? sep.text.length : 0)
  return [{ text: '  ', tone: 'dim' }, ...join([[{ text: left > 1 ? info.slice(0, left - 1) + '…' : '', tone: 'dim' }], sk])]
}

// The re-attached skills without /prompt, which is done once its turn ends; setup and skills go on over several. Null when no other is left
export const withoutOurs = (text: string) => {
  const [head = '', ...skills] = text.split(/^(?=### Skill: )/m)
  const kept = skills.filter(s => !s.startsWith('### Skill: skill-issue:prompt\n'))
  return kept.length > 0 ? head + kept.join('') : null
}

const NAMES: Record<string, string> = { 'claude-code': 'Claude Code', 'claude-api': 'Claude API', 'claude-chat': 'claude.ai', openai: 'OpenAI', codex: 'Codex', gemini: 'Gemini' }

let filling: Timer | undefined

// /prompt runs on Sonnet, which reads the whole conversation again at full price. Past about this many tokens the
// session's own model, whose cache is warm, costs less (docs/evals.md). It is the model of the last step before the run.
const LONG = 100_000
let warm: string | undefined
let stay: string | undefined

// A skill the run used, keyed by its bare name, so two calls name it once
async function useSkill($: EngineInterface, skill: unknown) {
  const name = String(skill ?? '').split(':').pop()?.slice(0, 60) ?? ''
  if (name) await update($, run, r => ({ ...r, used: (r.used ?? []).includes(name) ? r.used : [...(r.used ?? []), name] }))
}

// The link into a new step fills in 4 frames (about 240 ms, ease-out), then the band stays still.
async function show($: EngineInterface, step: number, label: string) {
  if ((await read($, bar))?.step === step) return
  await update($, bar, () => ({ step, total: 3, label }))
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
    seed = Math.floor(Math.random() * GAGS.length)
    await $.tool.register({
      name: 'load',
      description: 'skill-issue:prompt only: the type files, the target file and the skills catalog lines for one prompt, in one call.',
      inputSchema: {
        type: 'object',
        properties: {
          types: { type: 'array', items: { type: 'string', enum: TYPES }, minItems: 1, maxItems: 2 },
          target: { type: 'string', enum: TARGETS },
        },
        required: ['types', 'target'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    if (options.skill_search !== false) await $.tool.register({
      name: 'search',
      description:
        'skill-issue only: find audited skills on skills.sh for one need. Send the need in 2 or 3 English keywords, never the request text, paths or names.',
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
    seed = Math.floor(Math.random() * GAGS.length)
    await update($, run, () => ({ questions: 0 }))
    return next(e)
  })

  // Typed first or called at the end of a message, /prompt starts here: its context comes with its text.
  on('skill.prompt', { skill: 'skill-issue:prompt' }, async ($, e, next) => {
    const out = await next(e)
    const request = out.text.match(/Request: ([\s\S]*?)\n\nIf the request is empty/)?.[1] ?? ''
    started(request)
    await show($, 1, 'Context')
    const usage = await $.session.usage().catch(() => undefined)
    // Haiku writes worse prompts (docs/evals.md), so its long sessions still switch to Sonnet
    stay = !/haiku/i.test(warm ?? '') && usage?.promptCache?.isWarm && (usage.context.tokens ?? 0) > LONG ? warm : undefined
    return { text: out.text + '\n\n' + (await context($, request, options)) }
  })

  on('tool.call', { tool: LOAD }, async ($, e) => {
    const { types = [], target = 'claude-code' } = e as unknown as { types?: string[]; target?: string }
    await update($, run, r => ({ ...r, target: [NAMES[target] ?? target, types[0]].filter(Boolean).join(' · ') }))
    return { result: await load($, types, target) }
  }).catch(() => ({ result: 'load failed: Read the type and target files next to SKILL.md and Grep the catalog instead' }))

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const { questions } = e as unknown as { questions?: unknown[] }
    await update($, run, r => ({ ...r, questions: r.questions + (Array.isArray(questions) ? questions.length : 1) }))
    if (running() && !e.agentId) await show($, 2, 'Questions')
    return next(e)
  })

  // Each file the run reads: the band counts them. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    if (!e.agentId) await update($, run, r => ({ ...r, files: (r.files ?? 0) + 1 }))
    return next(e)
  })

  // A skill the run loads through the Skill tool: the band names it. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Skill' }, async ($, e, next) => {
    if (!e.agentId) await useSkill($, (e as unknown as { skill?: string }).skill)
    return next(e)
  })

  // What the turn did besides reading decides whether "Here" may take the run out of the conversation.
  on('tool.call', ($, e, next) => {
    if (!e.agentId) worked(e.tool)
    return next(e)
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
    if (query.split(' ').length > 6 || /[@~\\:]|(^|\s)\/|\/\S*\//.test(query)) return { result: 'Not sent: use 2 or 3 plain keywords' }
    const key = 'search:' + query
    const hit = (await $.store.get(key)) as { at: number; text: string } | undefined
    if (hit && Date.now() - hit.at < DAY) {
      await noteSearch($, hit.text)
      return { result: hit.text }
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
    await noteSearch($, res.text)
    return { result: res.text }
  }).catch(() => ({ result: UNAVAILABLE }))

  // The band: while /prompt works, the track and the step, the run's facts and a gag; then the buttons for its prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, bar)
    const done = await read($, ready)
    if ((!now && !done) || e.props.hasSurvey) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    if (!now) {
      return (
        <Box columnGap={2} flexWrap="wrap">
          <Text bold>Prompt ready</Text>
          {buttons($, done as Ready).map(b => (
            <Button key={b.key} plain hotkey={b.hotkey} label={b.label} onPress={b.run} />
          ))}
        </Box>
      )
    }
    const { n, all, parts } = track(now.step, now.total, await read($, fill))
    const state = await read($, run)
    const second = lineTwo([doing(now.label), facts(state)].filter(Boolean).join(' · '), state.used ?? [], GAGS[(seed + n) % GAGS.length] ?? '', e.props.bodyColumns)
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

  on('turn.step', async function* ($, e, next) {
    // The first request reads, the ones after it write
    if (!e.agentId && running() && e.index > 0) await show($, 3, 'Draft')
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
    const reply = ended()
    if (reply && e.reason === 'answer') {
      await offer($, reply).catch(() => {})
      await shown($, reply).catch(() => {})
    }
    return next(e)
  })
}
