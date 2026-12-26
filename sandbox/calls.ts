// The three AI calls of v4 (main AI, 整理 AI, a character), in one place: the sandbox server runs them with the key in .env,
// the user-test page (/v4/test) runs the same code in the browser with the participant's own key.
import type Anthropic from '@anthropic-ai/sdk'
import { FRIEND_SCHEMA, friendSystem, IN_ENGLISH, systemFor, TURN_SCHEMA, type Aside, type Card, type Loop, type Turn } from './brain-v4.ts'
import { ORGANIZER_MODEL, ORGANIZER_SCHEMA, organizerInput, organizerSystem, type OrganizeReq } from './organizer.ts'
import { OPEN } from './prompt.ts'

// US$ per million tokens (input, output), from the spec, section 7.
export const PRICE: Record<string, [number, number]> = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10] }

// /v4/ai: one turn of the main AI on the new interface (cards, map, characters). Returns JSON for the page.
export type V4Req = { model?: string; effort?: 'low' | 'medium' | 'high'; lang?: string; messages: Turn[]; cards: Card[]; friends: string[]; crisis: boolean; loops?: Loop[]; aside?: Aside }
export async function v4turn(client: Anthropic, r: V4Req) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const effort = r.effort ?? 'medium'
  const t0 = Date.now()
  const res: any = await client.messages.create({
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

// /v4/ai: the 整理 AI, after each reply of the main AI
export async function organize(client: Anthropic, r: OrganizeReq & { lang?: string }) {
  const t0 = Date.now()
  const res: any = await client.messages.create({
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
export type FriendReq = { model?: string; effort?: 'low' | 'medium' | 'high'; lang?: string; id: string; name: string; messages: Turn[]; cards: Card[]; turns?: number }
export async function friendTurn(client: Anthropic, r: FriendReq) {
  const model = r.model && PRICE[r.model] ? r.model : 'claude-opus-5-5'
  const t0 = Date.now()
  const res: any = await client.messages.create({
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
