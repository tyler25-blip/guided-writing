// v4 brain sandbox: chat with the v4 main AI through the real API and see, every turn,
// where the four inner questions went, whether the reply was refused, and in which category.
// Run: npm run sandbox   (reads ANTHROPIC_API_KEY from .env) → http://localhost:8790
// Every turn is appended to logs/sandbox-YYYY-MM-DD.jsonl (logs/ is not committed).
import Anthropic from '@anthropic-ai/sdk'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { isCrisis } from '../src/triggers.ts'
import { MODES, OPEN, SCHEMA, type Mode } from './prompt.ts'
import { FRIEND_SCHEMA, friendSystem, systemFor, TURN_SCHEMA, type Card, type Loop } from './brain-v4.ts'

const PORT = Number(process.env.SANDBOX_PORT ?? 8790)
const HOST = process.env.SANDBOX_HOST ?? '127.0.0.1'
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY)
const client = hasKey ? new Anthropic({ maxRetries: 1 }) : null
const PAGE = new URL('./index.html', import.meta.url)

// US$ per million tokens (input, output), from the spec, section 7.
const PRICE: Record<string, [number, number]> = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10] }
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

type Turn = { role: 'user' | 'assistant'; content: string }
type Req = { model: string; mode: Mode; effort: 'low' | 'medium' | 'high'; fallback: boolean; messages: Turn[] }

function splitVisible(text: string) {
  const m = text.split(/\n\s*-{3,}\s*\n/)
  if (m.length < 2) return { inner: '', reply: text.trim() }
  return { inner: m[0].replace(/^\s*內心[：:]\s*/, '').trim(), reply: m.slice(1).join('\n').replace(/^\s*回覆[：:]\s*/, '').trim() }
}

async function chat(r: Req) {
  if (!(r.mode in MODES)) throw new Error(`unknown mode ${r.mode}`)
  if (!PRICE[r.model]) throw new Error(`unknown model ${r.model}`)
  const t0 = Date.now()
  const body: any = {
    model: r.model,
    max_tokens: 8000,
    system: MODES[r.mode],
    thinking: { type: 'adaptive', display: 'summarized' },
    output_config: r.mode === 'json' ? { effort: r.effort, format: { type: 'json_schema', schema: SCHEMA } } : { effort: r.effort },
    messages: [{ role: 'user', content: OPEN }, ...r.messages],
  }
  const res: any = r.fallback
    ? await client!.beta.messages.create({ ...body, fallbacks: 'default', betas: [FALLBACK_BETA] })
    : await client!.messages.create(body)

  const blocks: any[] = res.content ?? []
  const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('')
  const thinking = blocks.filter((b) => b.type === 'thinking').map((b) => b.thinking).join('\n\n')
  const fb = blocks.find((b) => b.type === 'fallback')
  const refused = res.stop_reason === 'refusal'

  let reply = ''
  let inner: unknown = ''
  let parseError = ''
  if (!refused) {
    if (r.mode === 'json') {
      try {
        const j = JSON.parse(text)
        reply = j.reply ?? ''
        inner = j.inner ?? ''
      } catch {
        parseError = 'JSON 解析失敗，下面是原文'
        reply = text
      }
    } else if (r.mode === 'visible') {
      ;({ reply, inner } = splitVisible(text))
    } else reply = text.trim()
  }

  // Bill every attempt (a fallback response lists each one in usage.iterations).
  const iters: any[] = res.usage?.iterations?.length ? res.usage.iterations : [{ model: res.model, ...res.usage }]
  const cost = iters.reduce((s, it) => {
    const [i, o] = PRICE[it.model] ?? PRICE[r.model]
    return s + ((it.input_tokens ?? 0) * i + (it.output_tokens ?? 0) * o) / 1e6
  }, 0)

  return {
    ms: Date.now() - t0,
    requested_model: r.model,
    served_model: res.model,
    mode: r.mode,
    effort: r.effort,
    stop_reason: res.stop_reason,
    refusal: refused
      ? { category: res.stop_details?.category ?? null, explanation: res.stop_details?.explanation ?? null, partial_discarded: text }
      : null,
    fallback: fb ? { from: fb.from?.model, to: fb.to?.model, category: fb.trigger?.category ?? null } : null,
    reply,
    inner,
    parseError,
    thinking,
    usage: res.usage,
    cost,
  }
}

// /v4/ai: one turn of the main AI on the new interface (cards, map, characters). Returns JSON for the page.
type V4Req = { model?: string; effort?: 'low' | 'medium' | 'high'; messages: Turn[]; cards: Card[]; friends: string[]; crisis: boolean; loops?: Loop[] }
async function v4turn(r: V4Req) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const effort = r.effort ?? 'medium'
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model,
    max_tokens: 8000,
    system: systemFor(r.cards, r.friends, r.crisis, r.loops ?? []),
    thinking: { type: 'adaptive', display: 'summarized' },
    output_config: { effort, format: { type: 'json_schema', schema: TURN_SCHEMA } },
    messages: r.messages.length ? r.messages : [{ role: 'user', content: OPEN }],
  } as any)
  const blocks: any[] = res.content ?? []
  const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('')
  const thinking = blocks.filter((b) => b.type === 'thinking').map((b) => b.thinking).join('\n\n')
  const [pi, po] = PRICE[model]
  const cost = ((res.usage?.input_tokens ?? 0) * pi + (res.usage?.output_tokens ?? 0) * po) / 1e6
  const base = { ms: Date.now() - t0, model, effort, stop_reason: res.stop_reason, thinking, cost }
  if (res.stop_reason === 'refusal') return { ...base, refusal: { category: res.stop_details?.category ?? null, explanation: res.stop_details?.explanation ?? null } }
  try {
    return { ...base, out: JSON.parse(text) }
  } catch {
    return { ...base, out: { reply: text, propose_card: false, propose_loop: false, recommend: '', crisis: false }, parseError: true }
  }
}

