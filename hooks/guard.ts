import type { EngineInterface } from 'claude-code'

import { inside } from './lib'

// Tests that passed stay as strict as they were: new cases are free, anything weaker waits for the user's yes

const GENERATED = /(^|\/)(__pycache__|node_modules|\.pytest_cache|dist|build|coverage|test-results|playwright-report|blob-report|\.vitest)\/|\.(pyc|snap|log|png)$/
// What decides which tests run, and how
const isSetup = (file: string) => /(^|\/)(conftest\.py|pytest\.ini|tox\.ini|pyproject\.toml|setup\.cfg|\.mocharc\.\w+|(jest|vitest|playwright|cypress|karma)\.config\.\w+)$/.test(file)
export const isTest = (file: string) => !GENERATED.test(file) && (isSetup(file) || /(^|\/)package\.json$/.test(file) || /(^|[/_.-])(tests?|specs?|__tests__)([/_.-]|$)/i.test(file) || /[a-z0-9](Tests?|Spec)\.\w+$/.test(file) || /(^|\/)(Makefile|(smoke|e2e)[\w-]*\.\w+)$|\.cy\.\w+$/.test(file))

// New cases next to the old ones are fine. Every old line must still be there, in its order (imports aside), and
// nothing added may skip a test or end it early
const SHORTCUT = /\b(test|it|describe|suite|context|bench)(\.\w+)*\.(skip\w*|only|todo|failing|fails)\b|@[\w.]*\b(skip\w*|xfail|disabled|ignore)\b|\bpytestmark\b|#\[ignore|\b(xit|xdescribe|xtest|fdescribe|fit|skipTest|t\.Skip\w*)\s*\(|^\s*(pytest\.skip|(sys\.|process\.)?exit|raise SystemExit)\b/i
// Before an old line these can switch it off: a comment or a string left open, a condition, an early return
const SWALLOWS = /^\s*(\/\*(?!.*\*\/)|"""(?!.*""")|'''(?!.*''')|=begin|#if\b|if\s*\(?\s*(false|0|true|1)\b|return\b)/i
const IMPORT = /^\s*(import|from|use|using|#include)\b|^\s*(const|let|var)\b.*\brequire\(/
// A second case of the same name takes the place of the first
const CASE = /^\s*(?:async\s+)?(?:def|func|fn|function)\s+(\w+)/
export const onlyAdds = (was: string, now: string) => {
  const lines = (text: string) => text.split(/\r?\n/).map(l => l.trimEnd()).filter(l => l.trim() && !IMPORT.test(l))
  const old = lines(was)
  // An import may bring more, never the same name from somewhere else
  const from = (text: string) => text.split(/\r?\n/).filter(l => IMPORT.test(l)).map(l => (l.match(/['"]([^'"]+)['"]/) ?? l.match(/^\s*(?:from|import|use|using|#include)\s+([^\s;]+)/))?.[1] ?? l.trim())
  const there = new Set(from(now))
  if (from(was).some(m => !there.has(m))) return false
  // A case counts with the class it stands in
  const named = (all: string[]) => {
    let group = ''
    return all.map(l => {
      group = l.match(/^\s*(?:export\s+)?class\s+(\w+)/)?.[1] ?? (/^\S/.test(l) ? '' : group)
      const name = l.match(CASE)?.[1]
      return name && group + '.' + name
    })
  }
  const next = lines(now)
  const cases = new Set(named(old).filter(Boolean))
  const names = named(next)
  let i = 0
  let hasReturned = false
  for (const [k, line] of next.entries()) {
    if (line === old[i]) {
      // A new helper may return; the line after it is then a new block, not the rest of an old test
      if (hasReturned && /^\s/.test(line)) return false
      hasReturned = false
      i++
      continue
    }
    if (SHORTCUT.test(line) || cases.has(names[k])) return false
    if (i < old.length && SWALLOWS.test(line)) {
      if (!/^\s*return\b/.test(line)) return false
      hasReturned = true
    } else if (/^\S/.test(line)) hasReturned = false
  }
  return i === old.length
}

// Whether a file that already passed may no longer test the same thing
export const weakens = (file: string, was: string, now: string) => {
  // These two hold much more than the tests
  const part = (text: string) => (/(pyproject\.toml|setup\.cfg)$/.test(file) ? (text.match(/^\[tool[.:]pytest[^\]]*\][\s\S]*?(?=^\[|$(?![\s\S]))/gm) ?? []).join('') : text)
  if (isSetup(file)) return part(was).trim() !== part(now).trim()
  if (!/(^|\/)package\.json$/.test(file)) return !onlyAdds(was, now)
  try {
    const [a, b] = [was, now].map(t => JSON.parse(t) as { scripts?: Record<string, string> } & Record<string, unknown>)
    // New scripts and packages are fine; a script that was there keeps its words
    return Object.entries(a?.scripts ?? {}).some(([k, v]) => b?.scripts?.[k] !== v) || ['jest', 'vitest', 'mocha', 'ava'].some(k => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]))
  } catch {
    return was !== now
  }
}

// Git reads a folder the user may not know, so only what cannot start a program its settings name: no diff and no
// status, which run the filters of the project, and no fetch of a missing piece
async function git($: EngineInterface, folder: string, args: string[], stdin?: string) {
  const safe = ['git', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-c', 'safe.bareRepository=explicit', '-c', 'protocol.allow=never', '-C', folder]
  return $.process.run([...safe, ...args], { env: { GIT_NO_LAZY_FETCH: '1' }, ...(stdin === undefined ? {} : { stdin }) }).catch(() => undefined)
}
const names = (out: string) => out.split('\0').filter(Boolean)
async function hasCommit($: EngineInterface, folder: string, commit: string) {
  return (await git($, folder, ['cat-file', '-e', commit + '^{commit}']))?.exitCode === 0
}
export async function head($: EngineInterface, folder: string) {
  const out = (await git($, folder, ['rev-parse', 'HEAD']))?.stdout.trim() ?? ''
  return /^[0-9a-f]{7,64}$/.test(out) ? out : undefined
}

// Changed tests the user has agreed to: path from the project's root, and the text agreed to
let allowed = new Map<string, string>()
export const restart = () => {
  allowed = new Map()
}
// Our own questions are no answer to a step of the plan
let isAsking = false
export const isOurs = () => isAsking
// Nobody there to answer is no
export async function agrees($: EngineInterface, question: string, no = 'No, keep the tests', yes = 'Yes, allow it') {
  isAsking = true
  try {
    return (await $.ui.ask(question, [no, yes])) === yes
  } catch {
    return false
  } finally {
    isAsking = false
  }
}

// Before Claude edits a file: a test that was there when a step passed needs the user's yes. later: the work is built in
// one go with nobody watching. Then the edit needs its reason among these decisions, and `review` asks at the end
export async function guard($: EngineInterface, folder: string, commits: string[], input: unknown, later?: string[]): Promise<string | undefined> {
  const file = (input as { file_path?: string }).file_path ?? ''
  const path = inside(folder, file)
  if (!path || !isTest(path)) return undefined
  // What the file would hold after this call
  const { content, old_string = '', new_string = '', replace_all } = input as { content?: string; old_string?: string; new_string?: string; replace_all?: boolean }
  const before = await $.fs.read(file).catch(() => '')
  const after = content ?? (replace_all ? before.replaceAll(old_string, () => new_string) : before.replace(old_string, () => new_string))
  for (const commit of commits) {
    // Nothing to compare with is a reason to ask, not to let it through
    const was = (await hasCommit($, folder, commit)) ? await textAt($, folder, commit, path) : { exitCode: 0, stdout: before }
    if (was?.exitCode !== 0 || !weakens(path, allowed.get(path) ?? was.stdout, after)) continue
    if (later) {
      if (later.some(d => d.startsWith(path + ':'))) return undefined
      return 'Not changed: ' + path + ' already passed. When the code is wrong, repair the code; new cases are free. When the test itself goes against the plan or a review finding, call the check tool with only `decision`, "' + path + ': what changes and why", then edit it again. The user is asked about it at the end.'
    }
    if (await agrees($, 'Claude wants to change a test that already passed: ' + path + '. Allow it?')) {
      allowed.set(path, after)
      return undefined
    }
    return 'The user did not agree to change ' + path + ', a test that already passed. Leave it as it is and repair the code. Adding new cases is fine.'
  }
  return undefined
}

async function textAt($: EngineInterface, folder: string, commit: string, path: string) {
  return git($, folder, ['show', '--no-textconv', '--no-ext-diff', commit + ':./' + path])
}
// The test files of a commit that are not the same on the disk, whatever changed them; undefined when git cannot say
async function differing($: EngineInterface, folder: string, commit: string) {
  const tree = await git($, folder, ['ls-tree', '-r', '-z', commit])
  if (tree?.exitCode !== 0) return undefined
  const all = names(tree.stdout).flatMap(l => {
    const m = l.match(/^100\d+ blob (\S+)\t([\s\S]+)$/)
    return m && isTest(m[2] ?? '') ? [{ hash: m[1] ?? '', path: m[2] ?? '' }] : []
  })
  const there = await Promise.all(all.map(f => $.fs.exists(folder + '/' + f.path).catch(() => false)))
  // One path a line: a name git would read in another way is compared as text
  const plain = all.filter((f, i) => there[i] && !/^"|\n/.test(f.path))
  const hashed = plain.length > 0 ? await git($, folder, ['hash-object', '--no-filters', '--stdin-paths'], plain.map(f => folder + '/' + f.path).join('\n') + '\n') : undefined
  const now = hashed?.exitCode === 0 ? hashed.stdout.split('\n') : []
  const same = new Set(plain.filter((f, i) => now[i] === f.hash).map(f => f.path))
  return { known: new Set(all.map(f => f.path)), changed: all.map(f => f.path).filter(p => !same.has(p)) }
}
const STARTS = /(^|\/)(conftest\.py|pytest\.ini|tox\.ini)$/

// The test files that existed when a step passed and are weaker now. Undefined: git cannot say
async function changedTests($: EngineInterface, folder: string, commit: string) {
  const [then, files] = await Promise.all([differing($, folder, commit), git($, folder, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])])
  if (!then || files?.exitCode !== 0) return undefined
  // A new file that decides which tests run
  const out = names(files.stdout).filter(f => STARTS.test(f) && !then.known.has(f) && !allowed.has(f))
  for (const f of then.changed) {
    const was = await textAt($, folder, commit, f)
    const now = await $.fs.read(folder + '/' + f).catch(() => '')
    if (was?.exitCode !== 0 || weakens(f, allowed.get(f) ?? was.stdout, now)) out.push(f)
  }
  return out
}

// Before the passed checks run again. The answer: none changed, the user agreed, or why the work stops
export async function review($: EngineInterface, folder: string, commits: string[], why: string[] = []): Promise<{ isAgreed: boolean; stop?: string; agreed?: string[] }> {
  const found = await Promise.all(commits.map(c => changedTests($, folder, c)))
  const open = [...new Set(found.flatMap(f => f ?? []))]
  if (found.includes(undefined)) {
    const isFine = await agrees($, 'Git can no longer say whether the tests changed after they had passed. Go on without knowing?', 'No, stop here', 'Yes, go on')
    return isFine ? { isAgreed: true } : { isAgreed: false, stop: 'STOPPED: git cannot compare the tests with the commit they passed at, and the user did not agree to go on without. Say so in your last message.' }
  }
  // A change agreed to in this session becomes what the next one compares with
  if (open.length === 0) return { isAgreed: allowed.size > 0 }
  if (!(await agrees($, 'These tests changed after they had passed. Keep the changes?\n' + open.map(f => '- ' + ([...new Set(why.filter(d => d.startsWith(f + ':')))].join('\n  ') || f)).join('\n'))))
    return { isAgreed: false, stop: 'STOPPED: the user did not agree to these changed tests: ' + open.slice(0, 20).join(', ') + '. Put them back as they were when they passed (git), repair the code, then call "all" again.' }
  for (const f of open) allowed.set(f, await $.fs.read(folder + '/' + f).catch(() => ''))
  return { isAgreed: true, agreed: open }
}

// Tests on the disk that no commit holds yet: nothing protects them
export async function loose($: EngineInterface, folder: string) {
  const [now, others] = await Promise.all([differing($, folder, 'HEAD'), git($, folder, ['ls-files', '-z', '--others', '--exclude-standard'])])
  const out: string[] = []
  // Git may keep other line endings than the disk: the words decide
  const plain = (text: string) => text.replaceAll('\r', '')
  for (const f of now?.changed ?? []) {
    const was = await textAt($, folder, 'HEAD', f)
    if (was?.exitCode !== 0 || plain(was.stdout) !== plain(await $.fs.read(folder + '/' + f).catch(() => ''))) out.push(f)
  }
  return [...out, ...names(others?.exitCode === 0 ? others.stdout : '').filter(isTest)]
}
