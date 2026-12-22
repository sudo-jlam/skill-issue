import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptSubmitInput } from 'claude-code'

import type { Ready } from '../types'

const ready = atom({ plugin: 'skill-issue', key: 'ready' } as const, null as Ready | null)

// The conversation before /prompt: how many rows it held and which was the last, to take the run out of it on Here
type Row = { role: string; text: string }
type Before = { count: number; last: string }
const mark = (row?: Row) => (row ? row.role + ':' + row.text : '')
// The request says which app the prompt is for
let isAppNamed = false
let before: Before | undefined
let isOurs = false
// The turn already answered something before /prompt started
let hasStepped = false
// The last reply was ours: the message after it may ask for a change to the prompt ("make it shorter")
let isAfter = false
let isFollowing = false
// The last prompt had a run command, so a changed one has it too
let wasCode = false
// The rows counted before the last run: Improve and a changed prompt carry that run on, so Here takes every round out
let carried: Before | undefined
// The last plan shown, for a changed prompt that still reads it
let lastPlan: Ready['plan']
export const running = () => isOurs
let answer = ''
// What the filled prompt asks for, until its own turn ends
type Boost = Pick<Ready, 'effort' | 'model'>
let next: (Boost & { text: string }) | undefined
let boost: Boost | undefined
export const boosted = () => ({ ...(boost?.effort ? { effort: boost.effort as 'high' } : {}), ...(boost?.model ? { model: boost.model } : {}) })

type Block = { text: string; start: number; end: number }
// Every closed fenced block of a reply. A fence closes on one at least as long, so a block can hold shorter fences.
export const blocks = (reply: string) => {
  const found: Block[] = []
  let open: { fence: string; from: number; start: number } | undefined
  let at = 0
  for (const line of reply.split('\n')) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (!open) {
      if (m) open = { fence: m[1] ?? '', from: at + line.length + 1, start: at }
    } else if (m && m[1]?.[0] === open.fence[0] && (m[1]?.length ?? 0) >= open.fence.length && !m[2]?.trim()) {
      found.push({ text: reply.slice(open.from, Math.max(open.from, at - 1)).trim(), start: open.start, end: at + line.length })
      open = undefined
    }
    at += line.length + 1
  }
  return found
}

const RUN = /`cd ("[^"`]+"|[^\s`]+) && claude([^`]*)`/g
// The run command stands outside the blocks: a prompt can hold one of its own
const runLine = (reply: string, all: Block[]) => [...reply.matchAll(RUN)].find(m => !all.some(b => m.index >= b.start && m.index < b.end))
const pick = (text: string, re: RegExp) => text.match(re)?.[1]

