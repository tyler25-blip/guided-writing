// How the v4 pages reach the AI. /v4/ai: the sandbox server on this computer. /v4/test (the user test): with the participant's own key,
// straight from this browser to Anthropic, running the same code as the server (sandbox/calls.ts); without one, the sandbox server if it is here.
import Anthropic from '@anthropic-ai/sdk'
import { friendTurn, organize, v4turn } from '../../sandbox/calls.ts'
import { t } from '../v3/lang.ts'

export const STUDY = /\/v4\/test\/?$/.test(globalThis.location?.pathname ?? '')
const KEYNAME = 'tm-api-key' // the same place as v3, so a key saved there works here too
const CALLS = { turn: v4turn, organize, friend: friendTurn }

export const getKey = () => {
  try {
    return localStorage.getItem(KEYNAME) ?? ''
  } catch {
    return ''
  }
}
let client: Anthropic | null = null
export const setKey = (k: string) => {
  try {
    if (k) localStorage.setItem(KEYNAME, k)
    else localStorage.removeItem(KEYNAME)
  } catch {
    /* private window: the key just isn't kept */
  }
  client = null
}
const open = (apiKey: string) => new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 2 })

// only what a header can carry: quotes, spaces or a "KEY=" pasted along are dropped
export const cleanKey = (v: string) => v.match(/sk-ant-[\w-]+/)?.[0] ?? ''
/** Asks Anthropic for its list of models (free) to see whether the key works. */
export async function tryKey(k: string): Promise<'ok' | 'wrong' | 'offline'> {
  try {
    await open(k).models.list({ limit: 1 })
    return 'ok'
  } catch (e) {
    return e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError ? 'wrong' : 'offline'
  }
}

export async function post(path: keyof typeof CALLS, body: unknown, signal?: AbortSignal): Promise<any> {
  const key = STUDY && getKey()
  if (key) {
    const out = await (CALLS[path] as (c: Anthropic, r: any) => Promise<unknown>)((client ??= open(key)), body)
    signal?.throwIfAborted()
    return out
  }
  const r = await fetch(`/api/v4/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, signal, body: JSON.stringify(body) })
  const res = await r.json()
  if (!r.ok) throw new Error(res.error ?? r.status)
  return res
}

/** What to tell the user when a reply did not come. key = the key itself is the problem. */
export function trouble(e: unknown): { text: string; key?: boolean } {
  if (STUDY && !getKey() && !import.meta.env.DEV) return { key: true, text: t('The AI needs your key before it can answer. Add it at the top right, then try again.', 'AI 需要你的金鑰才能回覆。請在右上角貼上金鑰，再試一次。') }
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { key: true, text: t('The AI key does not work. Please check it at the top right, then try again.', 'AI 金鑰不能用。請到右上角檢查金鑰，再試一次。') }
  if (e instanceof Anthropic.APIError && /credit balance/i.test(e.message)) return { key: true, text: t('The AI key has no credit left. Add credit or use another key, then try again.', 'AI 金鑰的額度用完了。請加值或換一把金鑰，再試一次。') }
  if (e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && (e.status ?? 0) >= 500)) return { text: t('The AI is busy right now. Please try again in a moment.', 'AI 現在有點忙，請等一下再試。') }
  return { text: t("Can't reach the AI.", '連不上 AI。') }
}
