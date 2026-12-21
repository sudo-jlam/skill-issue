import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Bar, Run } from '../types'

const PROGRESS = 'mcp__skill-issue__progress'
const FILL = 'mcp__skill-issue__fill'
const SEARCH = 'mcp__skill-issue__search'

// Our Vercel function in backend/: it searches skills.sh and keeps skills with three Pass audits.
export const SEARCH_URL = 'https://skill-issue-search.vercel.app/api/search'
const DAY = 86_400_000
const KEPT = 50
export const UNAVAILABLE = 'search unavailable: use the catalog lines only'

// The "Updated to" line: the version's first CHANGELOG entry, cut to its first sentence.
export const news = async (changelog: Promise<string>, version: string) => {
  const section = (await changelog.catch(() => '')).split(/^## /m).find(s => s.startsWith('[' + version + ']')) ?? ''
  const first = section.match(/^- (.+)$/m)?.[1]?.split(/(?<=\.) /)[0]?.replace(/\.$/, '')
  return 'Updated to ' + version + (first ? ': ' + first + '.' : '.')
}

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
// The run's current step: the question count stops at Deliver
let stepNow = 0

// The band's state: the step shown, how far the link into it has filled, and what this run did.
export const bar = atom({ plugin: 'skill-issue', key: 'bar' } as const, null as Bar | null)
const fill = atom({ plugin: 'skill-issue', key: 'fill' } as const, 1)
const run = atom({ plugin: 'skill-issue', key: 'run' } as const, { questions: 0 } as Run)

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
  deliver: 'saving and handing over',
  learn: 'noting what you chose',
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

let filling: Timer | undefined

// The link into a new step fills in 4 frames (about 240 ms, ease-out), then the band stays still.
// A skill the run used, keyed by its bare name, so a Skill call and a progress call name it once
async function useSkill($: EngineInterface, skill: unknown) {
  const name = String(skill ?? '').split(':').pop()?.slice(0, 60) ?? ''
  if (name) await update($, run, r => ({ ...r, used: (r.used ?? []).includes(name) ? r.used : [...(r.used ?? []), name] }))
}

async function animate($: EngineInterface) {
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

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    seed = Math.floor(Math.random() * GAGS.length)
    await $.tool.register({
      name: 'progress',
      description:
        'skill-issue only: show the current step as a progress band above the prompt box.',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'integer', minimum: 1, maximum: 9 },
          total: { type: 'integer', minimum: 1, maximum: 9 },
          label: { type: 'string', description: 'What the step does, a few words' },
          skill: { type: 'string', description: 'The skill the prompt will use, once picked' },
          target: { type: 'string', description: 'Where the prompt runs and its type, such as "Claude Code · ship", once known' },
          state: { type: 'boolean', description: '/skill-issue:prompt only, at step 1: also answer the update and first-run state' },
        },
        required: ['step', 'total', 'label'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
      name: 'fill',
      description:
        'skill-issue only: put a finished prompt in the prompt box, for the user to read and send with Enter.',
      inputSchema: {
        type: 'object',
        properties: { text: { type: 'string', description: 'The prompt, exactly as shown' } },
        required: ['text'],
      },
      isDeferred: false,
      isReadOnly: true,
    })
    await $.tool.register({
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
    return started
  })

  // A new request starts a new run: its facts and its gags.
  on('prompt.submit', async ($, e, next) => {
    seed = Math.floor(Math.random() * GAGS.length)
    stepNow = 0
    await update($, run, () => ({ questions: 0 }))
    return next(e)
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    // From Deliver on, a question is the menu, not a question about the request
    if (stepNow >= 4) return next(e)
    const { questions } = e as unknown as { questions?: unknown[] }
    await update($, run, r => ({ ...r, questions: r.questions + (Array.isArray(questions) ? questions.length : 1) }))
    return next(e)
  })

  // Each file the run reads: the band counts them. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    await update($, run, r => ({ ...r, files: (r.files ?? 0) + 1 }))
    return next(e)
  })

  // A skill the run loads through the Skill tool: the band names it. Read only, the call goes on untouched.
  on('tool.call', { tool: 'Skill' }, async ($, e, next) => {
    await useSkill($, (e as unknown as { skill?: string }).skill)
    return next(e)
  })

  // Answered at tool.call, ahead of the permission check: a progress step never asks.
  on('tool.call', { tool: PROGRESS }, async ($, e) => {
    const { step, total, label, skill, target, state } = e as unknown as { step: number; total: number; label: string; skill?: string; target?: string; state?: boolean }
    if (target) await update($, run, r => ({ ...r, target: String(target).slice(0, 30) }))
    const { n, all } = track(step, total, 1)
    await useSkill($, skill)
    stepNow = n
    await update($, bar, () => ({ step: n, total: all, label: String(label).slice(0, 24) }))
    await animate($)
    if (n !== 1 || state !== true) return { result: 'shown' }
    // Step 1 answers the update and first-run state: the model skipped these files in its long read list.
    const note = await (async () => {
      const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
      // Only a missing file is a state; a refused check or read leaves the state unknown, so no note at all.
      const read = async (f: string) => ((await $.fs.exists(data + '/' + f)) ? (await $.fs.read(data + '/' + f)).trim() : undefined)
      const { version } = JSON.parse(await $.fs.read($.plugin.root + '/.claude-plugin/plugin.json')) as { version: string }
      const [seen, profile, tip] = await Promise.all(['.version', 'profile.md', '.setup-tip'].map(read))
      return [
        seen === undefined ? 'No .version yet: step 4.8 writes ' + version + ' to it.' : '',
        seen && seen !== version ? 'Updated from ' + seen + ': end the reply with this line, in the reply language: "' + (await news($.fs.read($.plugin.root + '/CHANGELOG.md'), version)) + '" Then do the rest of news.md.' : '',
        profile === undefined && tip === undefined ? 'First run: step 4.7 makes the setup offer.' : '',
      ].filter(Boolean).join(' ')
    })().catch(() => '')
    return { result: note ? 'shown. ' + note : 'shown' }
  }).catch(() => ({ result: 'skipped' }))

  // Only the prompt box changes, so it never asks either.
  on('tool.call', { tool: FILL }, async ($, e) => {
    const { text } = e as unknown as { text: string }
    const box = await $.prompt.fill({ text })
    return {
      result: box.isFilled
        ? 'filled: the prompt box holds the prompt'
        : 'not filled (' + (box.refusal ?? 'refused') + '): copy it instead',
    }
  }).catch(() => ({ result: 'not filled: copy it instead' }))

  // A day-long cache in the plugin's store, so a repeated need costs no request; any failure falls back to the catalog.
  on('tool.call', { tool: SEARCH }, async ($, e) => {
    const query = String((e as unknown as { query?: string }).query ?? '').trim().toLowerCase().slice(0, 100)
    if (query.length < 2) return { result: UNAVAILABLE }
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
    await $.store.set(key, { at: Date.now(), text: res.text })
    const old = (await $.store.keys()).filter(k => k.startsWith('search:')).slice(0, -KEPT)
    for (const k of old) await $.store.delete(k)
    await noteSearch($, res.text)
    return { result: res.text }
  }).catch(() => ({ result: UNAVAILABLE }))

  // The band: the track and the step on one line, the run's facts and a gag under it.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const shown = await read($, bar)
    if (!shown || e.props.hasSurvey) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const { n, all, parts } = track(shown.step, shown.total, await read($, fill))
    const state = await read($, run)
    const second = lineTwo([doing(shown.label), facts(state)].filter(Boolean).join(' · '), state.used ?? [], GAGS[(seed + n) % GAGS.length] ?? '', e.props.bodyColumns)
    return (
      <Box flexDirection="column">
        <Box>
          {parts.map(p => (
            <Text color={p.isLit ? 'claude' : undefined} dimColor={!p.isLit} bold={p.isNow}>
              {p.text}
            </Text>
          ))}
          <Text bold>{'  ' + shown.label}</Text>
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

  on('turn.complete', async ($, e, next) => {
    filling?.cancel()
    await update($, bar, () => null)
    return next(e)
  })
}
