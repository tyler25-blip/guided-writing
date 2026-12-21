// Where the cards sit on the /v4/ai map (docs/superpowers/specs/2026-12-20-v4ai-map-design.md).
// Events run left to right in the order they happened (each event says which event it came after).
// Thoughts and feelings grow upward from their event as a tree, other views and next steps grow downward:
// when one card leads to two, they sit side by side and the line splits (a fork). A column is as wide as its trees.
// A card the user dragged keeps its place; the others are laid out as usual and step away from it if they would overlap.
import type { Card } from '../../sandbox/brain-v4.ts'

export const W = 200
const GX = 35 // between columns and between side-by-side branches (Figma)
const GY = 56 // between a card and the next one up or down
// rank decides which way a line runs: from the lower to the higher (event → thought → feeling, event → other view → next step)
export const RANK = { event: 0, thought: 1, feeling: 2, other_view: 1, next_step: 2 } as const
type Side = 'spine' | 'up' | 'down'
const side = (c: Card): Side => (c.kind === 'event' ? 'spine' : c.kind === 'thought' || c.kind === 'feeling' ? 'up' : 'down')

// 15px text in a 168px box: CJK is a full em, latin about half
export function estH(c: Card) {
  const w = [...c.text].reduce((n, ch) => n + (/[\u2e80-\uffff]/.test(ch) ? 15 : 8), 0)
  return 14 * 2 + 3 + 20 + 10 + 21 * Math.max(1, Math.ceil(w / 166))
}

export type Placed = Card & { x: number; y: number; h: number; parent?: string }

export const norm = (t: string) => t.replace(/[\s，。、！？,.!?「」『』（）()]/g, '')
/** The card already on the map that says the same thing, if any. */
export const same = (cards: Card[], kind: Card['kind'], text: string) => cards.find((c) => c.kind === kind && norm(c.text) === norm(text))

/** Every pair of linked cards, each once, pointing from the card nearer the timeline to the one further out. */
export function edges(cards: Card[]) {
  const at = new Map(cards.map((c, i) => [c.id, i]))
  const seen = new Set<string>()
  const out: { from: string; to: string }[] = []
  for (const c of cards)
    for (const id of c.links_to) {
      const d = cards[at.get(id) ?? -1]
      if (!d || d.id === c.id) continue
      if (c.kind === 'event' && d.kind === 'event') continue // the timeline draws these
      const key = [c.id, d.id].sort().join('|')
      if (seen.has(key)) continue
      seen.add(key)
      const cFirst = RANK[c.kind] < RANK[d.kind] || (RANK[c.kind] === RANK[d.kind] && at.get(c.id)! < at.get(d.id)!)
      out.push(cFirst ? { from: c.id, to: d.id } : { from: d.id, to: c.id })
    }
  return out
}

/** Events in the order they happened: each goes right after the event it names in `after` ('start' = first, '' = last). */
export function timeline(cards: Card[]) {
  const order: Card[] = []
  for (const e of cards.filter((c) => c.kind === 'event')) {
    const j = e.after ? order.findIndex((o) => o.id === e.after) : -1
    order.splice(e.after === 'start' ? 0 : j >= 0 ? j + 1 : order.length, 0, e)
  }
  return order
}

