// v4 brain sandbox: chat with the v4 main AI through the real API and see, every turn,
// where the four inner questions went, whether the reply was refused, and in which category.
// Run: npm run sandbox   (reads ANTHROPIC_API_KEY from .env) → http://localhost:8790
// Every turn is appended to logs/sandbox-YYYY-MM-DD.jsonl (logs/ is not committed).
import Anthropic from '@anthropic-ai/sdk'
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { isCrisis } from '../src/triggers.ts'
import { MODES, OPEN, SCHEMA, type Mode } from './prompt.ts'
import { DEMO_MODEL, DEMO_SCHEMA, demoInput, demoSystem, demoSystemEn } from './demo.ts'
import { FRIEND_SCHEMA, friendSystem, IN_ENGLISH, systemFor, TURN_SCHEMA, type Aside, type Card, type Loop, type Turn } from './brain-v4.ts'
import { ORGANIZER_MODEL, ORGANIZER_SCHEMA, organizerInput, organizerSystem, type OrganizeReq } from './organizer.ts'

const PORT = Number(process.env.SANDBOX_PORT ?? 8790)
const HOST = process.env.SANDBOX_HOST ?? '127.0.0.1'
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY)
const client = hasKey ? new Anthropic({ maxRetries: 1 }) : null
const PAGE = new URL('./index.html', import.meta.url)

// US$ per million tokens (input, output), from the spec, section 7.
const PRICE: Record<string, [number, number]> = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10] }
const FALLBACK_BETA = 'server-side-fallback-2026-07-01'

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
type V4Req = { model?: string; effort?: 'low' | 'medium' | 'high'; lang?: string; messages: Turn[]; cards: Card[]; friends: string[]; crisis: boolean; loops?: Loop[]; aside?: Aside }
async function v4turn(r: V4Req) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const effort = r.effort ?? 'medium'
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model,
    max_tokens: 8000,
    system: systemFor(r.cards, r.friends, r.crisis, r.loops ?? [], r.aside) + (r.lang === 'en' ? IN_ENGLISH : ''),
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
    return { ...base, out: { reply: text, propose_card: false, card: { use: '', focus: false }, propose_loop: false, recommend: '', crisis: false }, parseError: true }
  }
}

// /v4/ai?demo: one line of the person in the demo, played by a small model
type DemoReq = { talk: { who: 'ai' | 'you'; text: string }[]; goal: string; with: string; lang?: string }
async function demoLine(r: DemoReq) {
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model: DEMO_MODEL,
    max_tokens: 2000,
    system: r.lang === 'en' ? demoSystemEn : demoSystem,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: DEMO_SCHEMA } },
    messages: [{ role: 'user', content: demoInput(r.talk, r.goal, r.with, r.lang) }],
  } as any)
  const text = (res.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
  const cost = ((res.usage?.input_tokens ?? 0) * 0.1 + (res.usage?.output_tokens ?? 0) * 0.5) / 1e6
  return { ms: Date.now() - t0, cost, text: res.stop_reason === 'end_turn' ? (JSON.parse(text).text as string) : '' }
}

// /v4/ai: the 整理 AI, after each reply of the main AI
async function organize(r: OrganizeReq & { lang?: string }) {
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model: ORGANIZER_MODEL,
    max_tokens: 8000,
    system: organizerSystem + (r.lang === 'en' ? IN_ENGLISH : ''),
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ORGANIZER_SCHEMA } },
    messages: [{ role: 'user', content: organizerInput(r) }],
  } as any)
  const text = (res.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
  const [pi, po] = (res.usage?.input_tokens ?? 0) > 100_000 ? [0.5, 2.5] : [0.1, 0.5]
  const cost = ((res.usage?.input_tokens ?? 0) * pi + (res.usage?.output_tokens ?? 0) * po) / 1e6
  return { ms: Date.now() - t0, model: ORGANIZER_MODEL, stop_reason: res.stop_reason, cost, out: res.stop_reason === 'end_turn' ? JSON.parse(text) : null }
}

// /v4/ai: one turn of a character's chat (plain text)
type FriendReq = { model?: string; effort?: 'low' | 'medium' | 'high'; lang?: string; id: string; name: string; messages: Turn[]; cards: Card[]; turns?: number }
async function friendTurn(r: FriendReq) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const t0 = Date.now()
  const res: any = await client!.messages.create({
    model,
    max_tokens: 4000,
    system: friendSystem(r.id, r.name, r.cards, r.turns ?? 0) + (r.lang === 'en' ? IN_ENGLISH : ''),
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
  if (req.url === '/api/v4/organize' && req.method === 'POST') {
    if (!client) return json(503, { error: '.env 裡沒有 ANTHROPIC_API_KEY。' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 1_000_000) return json(413, { error: '對話太長' })
    try {
      const out = await organize(JSON.parse(raw) as OrganizeReq)
      // what it wrote about the user stays out of the log: the record lives in the user's browser only
      log({ at: new Date().toISOString(), page: 'v4/ai organize', model: out.model, stop_reason: out.stop_reason, ms: out.ms, cost: out.cost, notes: out.out?.notes.length, drafts: out.out?.drafts.length })
      console.log(`[v4/ai 整理] ${out.model} ${out.stop_reason} ${out.ms}ms $${out.cost.toFixed(4)}`)
      return json(200, out)
    } catch (e: any) {
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e?.message ?? e)
      console.error('[v4/ai 整理]', msg)
      return json(502, { error: msg })
    }
  }
  // ?demo=record: the finished run, played back by ?demo
  if (req.url === '/api/v4/demo-save' && req.method === 'POST') {
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 10_000_000) return json(413, { error: '太大' })
    const run = JSON.parse(raw)
    if (!Array.isArray(run.calls)) return json(400, { error: '格式不對' })
    writeFileSync(`public/v4/demo-run${run.lang === 'en' ? '-en' : ''}.json`, JSON.stringify(run, null, 1) + '\n')
    console.log(`[v4/ai demo] saved ${run.calls.length} answers`)
    return json(200, { ok: true })
  }
  if (req.url === '/api/v4/demo-user' && req.method === 'POST') {
    if (!client) return json(503, { error: '.env 裡沒有 ANTHROPIC_API_KEY。' })
    let raw = ''
    for await (const chunk of req) raw += chunk
    if (raw.length > 1_000_000) return json(413, { error: '對話太長' })
    try {
      const out = await demoLine(JSON.parse(raw) as DemoReq)
      log({ at: new Date().toISOString(), page: 'v4/ai demo user', ms: out.ms, cost: out.cost })
      console.log(`[v4/ai demo] ${DEMO_MODEL} ${out.ms}ms $${out.cost.toFixed(4)}`)
      return json(200, out)
    } catch (e: any) {
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e?.message ?? e)
      console.error('[v4/ai demo]', msg)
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
