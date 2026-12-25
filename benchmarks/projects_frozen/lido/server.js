import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

import { dayOf, lanes, latest, nextId, problem } from './lib/swims.js'
import { openStore } from './lib/store.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' }

const answer = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
  res.end(JSON.stringify(body))
}

const bodyOf = async req => {
  let text = ''
  for await (const part of req) {
    text += part
    if (text.length > 10_000) throw new Error('too long')
  }
  return JSON.parse(text || '{}')
}

const page = async (res, path) => {
  const file = join(here, 'public', normalize(path === '/' ? '/index.html' : path))
  try {
    if (!file.startsWith(join(here, 'public'))) throw new Error('outside')
    const text = await readFile(file)
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    res.end(text)
  } catch {
    answer(res, 404, { error: 'There is nothing here.' })
  }
}

// `now` is a function, so that a test can choose the day
export const createApp = ({ dir = join(here, 'data'), pin = process.env.COACH_PIN || '2468', now = () => new Date() } = {}) => {
  const store = openStore(dir, now())

  const board = () => {
    const today = dayOf(now())
    const members = store.members()
    const swims = store.swims()
    return { today, members, lanes: lanes(swims, members, today), latest: latest(swims) }
  }

  return createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    try {
      if (req.method === 'GET' && pathname === '/api/board') return answer(res, 200, board())
      if (req.method === 'POST' && pathname === '/api/swims') {
        const { member, metres, place, day } = await bodyOf(req)
        const swim = { member, metres, place, day }
        const wrong = problem(swim, store.members(), dayOf(now()))
        if (wrong) return answer(res, 400, { error: wrong })
        const swims = store.swims()
        store.save([...swims, { id: nextId(swims), ...swim }])
        return answer(res, 201, board())
      }
      const gone = pathname.match(/^\/api\/swims\/(\d+)$/)
      if (req.method === 'DELETE' && gone) {
        if (req.headers['x-pin'] !== pin) return answer(res, 403, { error: 'That is not the coach\'s PIN.' })
        const swims = store.swims()
        const left = swims.filter(s => s.id !== Number(gone[1]))
        if (left.length === swims.length) return answer(res, 404, { error: 'That swim is already gone.' })
        store.save(left)
        return answer(res, 200, board())
      }
      if (req.method === 'GET') return await page(res, pathname)
      answer(res, 405, { error: 'That cannot be done here.' })
    } catch {
      answer(res, 400, { error: 'That could not be read. Try again.' })
    }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000
  createApp().listen(port, () => console.log('The lanes are open on http://localhost:' + port))
}
