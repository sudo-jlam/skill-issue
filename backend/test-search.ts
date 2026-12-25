// Tests for the search function, run with: node --test backend/test-search.ts (Node 22 strips the types itself).
// Outside api/ so Vercel never deploys it as a function, and not named *.test.ts so `claude plugin test` leaves it alone.
// A fake fetch stands for skills.sh.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GET, OWNERS } from './api/search.ts'
import { isKnown } from '../hooks/owners.ts'

type Fake = { search: Record<string, string[]>; failing?: string[]; warned?: string[]; nullFiles?: string[]; status?: Record<string, number>; late?: string[] }

// skills.sh as the function sees it: search hits by query, audits (Pass unless failing), SKILL.md files (null for some).
function fakeSkillsSh(fake: Fake) {
  const asked: string[] = []
  globalThis.fetch = (async (url: string) => {
    const u = new URL(url)
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })
    if (u.pathname.endsWith('/search')) {
      const q = u.searchParams.get('q') ?? ''
      asked.push(q)
      return json({ data: (fake.search[q] ?? []).map(id => ({ id, installs: 5000 })) })
    }
    const id = u.pathname.replace(/^\/api\/v1\/skills\/(audit\/)?/, '')
    const page = u.pathname.includes('/audit/') ? 'audit/' + id : id
    if (fake.late?.includes(page)) throw new DOMException('too slow', 'TimeoutError')
    const status = fake.status?.[page]
    if (status) return new Response('{}', { status })
    if (u.pathname.includes('/audit/')) {
      const status = fake.failing?.includes(id) ? 'fail' : fake.warned?.includes(id) ? 'warn' : 'pass'
      return json({ audits: ['agent-trust-hub', 'socket', 'snyk'].map(slug => ({ slug, status })) })
    }
    if (fake.nullFiles?.includes(id)) return json({ files: null })
    return json({ files: [{ path: 'SKILL.md', contents: '---\ndescription: Does ' + id + '\n---' }] })
  }) as typeof fetch
  return asked
}

const call = (query: string) =>
  GET(new Request('https://x.test/api/search' + query, { headers: { 'x-vercel-oidc-token': 't' } }))

test('a skill whose files come back null keeps no description instead of failing the search', async () => {
  fakeSkillsSh({ search: { 'write docs': ['obra/b/docs', 'obra/b/other'] }, nullFiles: ['obra/b/docs'] })
  const res = await call('?q=write%20docs')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['obra/b/docs', 'obra/b/other'])
  assert.equal(body.skills[0].description, undefined)
  assert.equal(body.skills[1].description, 'Does obra/b/other')
})

test('a long need that finds nothing is retried with its first two words', async () => {
  const asked = fakeSkillsSh({ search: { 'qt qml': ['vercel/skills/qt-qml'] } })
  const body = await (await call('?q=qt%20qml%20development')).json()
  assert.deepEqual(asked, ['qt qml development', 'qt qml'])
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['vercel/skills/qt-qml'])
})

test('a skill of an unknown author never takes a place, a warning is shown', async () => {
  fakeSkillsSh({ search: { 'layout shift': ['x/y/one', 'x/y/two', 'emilkowalski/skills/fix-layout-shift'] }, warned: ['emilkowalski/skills/fix-layout-shift'] })
  const body = await (await call('?q=layout%20shift')).json()
  assert.deepEqual(body.skills.map((s: { id: string; audits: string }) => [s.id, s.audits]), [['emilkowalski/skills/fix-layout-shift', 'Gen Warn / Socket Warn / Snyk Warn']])
})

test('the plugin and the server know the same authors', async () => {
  assert.ok(OWNERS.every(isKnown))
  const source = await (await import('node:fs/promises')).readFile(new URL('../hooks/owners.ts', import.meta.url), 'utf8')
  assert.equal(source.match(/OWNERS = \[(.*)\]/)?.[1]?.split(',').length, OWNERS.length)
})

test('a skill that failed an audit is dropped', async () => {
  fakeSkillsSh({ search: { 'git commit': ['obra/b/safe', 'obra/b/risky'] }, failing: ['obra/b/risky'] })
  const body = await (await call('?q=git%20commit')).json()
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['obra/b/safe'])
})

test('a repeated q is refused, so it cannot make new cache keys either', async () => {
  const asked = fakeSkillsSh({ search: { git: ['obra/b/safe'] } })
  const res = await call('?q=git&q=1')
  assert.equal(res.status, 400)
  assert.deepEqual(asked, [])
})

test('a parameter other than q is refused, so the CDN cache cannot be bypassed', async () => {
  const asked = fakeSkillsSh({ search: { 'git commit': ['obra/b/safe'] } })
  const res = await call('?q=git%20commit&zz=1')
  assert.equal(res.status, 400)
  assert.deepEqual(asked, [])
})

test('over the skills.sh quota the answer is an error nobody caches, not a poor list', async () => {
  for (const path of ['audit/obra/b/c', 'obra/b/c']) {
    fakeSkillsSh({ search: { 'git commit': ['obra/b/c', 'obra/b/d'] }, status: { [path]: 429 } })
    const res = await call('?q=git%20commit')
    assert.equal(res.status, 502)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
})

test('one skill page that fails loses that skill only, for five minutes', async () => {
  fakeSkillsSh({ search: { 'git commit': ['obra/b/c', 'obra/b/d'] }, status: { 'audit/obra/b/c': 500 } })
  const res = await call('?q=git%20commit')
  assert.deepEqual((await res.json()).skills.map((s: { id: string }) => s.id), ['obra/b/d'])
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=300')
})

test('a page past the deadline loses that page, not the answer, and the answer says it is partial', async () => {
  fakeSkillsSh({ search: { 'write docs': ['obra/b/docs', 'obra/b/slow', 'obra/b/mute'] }, late: ['audit/obra/b/slow', 'obra/b/mute'] })
  const res = await call('?q=write%20docs')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=300')
  const body = await res.json()
  assert.equal(body.partial, true)
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['obra/b/docs', 'obra/b/mute'])
})

test('nothing found with a page missing is an error, not an empty answer', async () => {
  fakeSkillsSh({ search: { 'write docs': ['obra/b/slow'] }, late: ['audit/obra/b/slow'] })
  assert.equal((await call('?q=write%20docs')).status, 502)
})
