import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'

import { createStation } from '../server.js'

const dir = mkdtempSync(join(tmpdir(), 'station-'))
let station
let url

before(async () => {
  // A Friday, a quarter past eight in the evening
  station = createStation({ dir, word: 'shellac', clock: () => new Date(2026, 9, 9, 20, 15) })
  await new Promise(done => station.listen(0, done))
  url = 'http://localhost:' + station.address().port
})
after(() => {
  station.close()
  rmSync(dir, { recursive: true })
})

const programme = async () => (await fetch(url + '/api/programme')).json()
const note = (show, text, word = 'shellac') =>
  fetch(url + '/api/shows/' + show + '/note', { method: 'PUT', headers: { 'x-studio-word': word }, body: JSON.stringify({ note: text }) })

test('the page and the show on air', async () => {
  assert.match(await (await fetch(url)).text(), /Hilltop Radio/)
  const { onAir, next, today } = await programme()
  assert.deepEqual([onAir, next.id, today], ['friday', 'drone', 5])
})

test('a note is kept and taken away', async () => {
  assert.equal((await note('friday', ' Only slow songs ')).status, 200)
  assert.equal((await programme()).shows.find(s => s.id === 'friday').note, 'Only slow songs')
  await note('friday', '')
  assert.equal((await programme()).shows.find(s => s.id === 'friday').note, '')
})

test('a note needs the studio word, a real show and a sane length', async () => {
  assert.equal((await note('friday', 'Hello', 'guess')).status, 403)
  assert.equal((await note('nothing', 'Hello')).status, 404)
  assert.equal((await note('friday', 'x'.repeat(200))).status, 400)
})

test('nothing outside the public folder is served', async () => {
  assert.equal((await fetch(url + '/..%2fserver.js')).status, 404)
  assert.equal((await fetch(url + '/data/notes.json')).status, 404)
})
