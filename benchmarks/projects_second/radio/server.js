import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

import { openFiles } from './lib/files.js'
import { nextUp, noteProblem, onAir } from './lib/programme.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' }

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

const read = async req => {
  let text = ''
  for await (const part of req) {
    text += part
    if (text.length > 5_000) throw new Error('too long')
  }
  return JSON.parse(text || '{}')
}

const sendFile = async (res, path) => {
  const root = join(here, 'public')
  const file = join(root, normalize(path === '/' ? '/index.html' : path))
  try {
    if (!file.startsWith(root)) throw new Error('outside')
    const content = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(content)
  } catch {
    send(res, 404, { error: 'Only static here.' })
  }
}

// `clock` is a function, so that a test can choose the time
export const createStation = ({ dir = join(here, 'data'), word = process.env.STUDIO_WORD || 'vinyl', clock = () => new Date() } = {}) => {
  const files = openFiles(dir)

  const programme = () => {
    const now = clock()
    const [day, minute] = [now.getDay(), now.getHours() * 60 + now.getMinutes()]
    const notes = files.notes()
    const next = nextUp(files.shows(), day, minute)
    return {
      today: day,
      onAir: onAir(files.shows(), day, minute)?.id ?? null,
      next: next ? { id: next.show.id, day: next.day } : null,
      shows: files.shows().map(s => ({ ...s, note: notes[s.id] ?? '' })),
    }
  }

  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    try {
      if (req.method === 'GET' && pathname === '/api/programme') return send(res, 200, programme())
      const target = pathname.match(/^\/api\/shows\/([a-z]+)\/note$/)
      if (req.method === 'PUT' && target) {
        if (req.headers['x-studio-word'] !== word) return send(res, 403, { error: 'That is not the studio word.' })
        if (!files.shows().some(s => s.id === target[1])) return send(res, 404, { error: 'There is no such show.' })
        const { note } = await read(req)
        const problem = noteProblem(note)
        if (problem) return send(res, 400, { error: problem })
        const { [target[1]]: _, ...others } = files.notes()
        files.saveNotes(note.trim() ? { ...others, [target[1]]: note.trim() } : others)
        return send(res, 200, programme())
      }
      if (req.method === 'GET') return await sendFile(res, pathname)
      send(res, 405, { error: 'That cannot be done here.' })
    } catch {
      send(res, 400, { error: 'That could not be read. Try again.' })
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000
  createStation().listen(port, () => console.log('On air at http://localhost:' + port))
}