// All the buttons need, read from the reply the person sees, so the model types nothing twice.
export const parse = (reply: string): Omit<Ready, 'path'> | null => {
  const all = blocks(reply)
  const run = runLine(reply, all)
  // The prompt sits right above the run command; without one (another app) it is the longest block.
  const above = run ? all.filter(b => b.end <= (run.index ?? 0)).pop() : undefined
  const prompt = above ?? [...all].sort((a, b) => b.text.length - a.text.length)[0]
  if (!prompt?.text) return null
  const flags = run?.[2] ?? ''
  // A loop's plan: the block right under "Plan file: `<path>`"
  const plan = all.find(b => b !== prompt && /Plan file: `[^`]+`\s*$/.test(reply.slice(0, b.start)))
  const planPath = plan && reply.slice(0, plan.start).match(/Plan file: `([^`]+)`\s*$/)?.[1]
  return {
    text: prompt.text,
    folder: run?.[1]?.replace(/^"|"$/g, ''),
    name: pick(flags, /-n "([^"`]{1,60})"/) ?? 'Prompt',
    effort: pick(flags, /--effort (low|medium|high|xhigh|max)\b/),
    model: pick(flags, /--model ([a-z][\w.-]{1,40})/),
    isPlanMode: /--permission-mode plan\b/.test(flags) || undefined,
    skill: run ? pick(reply.slice(prompt.end), /https:\/\/(?:www\.)?skills\.sh\/([\w.-]+\/[\w.-]+\/[\w.-]+)/) : undefined,
    plan: plan && planPath && /^(~|\/)[^\0]*\.md$/.test(planPath) && !planPath.includes('..') ? { path: planPath, text: plan.text } : undefined,
  }
}

export const slug = (name: string) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'prompt'

type Install = { argv: string[]; plugin?: string; isCommand: boolean }
// The install command comes from the audited sources, never from the reply: a page the model read could have changed it.
export const installOf = (skill: string, sources: string[]): Install | undefined => {
  const [owner = '', repo = '', name = ''] = skill.split('/')
  for (const source of sources) {
    for (const line of source.split('\n')) {
      if (!line.includes('**' + name + '** (' + owner + '/' + repo + ')')) continue
      const command = pick(line, /install: `((?:claude plugin install|npx skills add) [\w./@ -]+)`/)
      if (command) return { argv: command.split(' '), plugin: pick(command, /^claude plugin install ([\w.-]+)/), isCommand: line.includes('invoke: /command only') }
    }
    if (source.includes('"id":"' + skill + '"')) return { argv: ['npx', 'skills', 'add', owner + '/' + repo, '--skill', name, '-a', 'claude-code', '-g', '-y'], isCommand: false }
  }
  return undefined
}

export const withSkill = (text: string, name: string, how: Install) => {
  const full = (how.plugin ? how.plugin + ':' : '') + name
  // A command runs only at the start of a message, so it stays first
  if (text.startsWith('/')) return text + '\n\n' + (how.isCommand ? 'Read the SKILL.md of the ' + full + ' skill first and follow it.' : 'Use the ' + full + ' skill.')
  return how.isCommand ? '/' + full + ' ' + text : 'Use the ' + full + ' skill.\n\n' + text
}

const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'"
const args = (r: Ready) => ['claude', '-n', r.name, ...(r.model ? ['--model', r.model] : []), ...(r.effort ? ['--effort', r.effort] : []), ...(r.isPlanMode ? ['--permission-mode', 'plan'] : [])]
const shellPath = (p: string) => (p === '~' ? '"$HOME"' : p.startsWith('~/') ? '"$HOME"' + quote(p.slice(1)) : quote(p))
export const command = (r: Ready, claude?: string) =>
  ['cd', shellPath(r.folder ?? '~'), '&&', ...args(r).map((a, i) => (i === 0 ? (claude ? quote(claude) : a) : a.startsWith('-') ? a : quote(a))), '"$(cat ' + quote(r.path) + ')"'].join(' ')

// This session's tab in herdr's own listing: the new one opens right after it
export const place = (listing: string, terminal: string) => {
  const { spaces = [] } = JSON.parse(listing) as { spaces?: { id: string; tabs: { id: string; terminals: { terminal: string }[] }[] }[] }
  for (const s of spaces) {
    const i = s.tabs.findIndex(t => t.terminals.some(x => x.terminal === terminal))
    if (i >= 0) return { space: s.id, index: i + 2 }
  }
  return undefined
}

async function dataDir($: EngineInterface) {
  return (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA ?? ''
}
// Undefined when the home folder is unknown, as on Windows without sh
async function absolute($: EngineInterface, path: string) {
  if (!path.startsWith('~')) return path
  const home = (await $.process.run(['sh', '-c', 'printf %s "$HOME"']).catch(() => undefined))?.stdout
  return home ? home + path.slice(1) : undefined
}

export async function submitted($: EngineInterface, e: PromptSubmitInput) {
  // Typed or delivered while a turn runs: the run is no longer alone, so its rows stay
  if (e.turnId) {
    before = carried = undefined
    return
  }
  await update($, ready, () => null)
  isOurs = false
  answer = ''
  boost = undefined
  hasStepped = false
  // Sent as filled, or edited after its opening words: still this prompt
  if (next && e.text.trim().startsWith(next.text.slice(0, 80))) boost = next
  next = undefined
  isFollowing = isAfter && !boost
  isAfter = false
  carried = isFollowing ? before : undefined
  const rows = await $.session.messages({ id: await $.session.id() }).catch(() => undefined)
  before = Array.isArray(rows) ? { count: rows.length, last: mark(rows.at(-1)) } : undefined
}

export function started(request: string) {
  isOurs = true
  wasCode = false
  isFollowing = false
  const isImprove = /^improve$/i.test(request.trim())
  if (isImprove) before = carried ?? before
  if (hasStepped) before = undefined
  if (!isImprove) isAppNamed = /chat ?gpt|openai|\bgpt|codex|gemini|claude\.ai|\bapi\b/i.test(request)
}

// The turn did work besides /prompt's own reading: taking the run out would take that work with it.
export function worked(tool: string) {
  if (/^(Edit|Write|NotebookEdit|Agent|mcp__(?!skill-issue__).*)$/.test(tool) || (!isOurs && /^(Bash|REPL)$/.test(tool))) before = carried = undefined
}

export function stepped(text: string) {
  if (text.trim()) hasStepped = true
  const all = blocks(text)
  // A changed prompt comes back the way /prompt delivers one: its block first, or its run command
  if (all.length > 0 && (isOurs || (isFollowing && (runLine(text, all) || (!wasCode && /^\s*(`{3}|~{3})/.test(text)))))) answer = text
}

