// Tests for the search function, run with: node --test backend/test-search.ts (Node 22 strips the types itself).
// Outside api/ so Vercel never deploys it as a function, and not named *.test.ts so `claude plugin test` leaves it alone.
// A fake fetch stands for skills.sh.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { GET } from './api/search.ts'

type Fake = { search: Record<string, string[]>; failing?: string[]; nullFiles?: string[]; status?: Record<string, number>; late?: string[] }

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
      const status = fake.failing?.includes(id) ? 'warn' : 'pass'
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
  fakeSkillsSh({ search: { 'write docs': ['a/b/docs', 'a/b/other'] }, nullFiles: ['a/b/docs'] })
  const res = await call('?q=write%20docs')
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['a/b/docs', 'a/b/other'])
  assert.equal(body.skills[0].description, undefined)
  assert.equal(body.skills[1].description, 'Does a/b/other')
})

test('a long need that finds nothing is retried with its first two words', async () => {
  const asked = fakeSkillsSh({ search: { 'qt qml': ['theqt/skills/qt-qml'] } })
  const body = await (await call('?q=qt%20qml%20development')).json()
  assert.deepEqual(asked, ['qt qml development', 'qt qml'])
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['theqt/skills/qt-qml'])
})

test('a skill whose audit is not Pass is dropped', async () => {
  fakeSkillsSh({ search: { 'git commit': ['a/b/safe', 'a/b/risky'] }, failing: ['a/b/risky'] })
  const body = await (await call('?q=git%20commit')).json()
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['a/b/safe'])
})

test('a repeated q is refused, so it cannot make new cache keys either', async () => {
  const asked = fakeSkillsSh({ search: { git: ['a/b/safe'] } })
  const res = await call('?q=git&q=1')
  assert.equal(res.status, 400)
  assert.deepEqual(asked, [])
})

test('a parameter other than q is refused, so the CDN cache cannot be bypassed', async () => {
  const asked = fakeSkillsSh({ search: { 'git commit': ['a/b/safe'] } })
  const res = await call('?q=git%20commit&zz=1')
  assert.equal(res.status, 400)
  assert.deepEqual(asked, [])
})

test('over the skills.sh quota the answer is an error nobody caches, not a poor list', async () => {
  for (const path of ['audit/a/b/c', 'a/b/c']) {
    fakeSkillsSh({ search: { 'git commit': ['a/b/c', 'a/b/d'] }, status: { [path]: 429 } })
    const res = await call('?q=git%20commit')
    assert.equal(res.status, 502)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
})

test('one skill page that fails loses that skill only, for five minutes', async () => {
  fakeSkillsSh({ search: { 'git commit': ['a/b/c', 'a/b/d'] }, status: { 'audit/a/b/c': 500 } })
  const res = await call('?q=git%20commit')
  assert.deepEqual((await res.json()).skills.map((s: { id: string }) => s.id), ['a/b/d'])
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=300')
})

test('a page past the deadline loses that page, not the answer, and the answer says it is partial', async () => {
  fakeSkillsSh({ search: { 'write docs': ['a/b/docs', 'a/b/slow', 'a/b/mute'] }, late: ['audit/a/b/slow', 'a/b/mute'] })
  const res = await call('?q=write%20docs')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'public, s-maxage=300')
  const body = await res.json()
  assert.equal(body.partial, true)
  assert.deepEqual(body.skills.map((s: { id: string }) => s.id), ['a/b/docs', 'a/b/mute'])
})

test('nothing found with a page missing is an error, not an empty answer', async () => {
  fakeSkillsSh({ search: { 'write docs': ['a/b/slow'] }, late: ['audit/a/b/slow'] })
  assert.equal((await call('?q=write%20docs')).status, 502)
})
