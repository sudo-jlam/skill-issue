// Vercel Function behind the skill-issue plugin's search tool. It asks skills.sh for skills that fit one
// need and keeps only widely installed ones with Pass from all three audits. The CDN caches each query
// for a day, so skills.sh sees about one request per query per day, whatever the number of users.
declare const process: { env: Record<string, string | undefined> }

const API = 'https://skills.sh/api/v1/skills'
const AUDITS = ['agent-trust-hub', 'socket', 'snyk']
const MIN_INSTALLS = 1000
const DAY = 'public, s-maxage=86400, stale-while-revalidate=604800'

type Skill = { id: string; name?: string; installs?: number }

// The description line of the skill's SKILL.md frontmatter, which says what the skill is for
async function describe(id: string, headers: Record<string, string>): Promise<string | undefined> {
  const r = await fetch(`${API}/${id}`, { headers })
  if (!r.ok) return undefined
  const { files } = (await r.json()) as { files?: { path: string; contents: string }[] | null }
  const md = (files ?? []).find(f => f.path.endsWith('SKILL.md'))?.contents ?? ''
  return md.match(/^description:\s*(.+)$/m)?.[1]?.replace(/^["']|["']$/g, '').slice(0, 300)
}

const json = (body: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } })

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  // Any other parameter would make a new CDN cache key, so each request would reach skills.sh
  if ([...params.keys()].some(k => k !== 'q') || params.getAll('q').length > 1) return json({ error: 'only q is accepted' }, 400, 'no-store')
  const q = (params.get('q') ?? '').trim().toLowerCase().slice(0, 100)
  if (q.length < 2) return json({ error: 'q needs 2 to 100 characters' }, 400, 'no-store')
  // Vercel hands each request the project's OIDC token; skills.sh accepts it in place of an API key.
  const token = request.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN
  if (!token) return json({ error: 'no OIDC token: turn on OIDC for this Vercel project' }, 500, 'no-store')
  const headers = { authorization: `Bearer ${token}` }
  try {
    // skills.sh matches every word, so a long need often finds nothing that passes: retry with its first two words, then its last two
    const words = q.split(/\s+/)
    const tries = words.length > 2 ? [q, words.slice(0, 2).join(' '), words.slice(-2).join(' ')] : [q]
    let kept: Skill[] = []
    for (const t of tries) {
      const found = await fetch(`${API}/search?q=${encodeURIComponent(t)}&limit=15`, { headers })
      if (!found.ok) return json({ error: `skills.sh search answered ${found.status}` }, 502, 'no-store')
      const body = (await found.json()) as { data?: Skill[] | null }
      // GitHub skills only (owner/repo/skill), since those are the ones with a one-step install
      const candidates = (body.data ?? []).filter(s => s.id.split('/').length === 3 && (s.installs ?? 0) >= MIN_INSTALLS)
      const passed = await Promise.all(
        candidates.map(async s => {
          const r = await fetch(`${API}/audit/${s.id}`, { headers })
          if (!r.ok) return null
          const { audits } = (await r.json()) as { audits?: { slug: string; status: string }[] | null }
          return AUDITS.every(a => (audits ?? []).some(x => x.slug === a && x.status === 'pass')) ? s : null
        }),
      )
      kept = passed.filter((s): s is Skill => s !== null)
      if (kept.length > 0) break
    }
    // skills.sh order is relevance; sorting by installs instead lifts popular skills that miss the need
    const top = kept.slice(0, 8)
    const skills = await Promise.all(
      top.map(async s => {
        const [owner, repo, skill] = s.id.split('/')
        return {
          id: s.id,
          name: s.name ?? skill,
          installs: s.installs,
          description: await describe(s.id, headers),
          page: `https://skills.sh/${s.id}`,
          install: `npx skills add ${owner}/${repo} --skill ${skill} -a claude-code -g -y`,
        }
      }),
    )
    // a renamed or retired skill says so in its description
    const live = skills.filter(s => !/^deprecated/i.test(s.description ?? '')).slice(0, 5)
    return json({ query: q, source: 'skills.sh', audits: 'Gen Agent Trust Hub, Socket and Snyk all Pass', skills: live }, 200, DAY)
  } catch (e) {
    return json({ error: String(e) }, 502, 'no-store')
  }
}
