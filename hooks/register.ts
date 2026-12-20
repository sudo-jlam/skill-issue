import type { Register } from 'claude-code'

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

// One gag per step, after the real label, like a game's loading screen.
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
]
let seed = 0

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    seed = Math.floor(Math.random() * GAGS.length)
    await $.tool.register({
      name: 'progress',
      description:
        'skill-issue only: show the current step as a progress bar under the prompt box.',
      inputSchema: {
        type: 'object',
        properties: {
          step: { type: 'integer', minimum: 1, maximum: 9 },
          total: { type: 'integer', minimum: 1, maximum: 9 },
          label: { type: 'string', description: 'What the step does, a few words' },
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
        'skill-issue only: find audited skills on skills.sh for one need. Send the need in 3 to 6 English words, never the request text, paths or names.',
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

  // Answered at tool.call, ahead of the permission check: a progress line never asks.
  on('tool.call', { tool: PROGRESS }, async ($, e) => {
    const { step, total, label, state } = e as unknown as { step: number; total: number; label: string; state?: boolean }
    const all = Math.min(Math.max(1, Math.round(total) || 1), 9)
    const n = Math.min(Math.max(1, Math.round(step) || 1), all)
    // Claude Code already prefixes the plugin name, and the bar shows the count.
    $.ui.status(`${'▰'.repeat(n)}${'▱'.repeat(all - n)} ${label} · ${GAGS[(seed + n) % GAGS.length]}…`)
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
        : `not filled (${box.refusal ?? 'refused'}): copy it instead`,
    }
  }).catch(() => ({ result: 'not filled: copy it instead' }))

  // A day-long cache in the plugin's store, so a repeated need costs no request; any failure falls back to the catalog.
  on('tool.call', { tool: SEARCH }, async ($, e) => {
    const query = String((e as unknown as { query?: string }).query ?? '').trim().toLowerCase().slice(0, 100)
    if (query.length < 2) return { result: UNAVAILABLE }
    const key = 'search:' + query
    const hit = (await $.store.get(key)) as { at: number; text: string } | undefined
    if (hit && Date.now() - hit.at < DAY) return { result: hit.text }
    const res = await $.http.fetch(SEARCH_URL + '?q=' + encodeURIComponent(query), { timeoutMs: 5000 })
    if (!res.ok) return { result: UNAVAILABLE }
    await $.store.delete(key)
    await $.store.set(key, { at: Date.now(), text: res.text })
    const old = (await $.store.keys()).filter(k => k.startsWith('search:')).slice(0, -KEPT)
    for (const k of old) await $.store.delete(k)
    return { result: res.text }
  }).catch(() => ({ result: UNAVAILABLE }))

  on('turn.complete', ($, e, next) => {
    $.ui.status(undefined)
    return next(e)
  })
}
