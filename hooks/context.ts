import type { EngineInterface, PluginOptions } from 'claude-code'

import { dataDir, textOf as get } from './lib'
import { TYPES, memory, touch } from './memory'
import { project } from './project'

// What /prompt reads: the fixed part goes after the skill's text, the rest comes from one `load` call.
export const TARGETS = ['claude-code', 'claude-api', 'claude-chat', 'openai', 'codex', 'gemini']
const VENDOR: Record<string, string> = { openai: 'openai', codex: 'openai', gemini: 'google' }
const DAY = 86_400_000

// "-q" and "--full" count only as the first words of a request: "add a -q flag to my tool" is a request like any other.
// Phones turn "--" into a dash.
export type Mode = 'quick' | 'full' | undefined
export const flags = (text: string): { mode: Mode; request: string } => {
  let request = text.trim()
  let mode: Mode
  for (let m; (m = request.match(/^(?:--?|[–—])(q|quick|full)(?=\s|$)/i)); request = request.slice(m[0].length).trimStart()) {
    if (mode !== 'full') mode = m[1]?.toLowerCase() === 'full' ? 'full' : 'quick'
  }
  return { mode: /^improve$/i.test(request) ? undefined : mode, request }
}

// The "Updated to" line: the version's first CHANGELOG entry, cut to its first sentence.
export const news = (changelog: string, version: string) => {
  const section = changelog.split(/^## /m).find(s => s.startsWith('[' + version + ']')) ?? ''
  const first = section.match(/^- (.+)$/m)?.[1]?.split(/(?<=\.) /)[0]?.replace(/\.$/, '')
  return 'Updated to ' + version + (first ? ': ' + first + '.' : '.')
}

// Every skill of the chosen needs, whole: which one fits depends on the case, and each line says for what
export const compact = (catalog: string, needs: string[]) => {
  // A name can come back with its description
  const wanted = needs.map(n => n.replace(/^- /, '').split(': ')[0]?.trim().toLowerCase())
  const out: string[] = []
  let last = ''
  for (const line of catalog.split('\n')) {
    const [tags = '', need = '', ...rest] = line.split(' | ')
    if (!/^#[a-z]/.test(tags) || tags === '#session' || !wanted.includes(need.toLowerCase())) continue
    if (need !== last) out.push('Need: ' + need)
    out.push('- ' + rest.join(' | ').split(' · ').filter(p => !p.startsWith('license')).join(' · '))
    last = need
  }
  return out.join('\n')
}

const updated = (text: string) => Date.parse(text.match(/^updated: (\d{4}-\d\d-\d\d)/m)?.[1] ?? '')
const older = (text: string, days: number, now: number) => !(now - updated(text) < days * DAY)
// Where a rule comes from is for the person who checks it
const plain = (text: string) => text.replace(/^Sources?:.*\n?/gm, '')
const part = (name: string, text: string) => '<' + name + '>\n' + (text || 'none') + '\n</' + name + '>'

// Marker files to write once the reply that shows their line is out
let markers: Record<string, { text: string; shows: string }> = {}
// The target of the last prompt: "improve" names none
let last = 'claude-code'
// What the running /prompt already has, so `load` does not answer it twice
let given: string[] = []
// A quick run leaves the notes, the native features and the catalog out
let isQuick = false

// The user's refreshed copy when there is one, else the shipped file
async function own($: EngineInterface, file: string) {
  return (await get($, (await dataDir($)) + '/' + file)) || (await get($, $.plugin.root + '/skills/prompt/' + file))
}

// At most one plugin line under a reply: an update, else the setup tip of a first run, else the monthly skills tip.
async function state($: EngineInterface, profile: string, vendor: string, options: PluginOptions, isQuickRun: boolean) {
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
    out.push('When the prompt runs in Claude Code, last line of the first reply only, not again after a change, in the reply language: "Tip: /skill-issue:setup (about 2 min) fits prompts to how you work."')
    markers['.setup-tip'] = { text: '', shows: '/skill-issue:setup' }
  } else {
    const tip = data + '/.skills-tip'
    if (!(await $.fs.exists(tip)) || now - (await $.fs.stat(tip)).mtimeMs > 30 * DAY) {
      out.push('When the prompt runs in Claude Code, last line of the first reply only, not again after a change, in the reply language: "Tip: /skill-issue:skills shows which skills you use, which overlap and which you are missing."')
      markers['.skills-tip'] = { text: '', shows: '/skill-issue:skills' }
    }
  }
  // The next ordinary run refreshes: starting a subagent takes a quick run's time
  if (options.refresh_docs !== false && !isQuickRun) {
    const root = $.plugin.root + '/skills/prompt/'
    const due = [
      older(await own($, 'notes/' + vendor + '.md'), 14, now) ? 'Follow ' + root + 'notes-refresh.md for ' + vendor + ', writing ' + data + '/notes/' + vendor + '.md.' : '',
      older(await own($, 'catalog.md'), 30, now) ? 'Follow ' + root + 'catalog-refresh.md, writing ' + data + '/catalog.md.' : '',
    ].filter(Boolean)
    if (due.length > 0) out.push('Refresh due: start one subagent (Agent, without run_in_background: it already runs in the background) with this brief and go on without waiting; refused, skip it, no second try: "' + due.join(' ') + '"')
  }
  return out.join('\n')
}

export async function context($: EngineInterface, request: string, options: PluginOptions, mode?: Mode, isCook = false) {
  const data = await dataDir($)
  const root = $.plugin.root + '/skills/prompt/'
  const isImprove = /^improve$/i.test(request.trim())
  const wasQuick = isQuick
  isQuick = mode === 'quick'
  if (!isImprove) last = /codex/i.test(request) ? 'codex' : /chat ?gpt|openai|\bgpt/i.test(request) ? 'openai' : /gemini/i.test(request) ? 'gemini' : /claude\.ai/i.test(request) ? 'claude-chat' : /claude api|api claude/i.test(request) ? 'claude-api' : 'claude-code'
  const vendor = VENDOR[last] ?? 'anthropic'
  const isCode = last === 'claude-code'
  const [profile, learning, notes, target, native, grill, needs] = await Promise.all([
    get($, data + '/profile.md'),
    get($, root + 'learning.md'),
    isQuick || isCook ? '' : own($, 'notes/' + vendor + '.md'),
    (isCode && !isCook) || isQuick ? get($, root + 'targets/' + last + '.md') : '',
    isCode && !isQuick && !isCook ? get($, root + 'native.md') : '',
    // The Improve button: reading the file would stop on a permission question
    isImprove ? get($, root + 'grill.md') : '',
    isQuick || isCook ? '' : get($, root + 'needs.md'),
  ])
  given = isQuick ? [last] : ['notes-' + vendor, ...(isCode ? ['claude-code'] : [])]
  const known = await memory($).catch(() => ({ text: '', level: 'growing' }))
  const level = 'level: ' + known.level + '\n' + (learning.split('\n').find(l => l.startsWith('- ' + known.level + ': '))?.replace(/^- \w+: /, '') ?? '')
  return [
    '# Context for this run',
    part('state', await state($, profile, vendor, options, isQuick).catch(() => '')),
    part('profile', profile),
    part('memory', known.text),
    ...(isCode || last === 'codex' ? [part('project', await project($).catch(() => ''))] : []),
    ...(isQuick || isCook ? [] : [part('level', level.trim())]),
    ...(target ? [part('target-' + last, target)] : []),
    ...(native ? [part('native', plain(native))] : []),
    ...(needs ? [part('needs', needs.split('\n').filter(l => l.startsWith('- ')).join('\n'))] : []),
    ...(isQuick || isCook ? [] : [part('notes-' + vendor, plain(notes))]),
    // The quick run read no type file and no catalog, which the questions and the new draft build on
    ...(grill ? [part('improve', (wasQuick ? 'The last run was quick: first call `mcp__skill-issue__load` with the type and the target of that prompt.\n\n' : '') + grill)] : []),
  ].join('\n\n')
}

export async function load($: EngineInterface, types: string[], target: string, needs: string[] = []) {
  const root = $.plugin.root + '/skills/prompt/'
  // An app prompt builds on the task file
  const known = (types.includes('app') ? ['app', 'task'] : types).filter(t => TYPES.includes(t)).slice(0, 2)
  if (TARGETS.includes(target)) last = target
  const vendor = VENDOR[target] ?? 'anthropic'
  // What the user wants and does not say: for work that builds something, not for a question, a text or a release
  const isBuilt = !isQuick && types.some(t => ['app', 'task', 'design'].includes(t))
  const [files, where, native, notes, catalog, unsaid] = await Promise.all([
    Promise.all(known.map(async t => part('type-' + t, await get($, root + 'types/' + t + '.md')))),
    TARGETS.includes(target) && !given.includes(target) ? get($, root + 'targets/' + target + '.md') : '',
    !isQuick && target === 'claude-code' && !given.includes(target) ? get($, root + 'native.md') : '',
    isQuick || given.includes('notes-' + vendor) ? '' : own($, 'notes/' + vendor + '.md'),
    isQuick || needs.length === 0 ? '' : own($, 'catalog.md'),
    isBuilt ? get($, root + 'unsaid.md') : '',
  ])
  await touch($, known).catch(() => undefined)
  given = [...given, ...(isQuick ? [] : ['notes-' + vendor]), target]
  return [
    ...files,
    ...(unsaid ? [part('unsaid', unsaid)] : []),
    ...(where ? [part('target-' + target, where)] : []),
    ...(native ? [part('native', plain(native))] : []),
    ...(notes ? [part('notes-' + vendor, plain(notes))] : []),
    ...(catalog ? [part('catalog', 'Audits as of ' + (catalog.match(/^updated: (\S+)/m)?.[1] ?? 'unknown') + '\n' + (compact(catalog, needs) || 'No line for these needs'))] : []),
  ].join('\n\n')
}

// The reply is out: a marker is written only for a line it really shows.
export async function shown($: EngineInterface, reply: string) {
  const data = await dataDir($)
  const due = markers
  markers = {}
  for (const [file, { text, shows }] of Object.entries(due)) if (reply.includes(shows)) await $.fs.write(data + '/' + file, text)
}