export function layout(cards: Card[]): Placed[] {
  const idx = new Map(cards.map((c, i) => [c.id, i]))
  const byId = new Map(cards.map((c) => [c.id, c]))
  const near = new Map<string, Card[]>(cards.map((c) => [c.id, []]))
  for (const { from, to } of edges(cards)) near.get(to)!.push(byId.get(from)!)

  // each card's place in a tree: the linked card nearer the timeline, on the same side if there is one
  const parent = new Map<string, string>()
  const rootOf = (id: string, seen = new Set<string>()): Card | undefined => {
    const c = byId.get(id)!
    if (c.kind === 'event') return c
    const p = parent.get(id)
    if (!p || seen.has(id)) return undefined
    seen.add(id)
    return rootOf(p, seen)
  }
  for (const c of cards) {
    if (c.kind === 'event') continue
    const ups = near.get(c.id)!
    const sameSide = ups.filter((d) => side(d) === side(c)).sort((a, b) => RANK[b.kind] - RANK[a.kind] || idx.get(a.id)! - idx.get(b.id)!)
    const event = ups.find((d) => d.kind === 'event')
    // an other view linked to a thought hangs under that thought's event
    const other = ups.map((d) => rootOf(d.id)).find(Boolean)
    const p = sameSide[0] ?? event ?? other
    if (p) parent.set(c.id, p.id)
  }
  const kids = new Map<string, Card[]>()
  for (const c of cards) {
    const p = parent.get(c.id)
    if (p) kids.set(p, [...(kids.get(p) ?? []), c])
  }
  const up = (id: string) => (kids.get(id) ?? []).filter((k) => side(k) === 'up')
  const down = (id: string) => (kids.get(id) ?? []).filter((k) => side(k) === 'down')
  const span = (list: Card[]): number => (list.length ? list.reduce((n, k) => n + width(k), 0) + GX * (list.length - 1) : 0)
  const width = (c: Card): number => Math.max(W, span(kids.get(c.id) ?? []))

  const at = new Map<string, Placed>()
  const put = (c: Card, x: number, y: number, h: number) => at.set(c.id, { ...c, x, y, h, parent: parent.get(c.id) })
  // a row of branches centred on cx, going up (dir -1) from y or down (dir 1)
  const grow = (list: Card[], cx: number, y: number, dir: 1 | -1) => {
    let x = cx - span(list) / 2
    for (const k of list) {
      const w = width(k)
      const h = estH(k)
      const ky = dir < 0 ? y - GY - h : y + GY
      put(k, x + (w - W) / 2, ky, h)
      grow(kids.get(k.id) ?? [], x + w / 2, dir < 0 ? ky : ky + h, dir)
      x += w + GX
    }
  }

  // columns: the timeline, then any card with nothing to hang on
  let x = 0
  const line = timeline(cards)
  const h = Math.max(0, ...line.map(estH)) // the timeline's cards are all as tall as the tallest, so its line runs straight
  for (const e of line) {
    const w = Math.max(W, span(up(e.id)), span(down(e.id)))
    put(e, x + (w - W) / 2, 0, h)
    grow(up(e.id), x + w / 2, 0, -1)
    grow(down(e.id), x + w / 2, h, 1)
    x += w + GX
  }
  for (const c of cards) {
    if (c.kind === 'event' || parent.has(c.id)) continue
    const w = width(c)
    const ch = estH(c)
    const y = side(c) === 'up' ? -GY - ch : (h || 120) + GY
    put(c, x + (w - W) / 2, y, ch)
    grow(kids.get(c.id) ?? [], x + w / 2, side(c) === 'up' ? y : y + ch, side(c) === 'up' ? -1 : 1)
    x += w + GX
  }

  // cards the user moved stay where they were put; the rest step away from them (with whatever grows out of them)
  const pinned = cards.filter((c) => c.pos && at.has(c.id))
  for (const c of pinned) Object.assign(at.get(c.id)!, c.pos)
  const hits = (p: Placed) => pinned.find((q) => q.id !== p.id && overlap(p, at.get(q.id)!))
  const shift = (id: string, dx: number, dy: number) => {
    const p = at.get(id)!
    if (!byId.get(id)!.pos) Object.assign(p, { x: p.x + dx, y: p.y + dy })
    for (const k of kids.get(id) ?? []) shift(k.id, dx, dy)
  }
  const walk = (c: Card) => {
    const p = at.get(c.id)!
    for (let n = 0, q = hits(p); q && !c.pos && n < 20; n++, q = hits(p)) {
      const o = at.get(q.id)!
      if (side(c) === 'up') shift(c.id, 0, o.y - GY / 2 - (p.y + p.h))
      else if (side(c) === 'down') shift(c.id, 0, o.y + o.h + GY / 2 - p.y)
      else shift(c.id, o.x + W + GX - p.x, 0)
    }
    for (const k of kids.get(c.id) ?? []) walk(k)
  }
  if (pinned.length) for (const c of cards) if (!parent.has(c.id)) walk(c)
  return cards.map((c) => at.get(c.id)!).filter(Boolean)
}

const overlap = (a: Placed, b: Placed) => a.x < b.x + W + 8 && b.x < a.x + W + 8 && a.y < b.y + b.h + 8 && b.y < a.y + a.h + 8

export const boxes = (cards: Card[]) => layout(cards).map((c) => ({ x: c.x, y: c.y, w: W, h: c.h }))
