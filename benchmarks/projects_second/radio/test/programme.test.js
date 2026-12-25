import assert from 'node:assert/strict'
import { test } from 'node:test'

import { minutesOf, nextUp, noteProblem, onAir, showsOf } from '../lib/programme.js'

const shows = [
  { id: 'late', days: [1], from: '23:00', to: '01:00' },
  { id: 'noon', days: [1, 2], from: '12:00', to: '13:00' },
  { id: 'dawn', days: [1], from: '06:30', to: '07:00' },
]

test('the shows of a day, the earliest first', () => {
  assert.deepEqual(showsOf(shows, 1).map(s => s.id), ['dawn', 'noon', 'late'])
  assert.deepEqual(showsOf(shows, 3), [])
})

test('a show is on air from its first minute to the one before its end', () => {
  assert.equal(onAir(shows, 1, minutesOf('12:00')).id, 'noon')
  assert.equal(onAir(shows, 1, minutesOf('13:00')), undefined)
})

test('a show that passes midnight is still on air the next day', () => {
  assert.equal(onAir(shows, 1, minutesOf('23:30')).id, 'late')
  assert.equal(onAir(shows, 2, minutesOf('00:30')).id, 'late')
  assert.equal(onAir(shows, 1, minutesOf('00:30')), undefined)
})

test('the next show, also when it is days away', () => {
  assert.equal(nextUp(shows, 1, minutesOf('07:10')).show.id, 'noon')
  assert.deepEqual([nextUp(shows, 3, 0).show.id, nextUp(shows, 3, 0).day], ['dawn', 1])
})

test('a note has a length', () => {
  assert.equal(noteProblem('With a tuba'), '')
  assert.match(noteProblem('x'.repeat(121)), /120/)
})
