// The study's cloud (worker/): with consent, each v3 map is uploaded under the nickname they chose; researchers read them with a password.
// Consent lives in localStorage thought-map-v3-consent: { name, share, sids } (sids = every map id uploaded from this browser, so
// "stop sharing" can delete them all). The AI key is never part of a map, so it is never uploaded.
import type { State } from './MapApp.tsx'

// the deployed Worker; locally the `wrangler dev` one (npx wrangler@4.169.1 dev --port 8790, in worker/)
const PROD = 'https://thought-map-study.focus-anchor.workers.dev'
export const CLOUD: string = import.meta.env.VITE_CLOUD_URL ?? (import.meta.env.DEV ? 'http://localhost:8790' : PROD)

export type Consent = { name: string; share: boolean; sids: string[] }
const CONSENT = 'thought-map-v3-consent'
export const getConsent = (): Consent | null => {
  try {
    const c = JSON.parse(localStorage.getItem(CONSENT) ?? 'null')
    return c && typeof c.name === 'string' ? c : null
  } catch {
    return null
  }
}
export const saveConsent = (c: Consent) => localStorage.setItem(CONSENT, JSON.stringify(c))
export const newSid = () => crypto.randomUUID()

// upload one map (whole saved state); false when there is no cloud or it failed (the next change tries again)
// v4 maps (src/v4ai/study.ts) use the same table; their ids start with v4-, so each report lists only its own
export const V4_ID = 'v4-'
export async function upload(sid: string, name: string, state: unknown): Promise<boolean> {
  if (!CLOUD) return false
  try {
    const r = await fetch(`${CLOUD}/sessions/${sid}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, state }) })
    return r.ok
  } catch {
    return false
  }
}
export async function removeAll(sids: string[]) {
  if (!CLOUD) return true
  const r = await Promise.all(sids.map((sid) => fetch(`${CLOUD}/sessions/${sid}`, { method: 'DELETE' }).then((x) => x.ok, () => false)))
  return r.every(Boolean)
}

// researcher side (/v3/report)
export type CloudRow = { id: string; name: string; created: number; updated: number }
const auth = (pw: string) => ({ headers: { authorization: `Bearer ${pw}` } })
export async function listCloud(pw: string): Promise<CloudRow[] | 'password' | 'offline'> {
  if (!CLOUD) return 'offline'
  try {
    const r = await fetch(`${CLOUD}/sessions`, auth(pw))
    if (r.status === 401) return 'password'
    return r.ok ? ((await r.json()) as { sessions: CloudRow[] }).sessions : 'offline'
  } catch {
    return 'offline'
  }
}
export async function getCloud<T = State>(pw: string, id: string): Promise<T | null> {
  try {
    const r = await fetch(`${CLOUD}/sessions/${id}`, auth(pw))
    return r.ok ? ((await r.json()) as { state: T }).state : null
  } catch {
    return null
  }
}