export function ended() {
  boost = undefined
  isAfter = isOurs || (isFollowing && answer !== '')
  if (isFollowing && answer) before = carried
  isOurs = false
  isFollowing = false
  return isAfter ? answer : ''
}

export async function offer($: EngineInterface, reply: string) {
  const found = parse(reply)
  if (!found) return
  wasCode = !!found.folder
  if (!found.plan && lastPlan && found.text.includes(lastPlan.path)) found.plan = lastPlan
  lastPlan = found.plan
  const stamp = new Date(await $.clock.now()).toISOString().slice(5, 16).replace(/\D/g, '')
  const path = (await dataDir($)) + '/prompts/' + slug(found.name) + '-' + stamp + '.md'
  await $.fs.write(path, found.text + '\n')
  // A prompt for another project names that project's files. The home folder means no project.
  const folder = (await absolute($, found.folder ?? '~'))?.replace(/\/+$/, '')
  const cwd = await $.session.cwd().catch(() => undefined)
  const isElsewhere = found.folder !== undefined && found.folder !== '~' && !!folder && !!cwd && !(cwd + '/').startsWith(folder + '/')
  await update($, ready, () => ({ ...found, path, isAppNamed, isElsewhere: isElsewhere || undefined }))
}

type Press = { surface: 'terminal' | 'desktop' | 'mobile' | 'vscode' }

async function copy($: EngineInterface, text: string, { surface }: Press, said: string) {
  const out = await $.ui.copy({ text, surface }).catch(() => ({ isCopied: false }))
  $.ui.toast(out.isCopied ? said : 'Not copied: select the text above')
}

// Pressing a delivery approves the plan shown above it. A file already there is kept beside the new one.
async function savePlan($: EngineInterface, r: Ready) {
  if (!r.plan) return
  const path = await absolute($, r.plan.path)
  if (!path) return $.ui.toast('Plan not saved: copy it from the reply to ' + r.plan.path)
  const text = r.plan.text + '\n'
  try {
    if (await $.fs.exists(path)) {
      const old = await $.fs.read(path)
      if (old === text) return
      await $.fs.write(path + '.bak', old)
    }
    await $.fs.write(path, text)
  } catch {
    $.ui.toast('Plan not saved: copy it from the reply to ' + r.plan.path)
  }
}

// The run's reading and drafting leave the conversation, so the prompt is carried out without them.
async function clearRun($: EngineInterface) {
  const kept = before
  before = undefined
  if (!kept) return
  const id = await $.session.id()
  const rows = await $.session.messages({ id })
  if (!Array.isArray(rows) || rows.length <= kept.count) return
  // Compacted meanwhile: the rows are no longer the ones counted
  if (mark(rows[kept.count - 1]) !== kept.last) return
  const done = await $.session.load(kept.count > 0 ? { id, messages: rows.slice(0, kept.count) } : { messages: [] }).catch(() => ({ skip: 'refused' }))
  if (!done.skip) $.ui.toast('The work of /prompt was taken out of this conversation')
}

async function here($: EngineInterface, r: Ready, press: Press) {
  await savePlan($, r)
  await clearRun($)
  // /effort and /model would save a new default for every later session: this turn alone gets them
  const text = (r.isPlanMode ? '/plan ' : '') + r.text
  next = { text, effort: r.effort, model: r.model }
  const box = await $.prompt.fill({ text })
  if (!box.isFilled) await copy($, text, press, 'Copied: paste it in the box')
  await update($, ready, () => null)
}

async function herdr($: EngineInterface, r: Ready, folder: string) {
  const terminal = (await $.process.run(['sh', '-c', 'printf %s "$HC_TERMINAL_ID"'])).stdout
  if (!terminal) return false
  const at = place((await $.process.run(['herdr-app', 'ls'])).stdout, terminal)
  if (!at) return false
  const made = await $.process.run(['herdr-app', 'do', 'tab.new', '--space', at.space, '--focus', 'false', '--name', r.name, '--folder', folder, '--argv', JSON.stringify(args(r)), '--task', r.text])
  if (made.exitCode !== 0) return false
  // The session runs from here on: a move that fails only leaves its tab last
  const tab = pick(made.stdout, /"tab":\s*"([^"]+)"/)
  if (tab) {
    await $.process.run(['herdr-app', 'do', 'tab.move', '--id', tab, '--index', String(at.index)]).catch(() => undefined)
    await $.process.run(['herdr-app', 'do', 'tab.select', '--id', tab]).catch(() => undefined)
  }
  return true
}

