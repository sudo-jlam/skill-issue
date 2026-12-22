// Compare the audit verdicts written in the catalog with skills.sh: node scripts/check-audits.mjs
// Prints each line that differs. Exit 1 when a listed skill now fails an audit, a verdict is out of date, or one could not be read.
import { readFileSync } from 'node:fs'

const catalog = readFileSync(new URL('../skills/prompt/catalog.md', import.meta.url), 'utf8')
const listed = [...catalog.matchAll(/\*\*([\w.-]+)\*\* \(([\w.-]+\/[\w.-]+)\)[^\n]*?audits: Gen (\w+) \/ Socket (\w+) \/ Snyk (\w+)/g)]
const name = { pass: 'Pass', warn: 'Warn', fail: 'Fail' }

let bad = 0
for (const [, skill, repo, ...was] of listed) {
  const url = `https://skills.sh/api/v1/skills/audit/${repo}/${skill}`
  let r = await fetch(url)
  // Over the rate limit: one more try after a pause
  if (r.status === 429) {
    await new Promise(done => setTimeout(done, 20_000))
    r = await fetch(url)
  }
  const audits = r.ok ? (await r.json()).audits : []
  const now = ['agent-trust-hub', 'socket', 'snyk'].map(slug => name[audits.find(a => a.slug === slug)?.status] ?? '?')
  if (now.join() === was.join()) continue
  bad += 1
  console.log(`${repo}/${skill}: ${was.join(' / ')} -> ${now.join(' / ')}${now.includes('Fail') ? '  (move it to Excluded)' : ''}`)
}
console.log(`${listed.length} skills checked, ${bad} to fix`)
process.exit(bad ? 1 : 0)
