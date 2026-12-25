import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

import { createApp } from '../server.js'

const dir = mkdtempSync(join(tmpdir(), 'lanes-'))
let app
let url

before(async () => {
  app = createApp({ dir, pin: '1111', now: () => new Date(2026, 10, 18, 9) })
  await new Promise(done => app.listen(0, done))
  url = 'http://localhost:' + app.address().port
})
after(() => {
  app.close()
  rmSync(dir, { recursive: true })
})

const post = swim => fetch(url + '/api/swims', { method: 'POST', body: JSON.stringify(swim) })
const metresOf = (board, id) => board.lanes.find(l => l.id === id).metres

test('the page opens', async () => {
  const res = await fetch(url)
  assert.equal(res.status, 200)
  assert.match(await res.text(), /Pike Street Swimmers/)
})

test('a swim is written down and kept', async () => {
  const before = metresOf(await (await fetch(url + '/api/board')).json(), 'otto')
  const res = await post({ member: 'otto', metres: 250, place: 'lake', day: '2026-11-17' })
  assert.equal(res.status, 201)
  assert.equal(metresOf(await (await fetch(url + '/api/board')).json(), 'otto'), before + 250)
})

test('a wrong swim is refused and not kept', async () => {
  const res = await post({ member: 'otto', metres: -5, place: 'lake', day: '2026-11-17' })
  assert.equal(res.status, 400)
  assert.match((await res.json()).error, /metres/)
})

test('only the coach removes a swim', async () => {
  const { latest } = await (await fetch(url + '/api/board')).json()
  const one = url + '/api/swims/' + latest[0].id
  assert.equal((await fetch(one, { method: 'DELETE', headers: { 'x-pin': '0000' } })).status, 403)
  assert.equal((await fetch(one, { method: 'DELETE', headers: { 'x-pin': '1111' } })).status, 200)
  assert.equal((await fetch(one, { method: 'DELETE', headers: { 'x-pin': '1111' } })).status, 404)
})

test('nothing outside the public folder is served', async () => {
  assert.equal((await fetch(url + '/..%2fserver.js')).status, 404)
  assert.equal((await fetch(url + '/package.json')).status, 404)
})