async function launch($: EngineInterface, r: Ready, press: Press) {
  await savePlan($, r)
  const folder = await absolute($, r.folder ?? '~')
  // A new terminal does not always find claude: this session's PATH does
  const claude = (await $.process.run(['sh', '-c', 'command -v claude']).catch(() => undefined))?.stdout.trim()
  const isOpen =
    (folder !== undefined && (await herdr($, r, folder).catch(() => false))) ||
    (await $.process.run(['sh', $.plugin.root + '/scripts/launch.sh', command(r, claude)]).catch(() => undefined))?.exitCode === 0
  if (isOpen) $.ui.toast('Claude starts in ' + r.folder)
  else await copy($, command(r), press, 'No terminal found. Command copied: paste it in one')
  await update($, ready, () => null)
}

async function install($: EngineInterface, r: Ready) {
  const data = await dataDir($)
  const files = await Promise.all([data + '/catalog.md', $.plugin.root + '/skills/prompt/catalog.md'].map(p => $.fs.read(p).catch(() => '')))
  const keys = (await $.store.keys()).filter(k => k.startsWith('search:'))
  const hits = await Promise.all(keys.map(async k => ((await $.store.get(k)) as { text: string }).text))
  const how = installOf(r.skill ?? '', [...files, ...hits])
  const name = r.skill?.split('/').pop() ?? ''
  if (!how) return $.ui.toast(name + ' is not in the audited list')
  $.ui.toast('Installing ' + name + '…')
  const run = await $.process.run(how.argv, { timeoutMs: 120_000 }).catch(() => undefined)
  if (run?.exitCode !== 0) return $.ui.toast(name + ' did not install')
  const text = withSkill(r.text, name, how)
  await $.fs.write(r.path, text + '\n')
  // A plugin is live in a new session only
  await update($, ready, now => (now?.path === r.path ? { ...r, text, skill: undefined, isNewOnly: how.plugin ? true : undefined } : now))
  $.ui.toast(name + ' installed: the prompt now uses it')
}

async function improve($: EngineInterface) {
  await update($, ready, () => null)
  await $.command.run({ command: 'skill-issue:prompt', args: 'improve' })
}

// A digit typed in an empty box presses its button. When more text follows at once, it was the start of a reply
// ("3 things to change"): the digit goes back in the box and the button does nothing.
async function isTyping($: EngineInterface, digit: number) {
  const draft = () => $.prompt.read().then(b => b.text, () => '')
  // A press by digit starts from an empty box, so a longer draft means a click. One or two characters are fast typing.
  if ((await draft()).length > 2) return false
  await $.clock.sleep(350)
  const text = await draft()
  if (text) await $.prompt.fill({ text: digit + text })
  return text !== ''
}

// The best one first. What opens a session or installs has no digit.
export function buttons($: EngineInterface, r: Ready) {
  const canRunHere = !r.isNewOnly && !r.isElsewhere && !(r.isPlanMode && r.text.startsWith('/'))
  const inPlace = { key: 'here', label: r.folder ? 'Here' : 'Do it here', run: (press: Press) => here($, r, press) }
  // A lesson or a letter with no app named: the Claude already open can write it
  const isFirst = !r.folder && r.isAppNamed === false
  const digits = [
    ...((r.folder && canRunHere) || isFirst ? [inPlace] : []),
    { key: 'copy', label: 'Copy', run: async (press: Press) => (await savePlan($, r), copy($, r.text, press, 'Copied')) },
    { key: 'improve', label: 'Improve', run: () => improve($) },
    ...(r.folder || isFirst ? [] : [inPlace]),
  ]
  return [
    ...digits.map((b, i) => ({
      ...b,
      hotkey: String(i + 1) as string | undefined,
      run: async (press: Press) => {
        if (!(await isTyping($, i + 1))) await b.run(press)
      },
    })),
    ...(r.folder ? [{ key: 'launch', label: 'New session', hotkey: undefined, run: (press: Press) => launch($, r, press) }] : []),
    ...(r.skill ? [{ key: 'install', label: 'Install ' + r.skill.split('/').pop(), hotkey: undefined, run: () => install($, r) }] : []),
  ]
}
