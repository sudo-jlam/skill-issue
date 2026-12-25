import assert from 'node:assert/strict'
import { test } from 'node:test'

import { lanes, latest, nextId, problem, weekStart } from '../lib/swims.js'

const members = [
  { id: 'ana', name: 'Ana', kind: 'adult' },
  { id: 'mina', name: 'Mina', kind: 'child' },
]
const swim = (over = {}) => ({ id: 1, member: 'ana', metres: 800, place: 'pool', day: '2026-11-18', ...over })

test('a week starts on Monday', () => {
  assert.equal(weekStart('2026-11-16'), '2026-11-16')
  assert.equal(weekStart('2026-11-22'), '2026-11-16')
  assert.equal(weekStart('2026-11-23'), '2026-11-23')
})

test('a swim that cannot be right is refused in plain words', () => {
  assert.equal(problem(swim(), members, '2026-11-18'), '')
  assert.match(problem(swim({ member: 'zoe' }), members, '2026-11-18'), /who/)
  assert.match(problem(swim({ metres: 0 }), members, '2026-11-18'), /metres/)
  assert.match(problem(swim({ metres: 12.5 }), members, '2026-11-18'), /metres/)
  assert.match(problem(swim({ metres: 30001 }), members, '2026-11-18'), /zero/)
  assert.match(problem(swim({ day: '2026-11-19' }), members, '2026-11-18'), /still to come/)
  assert.match(problem(swim({ day: '2026-02-30' }), members, '2026-11-18'), /day/)
  assert.match(problem(swim({ place: 'bath' }), members, '2026-11-18'), /pool or the lake/)
})

test('the lanes hold this week only, the longest first, every metre once', () => {
  const swims = [swim(), swim({ id: 2, member: 'mina', metres: 900 }), swim({ id: 3, day: '2026-11-15', metres: 5000 })]
  assert.deepEqual(
    lanes(swims, members, '2026-11-18').map(l => [l.name, l.metres, l.swims]),
    [['Mina', 900, 1], ['Ana', 800, 1]],
  )
})

test('the last swims come first, and an id is never used twice', () => {
  const swims = [swim({ id: 4, day: '2026-11-17' }), swim({ id: 9 }), swim({ id: 5 })]
  assert.deepEqual(latest(swims, 2).map(s => s.id), [9, 5])
  assert.equal(nextId(swims), 10)
  assert.equal(nextId([]), 1)
})
