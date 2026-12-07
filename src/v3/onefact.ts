// look=v3: one fact per thought or feeling, and a copy on the loop (Nicole 2026-12-07; spec docs/superpowers/specs/2026-12-07-v3-one-fact-rule.md).
//   1. A thought (B) or feeling (C) that several facts (A) point at keeps one of those lines on the map: its trigger, the fact latest in story time
//      among those said before it (none said before it: the earliest). The other lines stay in the data (the AI and the summary still use them) but are
//      not drawn, and the card hangs from the trigger's column. The loop's own lines do not count.
//   2. A thought or feeling on the loop's circle that also has a trigger off the circle stays in its trigger's column; the circle gets a copy of it
//      (id COPY + id) and the loop's lines run to and from the copy, so the circle is always whole. The copy is the same card shown twice: one card in the data.
// Plain code, no AI. Only the view changes: the cards and edges handed to the layout (spine.ts) and to the line routing.
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import { ringOrder, storyOrder } from './spine.ts'

type C = { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string }
type E = { id: string; from: string; to: string }

export const COPY = 'ring~'
export const copyId = (id: string) => COPY + id
export const isCopy = (id: string) => id.startsWith(COPY)
export const origId = (id: string) => (isCopy(id) ? id.slice(COPY.length) : id)

const held = (k?: Kind) => k === 'B' || k === 'C'

export type OneFact<T, F> = { cards: T[]; edges: F[]; hidden: Set<string>; copies: Set<string> }

export function oneFact<T extends C, F extends E>(cards: T[], edges: F[]): OneFact<T, F> {
  const byId = new Map(cards.map((c) => [c.id, c]))
  const onLoop = new Set(loops(edges).flat())
  const facts = storyOrder(cards.filter((c) => c.kind === 'A'))
  const rank = new Map(facts.map((f, i) => [f.id, i]))

  // 1. the trigger of each thought / feeling; the other fact lines are hidden
  const hidden = new Set<string>()
  const trigger = new Map<string, string>()
  for (const c of cards) {
    if (!held(c.kind)) continue
    const ins = edges.filter((e) => e.to === c.id && !onLoop.has(e.id) && rank.has(e.from))
    if (!ins.length) continue
    const by = (e: E) => rank.get(e.from)!
    const before = ins.filter((e) => (byId.get(e.from)!.from ?? Infinity) <= (c.from ?? Infinity))
    const keep = before.length ? before.reduce((m, e) => (by(e) > by(m) ? e : m)) : ins.reduce((m, e) => (by(e) < by(m) ? e : m))
    trigger.set(c.id, keep.from)
    for (const e of ins) if (e !== keep) hidden.add(e.id)
  }

  // 2. the circle (the same test as spine.ts: three or more cards, at most one fact): copy the thoughts / feelings on it that have a trigger
  const order = ringOrder(edges).filter((id) => byId.has(id))
  const ringOk = order.length >= 3 && order.filter((id) => byId.get(id)!.kind === 'A').length <= 1
  const copies = new Set(ringOk ? order.filter((id) => held(byId.get(id)!.kind) && trigger.has(id)) : [])

  const outCards = [...cards, ...cards.filter((c) => copies.has(c.id)).map((c) => ({ ...c, id: copyId(c.id) }))]
  const to = (id: string, e: E) => (copies.has(id) && onLoop.has(e.id) ? copyId(id) : id)
  const outEdges = edges.filter((e) => !hidden.has(e.id)).map((e) => (onLoop.has(e.id) && (copies.has(e.from) || copies.has(e.to)) ? { ...e, from: to(e.from, e), to: to(e.to, e) } : e))
  return { cards: outCards, edges: outEdges, hidden, copies }
}
