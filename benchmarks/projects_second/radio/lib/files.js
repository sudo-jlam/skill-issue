import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const shows = JSON.parse(readFileSync(new URL('../data/shows.json', import.meta.url), 'utf8'))

export const openFiles = dir => {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, 'notes.json')
  return {
    shows: () => shows,
    notes: () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}),
    saveNotes: notes => {
      // A half-written file never takes the place of a whole one
      writeFileSync(file + '.part', JSON.stringify(notes, null, 2) + '\n')
      renameSync(file + '.part', file)
    },
  }
}
