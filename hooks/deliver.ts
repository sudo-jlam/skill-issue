import { atom, read, update } from 'claude-code'
import type { EngineInterface, PromptSubmitInput } from 'claude-code'

import type { Ready } from '../types'
import { approve, begun, leave } from './cook'
import { isId, isKnown } from './owners'
import { absolute, dataDir, inside, quote, shellPath, slug } from './lib'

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
// The message is the prompt a button filled in, not something the person says
export const isFilled = () => boost !== undefined
export const boosted = () => ({ ...(boost?.effort ? { effort: boost.effort as 'high' } : {}), ...(boost?.model ? { model: boost.model } : {}) })

type Block = { text: string; start: number; end: number }
// Every closed fenced block of a reply. A fence closes on one at least as long, so a block can hold shorter fences. One
// of the same length that names a language opens a block inside, as models write it
export const blocks = (reply: string) => {
  const found: Block[] = []
  let open: { fence: string; from: number; start: number } | undefined
  let depth = 0
  let at = 0
  for (const line of reply.split('\n')) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
    if (!open) {
      if (m) open = { fence: m[1] ?? '', from: at + line.length + 1, start: at }
    } else if (m && m[1] === open.fence && m[2]?.trim()) {
      depth++
    } else if (m && m[1]?.[0] === open.fence[0] && (m[1]?.length ?? 0) >= open.fence.length && !m[2]?.trim() && depth > 0) {
      depth--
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
    // A first "-" would be read as an option of claude
    text: prompt.text.replace(/^(?=-)/, ' '),
    folder: run?.[1]?.replace(/^"|"$/g, ''),
    name: pick(flags, /-n "([^"`]{1,60})"/) ?? 'Prompt',
    effort: pick(flags, /--effort (low|medium|high|xhigh|max)\b/),
    model: pick(flags, /--model ([a-z][\w.-]{1,40})/),
    isPlanMode: /--permission-mode plan\b/.test(flags) || undefined,
    skill: run ? pick(reply.slice(prompt.end), /https:\/\/(?:www\.)?skills\.sh\/([\w.-]+\/[\w.-]+\/[\w.-]+)/) : undefined,
    plan: plan && planPath && /^~\/\.claude\/plans\/[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.md$/u.test(planPath) ? { path: planPath, text: plan.text } : undefined,
  }
}

// The version of the skills.sh installer this was checked with
const SKILLS = '1.12.2'
type Install = { argv: string[]; plugin?: string; isCommand: boolean }
// The install command comes from the audited sources, never from the reply: a page the model read could have changed it.
export const installOf = (skill: string, catalog: string, answers: string[] = []): Install | undefined => {
  const [owner = '', repo = '', name = ''] = skill.split('/')
  for (const line of catalog.split('\n')) {
    if (!line.includes('**' + name + '** (' + owner + '/' + repo + ')')) continue
    const command = pick(line, /install: `((?:claude plugin install|npx skills add) [\w./@ -]+)`/)
    if (command) return { argv: command.split(' '), plugin: pick(command, /^claude plugin install ([\w.-]+)/), isCommand: line.includes('invoke: /command only') }
  }
  // An answer is text of strangers: it only says that the skill exists, and the command is ours
  if (isKnown(owner) && isId(skill) && answers.some(a => a.includes('"id":"' + skill + '"'))) return { argv: ['npx', 'skills', 'add', owner + '/' + repo, '--skill', name, '-a', 'claude-code', '-g', '-y'], isCommand: false }
  return undefined
}

export const withSkill = (text: string, name: string, how: Install) => {
  const full = (how.plugin ? how.plugin + ':' : '') + name
  // A command runs only at the start of a message, so it stays first
  if (text.startsWith('/')) return text + '\n\n' + (how.isCommand ? 'Read the SKILL.md of the ' + full + ' skill first and follow it.' : 'Use the ' + full + ' skill.')
  return how.isCommand ? '/' + full + ' ' + text : 'Use the ' + full + ' skill.\n\n' + text
}

// The name comes from the reply: it never becomes an option of its own
const args = (r: Ready) => ['claude', '-n', r.name.replace(/^[-\s]+/, '') || 'Prompt', ...(r.model ? ['--model', r.model] : []), ...(r.effort ? ['--effort', r.effort] : []), ...(r.isPlanMode ? ['--permission-mode', 'plan'] : [])]
export const command = (r: Ready, claude?: string) =>
  ['cd', shellPath(r.folder ?? '~'), '&&', ...args(r).map((a, i) => (i === 0 ? (claude ? quote(claude) : a) : /^--?[a-z-]+$/.test(a) ? a : quote(a))), '"$(cat ' + quote(r.path) + ')"'].join(' ')

// This session's tab in herdr's own listing: the new one opens right after it
export const place = (listing: string, terminal: string) => {
  const { spaces = [] } = JSON.parse(listing) as { spaces?: { id: string; tabs: { id: string; terminals: { terminal: string }[] }[] }[] }
  for (const s of spaces) {
    const i = s.tabs.findIndex(t => t.terminals.some(x => x.terminal === terminal))
    if (i >= 0) return { space: s.id, index: i + 2 }
  }
  return undefined
}

// Nobody wrote it
export const isAlone = (e: PromptSubmitInput) => e.origin?.kind === 'task-notification' || e.origin?.kind === 'scheduled-trigger'

export async function submitted($: EngineInterface, e: PromptSubmitInput) {
  // Typed or delivered while a turn runs: the run is no longer alone, so its rows stay
  if (e.turnId) {
    before = carried = undefined
    return
  }
  // The report of a background task or a scheduled prompt is not the person turning to something else: the buttons
  // stay. Its rows stay too
  if (isAlone(e)) {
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

// Commands that only look around, each part of a line. Anything not known here is work
const LOOKS = /^(cd|ls|true|cat|df|free|nproc|uname|fc-list|realpath|date(?!.*\s(-s|--set))|head|tail|e?grep|rg|wc|pwd|file|stat|which|command -v|test|echo|printf|sort(?!.*\s(-\w*o|--output))|tree(?!.*\s-o)|du|jq|cut|sed -n [\d,$]+p|find(?!.*\s-(delete|exec|ok|fprint|fls))|git (status|log|diff|show|rev-parse|ls-files)(?!.*\s--output)|gh (auth status|(pr|repo|issue) (list|view))|claude plugin list|[\w.-]+ (-V|--?version)$|(node|npm|git|python3?) -v$)(?=\s|$)/
const looks = (command: string) => {
  // A range of lines in quotes is still only a range
  const line = command.replace(/(sed -n )(['"])([\d,$]+p)\2/g, '$1$3').replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, 'q').replace(/\d?>&\d|&?\d?>\s*\/dev\/null/g, ' ')
  return !/`|\$\(|\\["']|(^|\s)#/.test(command) && !/[<>]|(^|[^&])&([^&]|$)/.test(line) && line.split(/&&|\|\||[;|\n]/).every(part => !part.trim() || LOOKS.test(part.trim()))
}
// The turn did more than read: taking the run out would take that work with it
export function worked(isQuiet: boolean, command?: string) {
  if (!isQuiet && !(command !== undefined && looks(command))) before = carried = undefined
}

export function stepped(text: string) {
  if (text.trim()) hasStepped = true
  const all = blocks(text)
  // A changed prompt comes back the way /prompt delivers one: its block first, or its run command
  if (all.length > 0 && (isOurs || (isFollowing && (runLine(text, all) || (!wasCode && /^\s*(`{3}|~{3})/.test(text)))))) answer = text
}

// hasPlan: this turn drew a plan of /cook. A turn about something else is no part of the run, and the run is not cut
// around it: from then on everything stays
export function ended(hasPlan = false) {
  boost = undefined
  isAfter = isOurs || (isFollowing && (answer !== '' || hasPlan))
  if (!isOurs) before = isAfter ? carried : undefined
  isOurs = false
  isFollowing = false
  return isAfter ? answer : ''
}

// The project's own folder: a prompt for another one is not offered here. The home folder means no project.
async function elsewhere($: EngineInterface, where?: string) {
  const folder = (await absolute($, where ?? '~'))?.replace(/\/+$/, '')
  const cwd = await $.session.cwd().catch(() => undefined)
  return (where !== undefined && where !== '~' && !!folder && !!cwd && inside(folder, cwd) === undefined) || undefined
}

export async function offerCook($: EngineInterface, r: Ready) {
  wasCode = true
  const path = (await dataDir($)) + '/prompts/cook-' + slug(r.name) + '.md'
  await $.fs.write(path, r.text + '\n')
  const isElsewhere = await elsewhere($, r.folder)
  await update($, ready, () => ({ ...r, path, isElsewhere }))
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
  const isElsewhere = await elsewhere($, found.folder)
  await update($, ready, () => ({ ...found, path, isAppNamed, isElsewhere }))
}

// The plan an earlier press wrote
let written: { path: string; text: string } | undefined

type Press = { surface: 'terminal' | 'desktop' | 'mobile' | 'vscode' }

async function copy($: EngineInterface, text: string, { surface }: Press, said: string) {
  const out = await $.ui.copy({ text, surface }).catch(() => ({ isCopied: false }))
  $.ui.toast(out.isCopied ? said : 'Not copied: select the text above')
  return out.isCopied
}

// Pressing a delivery approves the plan shown above it. A file already there is kept beside the new one.
// False: the plan is nowhere on the disk, so nothing that reads it may start
async function savePlan($: EngineInterface, r: Ready) {
  if (!r.plan) return true
  const path = await absolute($, r.plan.path)
  const text = r.plan.text + '\n'
  try {
    if (!path) throw new Error('no home folder')
    const old = (await $.fs.exists(path)) ? await $.fs.read(path) : undefined
    // Written by an earlier press: the work may have ticked it since
    const isThere = old !== undefined && (old === text || (written?.path === path && written.text === text))
    if (old !== undefined && !isThere) {
      const isKept = await $.fs.exists(path + '.bak')
      await $.fs.write(path + (isKept ? '.' + (await $.clock.now()) : '') + '.bak', old)
    }
    if (!isThere) await $.fs.write(path, text)
    written = { path, text }
    if (r.cook) await begun($, r.plan.path, r.cook.isNew)
    return true
  } catch {
    $.ui.toast('The plan could not be written to ' + r.plan.path + ': nothing was started')
    return false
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
  return !done.skip
}

// Something half written stays in the box: a click must not replace it
async function isWriting($: EngineInterface) {
  const draft = await $.prompt.read().then(b => b.text, () => '')
  if (draft.trim()) $.ui.toast('Your message is still in the box: clear it, then press again')
  return draft.trim() !== ''
}

async function here($: EngineInterface, r: Ready, press: Press) {
  if (await isWriting($)) return
  if (!(await savePlan($, r))) return
  // Between two chapters the person may have said what they want next
  const { text } = r
  const box = await $.prompt.fill({ text })
  if (box.isFilled && !r.cook?.isStarted && (await clearRun($))) $.ui.toast(r.cook ? 'The questions left this conversation: the plan holds your answers' : 'The work of /prompt was taken out of this conversation')
  // /effort and /model would save a new default for every later session: this turn alone gets them
  next = { text, effort: r.effort, model: r.model }
  if (box.isFilled) $.ui.toast('Press Enter to start')
  else if (!(await copy($, text, press, 'Copied: paste it in the box'))) return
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
  if (!(await savePlan($, r))) return
  const folder = await absolute($, r.folder ?? '~')
  // A new terminal does not always find claude: this session's PATH does
  const claude = (await $.process.run(['sh', '-c', 'command -v claude']).catch(() => undefined))?.stdout.trim()
  const isOpen =
    (folder !== undefined && (await herdr($, r, folder).catch(() => false))) ||
    (await $.process.run(['sh', $.plugin.root + '/scripts/launch.sh', command(r, claude)]).catch(() => undefined))?.exitCode === 0
  if (isOpen) $.ui.toast('Claude starts in ' + r.folder)
  else if (!(await copy($, command(r), press, 'No terminal found. Command copied: paste it in one'))) return
  await update($, ready, () => null)
}

async function install($: EngineInterface, r: Ready) {
  // The refreshed copy of the catalog was written by a model that read the web, and an old answer may no longer pass
  const shipped = await $.fs.read($.plugin.root + '/skills/prompt/catalog.md').catch(() => '')
  const keys = (await $.store.keys()).filter(k => k.startsWith('search:'))
  const now = await $.clock.now()
  const hits = await Promise.all(keys.map(async k => (await $.store.get(k)) as { at: number; text: string } | undefined))
  const how = installOf(r.skill ?? '', shipped, hits.flatMap(h => (h && now - h.at < 86_400_000 ? [h.text] : [])))
  const name = r.skill?.split('/').pop() ?? ''
  if (!how) return $.ui.toast(name + ' is not in the audited list: install it from its page')
  $.ui.toast('Installing ' + name + '…')
  // Away from the open project: npx would take its own copy of the tool, or its registry, from there
  const argv = how.argv[0] === 'npx' && how.argv[1] === 'skills' ? ['npx', '-y', 'skills@' + SKILLS, ...how.argv.slice(2)] : how.argv
  const run = await $.process.run(argv, { timeoutMs: 120_000, cwd: await dataDir($) }).catch(() => undefined)
  if (run?.exitCode !== 0) return $.ui.toast(name + ' did not install')
  const text = withSkill(r.text, name, how)
  await $.fs.write(r.path, text + '\n')
  // A plugin is live in a new session only
  await update($, ready, now => (now?.path === r.path ? { ...r, text, skill: undefined, isNewOnly: how.plugin ? true : undefined } : now))
  $.ui.toast(name + ' installed: the prompt now uses it')
}

async function improve($: EngineInterface, r: Ready) {
  await update($, ready, () => null)
  // It did not start: the prompt is still the one to use
  await $.command.run({ command: 'skill-issue:prompt', args: 'improve' }).catch(() => update($, ready, now => now ?? r))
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

function cookButtons($: EngineInterface, r: Ready) {
  // A long conversation reads everything again at each step: a big project goes on in a new one
  const isBig = (r.cook?.chapters ?? 0) >= 4 && !!r.cook?.isStarted
  const canRunHere = !r.isElsewhere && !isBig
  const go = async (press: Press, how: { stops?: 'none' | 'chapter'; isNew?: boolean }) => {
    if (canRunHere && !how.isNew && (await isWriting($))) return
    const wanted = await approve($, r, how.stops)
    if (!wanted) return
    if (canRunHere && !how.isNew) {
      await here($, wanted, press)
    } else {
      await launch($, wanted, press)
      await leave($)
    }
  }
  return digits($, r, [
    { key: 'here', label: r.cook?.isStarted ? 'Continue' : 'Start', run: press => go(press, {}) },
    ...(canRunHere ? [{ key: 'launch', label: 'New session', run: (press: Press) => go(press, { isNew: true }) }] : []),
    ...(r.cook?.hasMore ? [r.cook.hasStops ? { key: 'full', label: 'No stops', run: (press: Press) => go(press, { stops: 'none' }) } : { key: 'parts', label: 'Stop after each chapter', run: (press: Press) => go(press, { stops: 'chapter' }) }] : []),
  ])
}

type Choice = { key: string; label: string; run: (press: Press) => Promise<unknown> }
// Each button by its place in the row. A digit that starts a sentence is caught by isTyping
let busy = ''
function digits($: EngineInterface, r: Ready, all: Choice[]) {
  return all.map((b, i) => ({
    ...b,
    hotkey: String(i + 1) as string | undefined,
    run: async (press: Press) => {
      if (await isTyping($, i + 1)) return
      // A double click: the question of the first one is open, or it did its work and the button is gone
      if (busy === r.path) return
      busy = r.path
      try {
        if ((await read($, ready))?.path === r.path) await b.run(press)
      } finally {
        busy = ''
      }
    },
  }))
}

// The best one first. Only what installs has no digit.
export function buttons($: EngineInterface, r: Ready) {
  if (r.cook) return cookButtons($, r)
  // In a wide window "/plan" may open a side panel and keep the permissions, so Claude could edit while it plans
  const canRunHere = !r.isNewOnly && !r.isElsewhere && !r.isPlanMode
  const inPlace = { key: 'here', label: r.folder ? 'Here' : 'Do it here', run: (press: Press) => here($, r, press) }
  // A lesson or a letter with no app named: the Claude already open can write it
  const isFirst = !r.folder && r.isAppNamed === false
  return [
    ...digits($, r, [
      ...((r.folder && canRunHere) || isFirst ? [inPlace] : []),
      { key: 'copy', label: 'Copy', run: async press => { if (await savePlan($, r)) await copy($, r.text, press, 'Copied') } },
      { key: 'improve', label: 'Improve', run: () => improve($, r) },
      ...(r.folder ? [{ key: 'launch', label: 'New session', run: (press: Press) => launch($, r, press) }] : isFirst ? [] : [inPlace]),
    ]),
    ...(r.skill ? [{ key: 'install', label: 'Install ' + r.skill.split('/').pop(), hotkey: undefined, run: () => install($, r) }] : []),
  ]
}
