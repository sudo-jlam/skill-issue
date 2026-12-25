// Vercel Function behind the skill-issue plugin's search tool. It asks skills.sh for skills that fit one
// need and keeps widely installed ones, from known authors, that no audit failed; each comes with its verdicts. The CDN caches each query
// for a day, so skills.sh sees about one request per query per day, whatever the number of users.
declare const process: { env: Record<string, string | undefined> }

const API = 'https://skills.sh/api/v1/skills'
const AUDITS = ['agent-trust-hub', 'socket', 'snyk']
const NAMES: Record<string, string> = { 'agent-trust-hub': 'Gen', socket: 'Socket', snyk: 'Snyk' }
const MIN_INSTALLS = 1000
// The plugin refuses every other author too (hooks/owners.ts, the same list: test-search.ts compares them). Filtered here
// first, a good skill is not pushed out of the answer by five that the plugin would hide
export const OWNERS = ['anthropics', 'mattpocock', 'nextlevelbuilder', 'emilkowalski', 'jakubkrehel', 'addyosmani', 'vercel-labs', 'greensock', 'obra', 'juliusbrussee', 'hardikpandya', 'heygen-com', 'vercel', 'openai', 'google', 'google-gemini', 'microsoft', 'github', 'supabase', 'stripe', 'cloudflare', 'expo', 'huggingface', 'getsentry']
const DAY = 'public, s-maxage=86400, stale-while-revalidate=86400'
// One skill page did not answer: a short cache, so the full answer comes back soon
const SHORT = 'public, s-maxage=300'

type Skill = { id: string; name?: string; installs?: number; isDuplicate?: boolean; verdicts?: string }

// Over the quota every answer would be poor: the caller gets a 502, which nobody caches. One broken skill page loses that skill only.
async function ask(path: string, init: RequestInit): Promise<Response> {
  const r = await fetch(API + path, init)
  if (r.status === 429) throw new Error('skills.sh answered 429')
  return r
}

// The description line of the skill's SKILL.md frontmatter, which says what the skill is for
async function describe(id: string, init: RequestInit): Promise<string | undefined> {
  const r = await ask(`/${id}`, init)
  if (!r.ok) return undefined
  const { files } = ((await r.json().catch(late)) ?? {}) as { files?: { path: string; contents: string }[] | null }
  const md = (files ?? []).find(f => f.path.endsWith('SKILL.md'))?.contents ?? ''
  const block = md.match(/^description:\s*[>|][+-]?\s*\n((?:[ \t]+.*\n?)+)/m)?.[1]?.replace(/\s+/g, ' ').trim()
  return (block ?? md.match(/^description:\s*(.+)$/m)?.[1])?.replace(/^["']|["']$/g, '').slice(0, 300)
}

const json = (body: unknown, status: number, cache: string) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': cache } })

// Past the deadline one page is lost, not the answer. A 429 still ends it all.
const late = (e: unknown) => {
  if (!['TimeoutError', 'AbortError', 'SyntaxError'].includes((e as Error)?.name)) throw e
  return undefined
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  // Any other parameter would make a new CDN cache key, so each request would reach skills.sh
  if ([...params.keys()].some(k => k !== 'q') || params.getAll('q').length > 1) return json({ error: 'only q is accepted' }, 400, 'no-store')
  const q = (params.get('q') ?? '').trim().toLowerCase().slice(0, 100)
  if (q.length < 2) return json({ error: 'q needs 2 to 100 characters' }, 400, 'no-store')
  // Vercel hands each request the project's OIDC token; skills.sh accepts it in place of an API key.
  const token = request.headers.get('x-vercel-oidc-token') ?? process.env.VERCEL_OIDC_TOKEN
  if (!token) return json({ error: 'no OIDC token: turn on OIDC for this Vercel project' }, 500, 'no-store')
  // One deadline for the whole answer, under the 5 s the plugin waits
  const init = { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(4500) }
  let isWhole = true
  try {
    // skills.sh matches every word, so a long need often finds nothing that passes: retry with its first two words, then its last two
    const words = q.split(/\s+/)
    const tries = words.length > 2 ? [q, words.slice(0, 2).join(' '), words.slice(-2).join(' ')] : [q]
    let kept: Skill[] = []
    for (const t of tries) {
      const found = await fetch(`${API}/search?q=${encodeURIComponent(t)}&limit=50`, init)
      if (!found.ok) return json({ error: `skills.sh search answered ${found.status}` }, 502, 'no-store')
      const body = (await found.json()) as { data?: Skill[] | null }
      // GitHub skills only (owner/repo/skill), since those are the ones with a one-step install
      const candidates = (body.data ?? []).filter(s => /^[a-z\d][\w.-]*(\/[a-z\d][\w.-]*){2}$/i.test(s.id) && (s.installs ?? 0) >= MIN_INSTALLS && !s.isDuplicate && OWNERS.includes(s.id.split('/')[0]?.toLowerCase() ?? '')).slice(0, 15)
      const passed = await Promise.all(
        candidates.map(async s => {
          const r = await ask(`/audit/${s.id}`, init).catch(late)
          if (!r || r.status >= 500) isWhole = false
          if (!r?.ok) return null
          const page = await r.json().catch(late)
          if (page === undefined) isWhole = false
          const { audits } = (page ?? {}) as { audits?: { slug: string; status: string }[] | null }
          const of = AUDITS.map(a => (audits ?? []).find(x => x.slug === a)?.status ?? 'missing')
          // The same rule as the shipped catalog: a warning is shown, a failure or no verdict is out
          return of.every(v => v === 'pass' || v === 'warn') ? { ...s, verdicts: AUDITS.map((a, i) => NAMES[a] + (of[i] === 'pass' ? ' Pass' : ' Warn')).join(' / ') } : null
        }),
      )
      kept = passed.filter(s => s !== null)
      if (kept.length > 0) break
    }
    // skills.sh order is relevance; sorting by installs instead lifts popular skills that miss the need
    const top = kept.slice(0, 8)
    const skills = await Promise.all(
      top.map(async s => {
        const [owner, repo, skill] = s.id.split('/')
        const description = await describe(s.id, init).catch(late)
        if (description === undefined) isWhole = false
        return {
          id: s.id,
          name: s.name ?? skill,
          installs: s.installs,
          audits: s.verdicts,
          description,
          page: `https://skills.sh/${s.id}`,
          install: `npx skills add ${owner}/${repo} --skill ${skill} -a claude-code -g -y`,
        }
      }),
    )
    // a renamed or retired skill says so in its description
    // Nothing found and a page missing says nothing about the need: nobody caches it
    if (skills.length === 0 && !isWhole) return json({ error: 'skills.sh did not answer in time' }, 502, 'no-store')
    const live = skills.filter(s => !/^deprecated/i.test(s.description ?? '')).slice(0, 5)
    return json({ query: q, source: 'skills.sh', audits: 'Gen Agent Trust Hub, Socket and Snyk: none failed, verdicts with each skill', skills: live, ...(isWhole ? {} : { partial: true }) }, 200, isWhole ? DAY : SHORT)
  } catch (e) {
    return json({ error: String(e) }, 502, 'no-store')
  }
}
