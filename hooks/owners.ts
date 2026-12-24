export const UNAVAILABLE = 'search unavailable: use the catalog lines only'

// In December 2026 thousands of fake skills reached skills.sh, some with every audit passed and many installs. So a
// result counts only from an author whose skills the catalog holds, or a company that publishes skills for its own product.
const OWNERS = ['anthropics', 'mattpocock', 'nextlevelbuilder', 'emilkowalski', 'jakubkrehel', 'addyosmani', 'vercel-labs', 'greensock', 'obra', 'juliusbrussee', 'hardikpandya', 'heygen-com', 'vercel', 'openai', 'google', 'google-gemini', 'microsoft', 'github', 'supabase', 'stripe', 'cloudflare', 'expo', 'huggingface', 'getsentry']
export const isKnown = (owner: string) => OWNERS.includes(owner.toLowerCase())
// owner/repo/skill, no part of it an option or a way up
export const isId = (id: string) => /^[a-z\d][\w.-]*(\/[a-z\d][\w.-]*){2}$/i.test(id)
// The answer of the search, without the skills of unknown authors
export const trusted = (text: string) => {
  try {
    const body = JSON.parse(text) as { skills?: { id: string; install?: string }[] }
    if (!Array.isArray(body.skills)) return text
    return JSON.stringify({ ...body, skills: body.skills.filter(s => isId(s.id) && isKnown(s.id.split('/')[0] ?? '')).map(({ install: _, ...s }) => s) })
  } catch {
    return UNAVAILABLE
  }
}
