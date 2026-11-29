// Thought map v3 study backend (Cloudflare Worker + D1).
// Participants (who agreed on the consent card) PUT / DELETE their own maps by a random id they generated; they cannot read anything back.
// Researchers list and read every map with one shared password (Worker secret RESEARCH_PASSWORD), sent as "Authorization: Bearer …".
type D1 = {
  prepare(q: string): { bind(...v: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }> } }
}
type Env = { DB: D1; RESEARCH_PASSWORD?: string }

const MAX = 1_000_000 // bytes per map
const ID = /^[a-z0-9-]{16,64}$/
const ORIGINS = [/^https:\/\/tyler25-blip\.github\.io$/, /^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/]

const cors = (origin: string | null): Record<string, string> =>
  origin && ORIGINS.some((r) => r.test(origin))
    ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'GET, PUT, DELETE, OPTIONS', 'access-control-allow-headers': 'content-type, authorization', 'access-control-max-age': '86400', vary: 'origin' }
    : { vary: 'origin' }

// constant-time compare (hash both sides so lengths match)
async function same(a: string, b: string) {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = await Promise.all([h(a), h(b)])
  let d = 0
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}
const researcher = async (req: Request, env: Env) => {
  const got = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  return !!env.RESEARCH_PASSWORD && !!got && (await same(got, env.RESEARCH_PASSWORD))
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const h = cors(req.headers.get('origin'))
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...h, 'content-type': 'application/json', 'cache-control': 'no-store' } })
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h })
    const path = new URL(req.url).pathname.replace(/\/+$/, '')
    const id = path.match(/^\/sessions\/([^/]+)$/)?.[1]
    if (path === '/sessions' && req.method === 'GET') {
      if (!(await researcher(req, env))) return json(401, { error: 'password' })
      const { results } = await env.DB.prepare('SELECT id, name, created, updated FROM sessions ORDER BY updated DESC LIMIT 500').bind().all()
      return json(200, { sessions: results })
    }
    if (id === undefined) return json(404, { error: 'not found' })
    if (!ID.test(id)) return json(400, { error: 'bad id' })
    if (req.method === 'GET') {
      if (!(await researcher(req, env))) return json(401, { error: 'password' })
      const row = await env.DB.prepare('SELECT id, name, state, created, updated FROM sessions WHERE id = ?').bind(id).first<{ state: string }>()
      return row ? json(200, { ...row, state: JSON.parse(row.state) }) : json(404, { error: 'not found' })
    }
    if (req.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run()
      return json(200, { ok: true })
    }
    if (req.method === 'PUT') {
      const text = await req.text()
      if (text.length > MAX) return json(413, { error: 'too large' })
      let b: { name?: unknown; state?: { msgs?: unknown } }
      try {
        b = JSON.parse(text)
      } catch {
        return json(400, { error: 'bad json' })
      }
      const name = typeof b.name === 'string' ? b.name.trim().slice(0, 40) : ''
      if (!name || !b.state || !Array.isArray(b.state.msgs)) return json(400, { error: 'name and state.msgs required' })
      const now = Date.now()
      await env.DB.prepare('INSERT INTO sessions (id, name, state, created, updated) VALUES (?1, ?2, ?3, ?4, ?4) ON CONFLICT(id) DO UPDATE SET name = ?2, state = ?3, updated = ?4')
        .bind(id, name, JSON.stringify(b.state), now)
        .run()
      return json(200, { ok: true })
    }
    return json(405, { error: 'method' })
  },
}