// /v4/ai: one turn of a character's chat (plain text)
type FriendReq = { model?: string; effort?: 'low' | 'medium' | 'high'; id: string; name: string; messages: Turn[]; cards: Card[]; turns?: number }
async function friendTurn(r: FriendReq) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model,
    max_tokens: 4000,
    system: friendSystem(r.id, r.name, r.cards, r.turns ?? 0),
    thinking: { type: 'adaptive', display: 'summarized' },
    output_config: { effort: r.effort ?? 'medium', format: { type: 'json_schema', schema: FRIEND_SCHEMA } },
    messages: r.messages,
  } as any)
  const blocks: any[] = res.content ?? []
  const [pi, po] = PRICE[model]
  return {
    ms: Date.now() - t0,
    model,
    stop_reason: res.stop_reason,
    refusal: res.stop_reason === 'refusal' ? { category: res.stop_details?.category ?? null } : null,
    out: (() => {
      const text = blocks.filter((b) => b.type === 'text').map((b) => b.text).join('').trim()
      try {
        return JSON.parse(text)
      } catch {
        return { reply: text, propose_card: false }
      }
    })(),
    thinking: blocks.filter((b) => b.type === 'thinking').map((b) => b.thinking).join('\n\n'),
    cost: ((res.usage?.input_tokens ?? 0) * pi + (res.usage?.output_tokens ?? 0) * po) / 1e6,
  }
}

function log(entry: unknown) {
  mkdirSync('logs', { recursive: true })
  appendFileSync(`logs/sandbox-${new Date().toISOString().slice(0, 10)}.jsonl`, JSON.stringify(entry) + '\n')
}

createServer(async (req, res) => {
  const json = (code: number, body: unknown) => res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }).end(JSON.stringify(body))
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html'))
    return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(readFileSync(PAGE))
  if (req.url === '/api/health') return json(200, { key: hasKey })
  if (req.url === '/api/v4/health') return json(200, { key: hasKey })
  if (req.url === '/api/v4/turn' && req.method === 'POST') {
    if (!client) return json(503, { error: '.env 裡沒有 ANTHROPIC_API_KEY。' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 1_000_000) return json(413, { error: '對話太長' })
    const r = JSON.parse(raw) as V4Req
    try {
      const out = await v4turn(r)
      log({ at: new Date().toISOString(), page: 'v4/ai', last_user: r.messages.at(-1)?.content, cards: r.cards.length, ...out })
      console.log(`[v4/ai] ${out.model} ${out.stop_reason}${'refusal' in out ? ` (${out.refusal?.category})` : ''} ${out.ms}ms $${out.cost.toFixed(4)}`)
      return json(200, out)
    } catch (e: any) {
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e?.message ?? e)
      console.error('[v4/ai]', msg)
      return json(502, { error: msg })
    }
  }
  if (req.url === '/api/v4/friend' && req.method === 'POST') {
    if (!client) return json(503, { error: '.env 裡沒有 ANTHROPIC_API_KEY。' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 1_000_000) return json(413, { error: '對話太長' })
    const r = JSON.parse(raw) as FriendReq
    try {
      const out = await friendTurn(r)
      log({ at: new Date().toISOString(), page: 'v4/ai friend', friend: r.id, last_user: r.messages.at(-1)?.content, ...out })
      console.log(`[v4/ai ${r.id}] ${out.model} ${out.stop_reason} ${out.ms}ms $${out.cost.toFixed(4)}`)
      return json(200, out)
    } catch (e: any) {
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e?.message ?? e)
      console.error('[v4/ai friend]', msg)
      return json(502, { error: msg })
    }
  }
  if (req.url === '/api/chat' && req.method === 'POST') {
    if (!client) return json(503, { error: '.env 裡沒有 ANTHROPIC_API_KEY。放好金鑰後重新啟動沙盒（npm run sandbox）。' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 500_000) return json(413, { error: '對話太長' })
    const r = JSON.parse(raw) as Req
    const last = r.messages.at(-1)
    const crisis = last?.role === 'user' && isCrisis(last.content)
    try {
      const out = { ...(await chat(r)), crisis_keyword: crisis }
      log({ at: new Date().toISOString(), last_user: last?.content, ...out })
      console.log(`[sandbox] ${out.served_model} ${out.mode} ${out.stop_reason}${out.refusal ? ` (${out.refusal.category})` : ''}${out.fallback ? ` fallback→${out.fallback.to}` : ''} ${out.ms}ms $${out.cost.toFixed(4)}`)
      return json(200, out)
    } catch (e: any) {
      const status = e instanceof Anthropic.APIError ? e.status : 500
      const hint = status === 401 ? '金鑰無效（401）。請到 Claude Console 重新建一把，貼進 .env 後重新啟動。' : ''
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e?.message ?? e)
      console.error('[sandbox]', msg)
      log({ at: new Date().toISOString(), last_user: last?.content, error: msg })
      return json(502, { error: hint || msg })
    }
  }
  json(404, { error: 'not found' })
}).listen(PORT, HOST, () => {
  console.log(`v4 sandbox → http://localhost:${PORT}  (key ${hasKey ? 'found' : 'MISSING: put ANTHROPIC_API_KEY in .env'})`)
})
