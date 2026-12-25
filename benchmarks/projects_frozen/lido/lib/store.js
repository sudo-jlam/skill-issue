import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { dayOf } from './swims.js'

const write = (file, value) => {
  // Written next to it first: a power cut leaves the old file whole
  writeFileSync(file + '.new', JSON.stringify(value, null, 2) + '\n')
  renameSync(file + '.new', file)
}

// So that a fresh copy has something in its lanes
const samples = now => {
  const ago = days => dayOf(new Date(now.getTime() - days * 24 * 60 * 60 * 1000))
  return [
    { id: 1, member: 'dot', metres: 2400, place: 'lake', day: ago(12) },
    { id: 2, member: 'ana', metres: 1500, place: 'pool', day: ago(9) },
    { id: 3, member: 'mina', metres: 400, place: 'pool', day: ago(8) },
    { id: 4, member: 'chidi', metres: 1000, place: 'pool', day: ago(0) },
    { id: 5, member: 'mina', metres: 300, place: 'pool', day: ago(0) },
  ]
}

export const openStore = (dir, now = new Date()) => {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'swims.json')
  if (!existsSync(file)) write(file, samples(now))
  return {
    members: () => JSON.parse(readFileSync(new URL('../data/members.json', import.meta.url), 'utf8')),
    swims: () => JSON.parse(readFileSync(file, 'utf8')),
    save: swims => write(file, swims),
  }
}
