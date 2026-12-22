import type { EngineInterface, PluginOptions } from 'claude-code'

// What /prompt reads: the fixed part goes after the skill's text, the rest comes from one `load` call.
export const TYPES = ['task', 'app', 'debug', 'design', 'pr', 'ship', 'loop', 'ops', 'learn', 'api', 'writing', 'handoff']
export const TARGETS = ['claude-code', 'claude-api', 'claude-chat', 'openai', 'codex', 'gemini']
const VENDOR: Record<string, string> = { openai: 'openai', codex: 'openai', gemini: 'google' }
const DAY = 86_400_000

// The "Updated to" line: the version's first CHANGELOG entry, cut to its first sentence.
export const news = (changelog: string, version: string) => {
  const section = changelog.split(/^## /m).find(s => s.startsWith('[' + version + ']')) ?? ''
  const first = section.match(/^- (.+)$/m)?.[1]?.split(/(?<=\.) /)[0]?.replace(/\.$/, '')
  return 'Updated to ' + version + (first ? ': ' + first + '.' : '.')
}

// The first skill of each need whole, since it is the one offered; the others by name, to use when installed.
export const compact = (catalog: string, types: string[]) => {
  const out: string[] = []
  let last = ''
  for (const line of catalog.split('\n')) {
    const [tags = '', need = '', ...rest] = line.split(' | ')
    if (!types.some(t => tags.split(' ').includes('#' + t))) continue
    const parts = rest.join(' | ').split(' · ')
    if (need !== last) out.push('Need: ' + need)
    out.push('- ' + (need !== last ? parts.filter(p => !p.startsWith('license')) : parts.filter((p, i) => i === 0 || p.startsWith('invoke'))).join(' · '))
    last = need
  }
  return out.join('\n')
}

const updated = (text: string) => Date.parse(text.match(/^updated: (\d{4}-\d\d-\d\d)/m)?.[1] ?? '')
const older = (text: string, days: number, now: number) => !(now - updated(text) < days * DAY)
const part = (name: string, text: string) => '<' + name + '>\n' + (text || 'none') + '\n</' + name + '>'

// Marker files to write once the reply that shows their line is out
let markers: Record<string, { text: string; shows: string }> = {}
// The target of the last prompt: "improve" names none
let last = 'claude-code'
// What the running /prompt already has, so `load` does not answer it twice
let given: string[] = []

async function get($: EngineInterface, path: string) {
  return (await $.fs.exists(path).catch(() => false)) ? (await $.fs.read(path).catch(() => '')).trim() : ''
}
async function dataDir($: EngineInterface) {
  return (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA ?? ''
}
// The user's refreshed copy when there is one, else the shipped file
async function own($: EngineInterface, file: string) {
  return (await get($, (await dataDir($)) + '/' + file)) || (await get($, $.plugin.root + '/skills/prompt/' + file))
}

// At most one plugin line under a reply: an update, else the setup tip of a first run, else the monthly skills tip.
async function state($: EngineInterface, profile: string, vendor: string, options: PluginOptions) {
  const data = await dataDir($)
  const now = await $.clock.now()
  const out: string[] = []
  markers = {}
  const { version } = JSON.parse(await $.fs.read($.plugin.root + '/.claude-plugin/plugin.json')) as { version: string }
  const seen = await get($, data + '/.version')
  if (seen !== version) markers['.version'] = { text: version, shows: '' }
  if (seen && seen !== version) {
    out.push('Last line of the reply, in the reply language: "' + news(await get($, $.plugin.root + '/CHANGELOG.md'), version) + '"')
    // A copy refreshed before this version hides what the version corrected
    for (const f of ['catalog.md', 'notes/anthropic.md', 'notes/openai.md', 'notes/google.md']) {
      if (await $.fs.exists(data + '/' + f)) await $.fs.remove(data + '/' + f)
    }
  } else if (!profile && !(await $.fs.exists(data + '/.setup-tip'))) {
    out.push('When the prompt runs in Claude Code, last line of the reply, in the reply language: "Tip: /skill-issue:setup (about 2 min) fits prompts to how you work."')
    markers['.setup-tip'] = { text: '', shows: '/skill-issue:setup' }
  } else {
    const tip = data + '/.skills-tip'
    if (!(await $.fs.exists(tip)) || now - (await $.fs.stat(tip)).mtimeMs > 30 * DAY) {
      out.push('When the prompt runs in Claude Code, last line of the reply, in the reply language: "Tip: /skill-issue:skills shows which skills you use, which overlap and which you are missing."')
      markers['.skills-tip'] = { text: '', shows: '/skill-issue:skills' }
    }
  }
  if (options.refresh_docs !== false) {
    const root = $.plugin.root + '/skills/prompt/'
    const due = [
      older(await own($, 'notes/' + vendor + '.md'), 14, now) ? 'Follow ' + root + 'notes-refresh.md for ' + vendor + ', writing ' + data + '/notes/' + vendor + '.md.' : '',
      older(await own($, 'catalog.md'), 30, now) ? 'Follow ' + root + 'catalog-refresh.md, writing ' + data + '/catalog.md.' : '',
    ].filter(Boolean)
    if (due.length > 0) out.push('Refresh due: start one subagent (Agent, without run_in_background: it already runs in the background) with this brief and go on without waiting; refused, skip it, no second try: "' + due.join(' ') + '"')
  }
  return out.join('\n')
}

export async function context($: EngineInterface, request: string, options: PluginOptions) {
  const data = await dataDir($)
  const root = $.plugin.root + '/skills/prompt/'
  const isImprove = /^improve$/i.test(request.trim())
  if (!isImprove) last = /codex/i.test(request) ? 'codex' : /chat ?gpt|openai|\bgpt/i.test(request) ? 'openai' : /gemini/i.test(request) ? 'gemini' : /claude\.ai/i.test(request) ? 'claude-chat' : /claude api|api claude/i.test(request) ? 'claude-api' : 'claude-code'
  const vendor = VENDOR[last] ?? 'anthropic'
  const isCode = last === 'claude-code'
  const [profile, learned, learning, notes, target, native, grill] = await Promise.all([
    get($, data + '/profile.md'),
    get($, data + '/learned.md'),
    get($, root + 'learning.md'),
    own($, 'notes/' + vendor + '.md'),
    isCode ? get($, root + 'targets/claude-code.md') : '',
    isCode ? get($, root + 'native.md') : '',
    // The Improve button: reading the file would stop on a permission question
    isImprove ? get($, root + 'grill.md') : '',
  ])
  given = ['notes-' + vendor, ...(isCode ? ['claude-code'] : [])]
  return [
    '# Context for this run',
    part('state', await state($, profile, vendor, options).catch(() => '')),
    part('profile', profile),
    part('learned', learned),
    part('levels', learning.split('## How the level changes the output\n')[1]?.split('\n## ')[0]?.trim() ?? ''),
    ...(isCode ? [part('target-claude-code', target), part('native', native)] : []),
    part('notes-' + vendor, notes),
    ...(grill ? [part('improve', grill)] : []),
  ].join('\n\n')
}

export async function load($: EngineInterface, types: string[], target: string) {
  const root = $.plugin.root + '/skills/prompt/'
  // An app prompt builds on the task file, and the catalog has its skills under #task
  const known = (types.includes('app') ? ['app', 'task'] : types).filter(t => TYPES.includes(t)).slice(0, 2)
  if (TARGETS.includes(target)) last = target
  const vendor = VENDOR[target] ?? 'anthropic'
  const [files, where, native, notes, catalog] = await Promise.all([
    Promise.all(known.map(async t => part('type-' + t, await get($, root + 'types/' + t + '.md')))),
    TARGETS.includes(target) && !given.includes(target) ? get($, root + 'targets/' + target + '.md') : '',
    target === 'claude-code' && !given.includes(target) ? get($, root + 'native.md') : '',
    given.includes('notes-' + vendor) ? '' : own($, 'notes/' + vendor + '.md'),
    own($, 'catalog.md'),
  ])
  given = [...given, 'notes-' + vendor, target]
  return [
    ...files,
    ...(where ? [part('target-' + target, where)] : []),
    ...(native ? [part('native', native)] : []),
    ...(notes ? [part('notes-' + vendor, notes)] : []),
    part('catalog', 'Audits as of ' + (catalog.match(/^updated: (\S+)/m)?.[1] ?? 'unknown') + '\n' + compact(catalog, known)),
  ].join('\n\n')
}

// The reply is out: a marker is written only for a line it really shows.
export async function shown($: EngineInterface, reply: string) {
  const data = await dataDir($)
  const due = markers
  markers = {}
  for (const [file, { text, shows }] of Object.entries(due)) if (reply.includes(shows)) await $.fs.write(data + '/' + file, text)
}
