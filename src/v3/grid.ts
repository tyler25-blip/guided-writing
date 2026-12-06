// look=v2 only (spec 2026-12-05-v3-looks-design.md §6, Tyler 2026-12-06): the cards lie on a grid of 315px cells (a 252px card in the middle of each: 80% of it, as in the Figma), a nine-square grid that grows outward. Plain code, no AI.
//   the spine: the facts, one row (row 0), left to right in story time, side by side; inside the spine, row 0 is for facts only
//   the circle: a loop of 3–4 cards with at most one fact rings the empty cell above that fact: the fact at the bottom, then left, (top,) right,
//   in the order the loop runs. Its middle, its top (three cards) and the four corner cells round the middle stay empty, so the arcs show
//   everyone else, nearest the spine first: the cheapest free spot touching a card it is joined to (side by side, else corner to corner).
//   Joined to several far-apart cards, it sticks to the nearest one; the far one gets no line (Tyler). Nothing touching free: the nearest free spot
//   heads: a rounded triangle in the seam between two touching cards that are joined, pointing the way the line runs
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import { CELL, type Size } from './size.ts'
import { ringOrder, storyOrder, type Box, type Ring, type Spine } from './spine.ts'

type GC = { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string; side?: unknown }
type GE = { id: string; from: string; to: string }
export type Cell = { c: number; r: number; w: number; h: number } // column, row, width, height, in cells
const LATE = 1e9

// the grid's pitch: a card (252px a cell) sits in the middle of a 315px cell, so it fills 80% of it and the cards breathe, like the Figma (Tyler 2026-12-06)
export const PITCH = 315
const P = PITCH
// where a card d cells big and w × h px lies when it takes cell k: in the middle of its cells
const inset = (n: number, px: number) => (n * P - px) / 2
export const toPx = (k: Cell, s: Size) => ({ x: k.c * P + inset(k.w, s.w), y: k.r * P + inset(k.h, s.h) })
export const dims = (s: Size) => ({ w: Math.max(1, Math.round(s.w / CELL)), h: Math.max(1, Math.round(s.h / CELL)) })
export const overlaps = (a: Cell, b: Cell) => a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h
// how two cells touch: 'side' (they share part of an edge), 'corner' (only a corner), else null (apart, or overlapping)
export function touch(a: Cell, b: Cell): 'side' | 'corner' | null {
  if (overlaps(a, b)) return null
  const ox = Math.min(a.c + a.w, b.c + b.w) - Math.max(a.c, b.c) // > 0 they overlap on x, 0 they just meet, < 0 apart
  const oy = Math.min(a.r + a.h, b.r + b.h) - Math.max(a.r, b.r)
  if (ox < 0 || oy < 0) return null
  return ox > 0 || oy > 0 ? 'side' : 'corner'
}
// a card's box (px) as cells; null when it is not on the grid
export function cellOf(b: Box): Cell | null {
  const { w, h } = dims(b)
  const v = [(b.x - inset(w, b.w)) / P, (b.y - inset(h, b.h)) / P]
  if (v.some((n) => Math.abs(n - Math.round(n)) > 0.01)) return null
  const [c, r] = v.map(Math.round)
  return { c, r, w, h }
}
// every cell a box (px) covers, even off the grid
export const loose = (b: Box): Cell => {
  const [c, r] = [Math.floor(b.x / P + 0.01), Math.floor(b.y / P + 0.01)]
  return { c, r, w: Math.max(1, Math.ceil((b.x + b.w) / P - 0.01) - c), h: Math.max(1, Math.ceil((b.y + b.h) / P - 0.01) - r) }
}

// which side of the spine a card wants: -1 above (thoughts, feelings, side comments, no kind), 1 below (next steps), 0 the side of the card it touches (another way)
export const wantOf = (kind?: Kind) => (kind === 'NEXT' ? 1 : kind === 'DE' ? 0 : -1)
// what a spot costs (lower is better): only a corner touching 3, the wrong side of the spine 4, covering row 0 2,
// then half a point per row away from the spine and 0.3 per column away from the card it hangs from
function cost(b: Cell, p: Cell, want: number, t: 'side' | 'corner' | null, colW = 0.3): number {
  const mid = b.r + (b.h - 1) / 2
  const side = want || Math.sign(p.r + (p.h - 1) / 2) || -1
  const row0 = b.r <= 0 && b.r + b.h > 0
  return (t === 'corner' ? 3 : 0) + (!row0 && Math.sign(mid) !== side ? 4 : 0) + (row0 ? 2 : 0) + Math.abs(mid) * 0.5 + Math.abs(b.c + b.w / 2 - (p.c + p.w / 2)) * colW
}
// the cheapest free spot for a card d cells big next to one of `near`: touching it if any spot is free, else the nearest free spot
export function best(d: { w: number; h: number }, near: Cell[], want: number, free: (b: Cell) => boolean, colW = 0.3): Cell {
  let pick: Cell | null = null
  let low = Infinity
  for (const p of near)
    for (let r = p.r - d.h; r <= p.r + p.h; r++)
      for (let c = p.c - d.w; c <= p.c + p.w; c++) {
        const b = { c, r, ...d }
        const t = touch(b, p)
        if (!t || !free(b)) continue
        const k = cost(b, p, want, t, colW)
        if (k < low) [pick, low] = [b, k]
      }
  if (pick) return pick
  const p = near[0] ?? { c: 0, r: 0, w: 1, h: 1 }
  for (let g = 1; g < 40; g++) {
    for (let r = p.r - d.h - g; r <= p.r + p.h + g; r++)
      for (let c = p.c - d.w - g; c <= p.c + p.w + g; c++) {
        const b = { c, r, ...d }
        if (overlaps(b, p) || !free(b)) continue
        const k = cost(b, p, want, null, colW)
        if (k < low) [pick, low] = [b, k]
      }
    if (pick) return pick
  }
  return { c: p.c, r: p.r - 40, ...d }
}

export function grid(cards: GC[], edges: GE[], sizeOf: (c: GC) => Size): Spine {
  const sorted = cards.map((c, i) => ({ c, i })).sort((a, b) => (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i).map((x) => x.c)
  const byId = new Map(cards.map((c) => [c.id, c]))
  const dim = (id: string) => dims(sizeOf(byId.get(id)!))
  const at: Record<string, Cell> = {}
  const side: Spine['side'] = {}
  const anchor: Spine['anchor'] = {}
  const loop = new Set(loops(edges).flat())
  let ring: Ring | undefined
  const keep: Cell[] = [] // cells no card may take: row 0 inside the spine, the circle's room
  const free = (b: Cell) => keep.every((k) => !overlaps(k, b)) && Object.values(at).every((k) => !overlaps(k, b))
  const out = (): Spine => ({ pos: Object.fromEntries(Object.entries(at).map(([id, k]) => [id, toPx(k, sizeOf(byId.get(id)!))])), side, anchor, loop, ring })

  const facts = storyOrder(sorted.filter((c) => c.kind === 'A'))
  if (!facts.length) {
    // nothing that happened yet: everyone in one row
    let c = 0
    for (const x of sorted) {
      at[x.id] = { c, r: 0, ...dim(x.id) }
      side[x.id] = 'spine'
      c += dim(x.id).w
    }
    return out()
  }
  let col = 0
  for (const f of facts) {
    at[f.id] = { c: col, r: 0, ...dim(f.id) }
    side[f.id] = 'spine'
    col += dim(f.id).w
  }
  keep.push({ c: 0, r: 0, w: col, h: 1 })
  const isFact = new Set(facts.map((f) => f.id))

  // which fact a card hangs from (as spine.ts): follow the lines back to the nearest fact; otherwise the last fact said before it; otherwise the first
  const anchorOf = (c: GC): string => {
    const seen = new Set([c.id])
    let todo = [c.id]
    while (todo.length) {
      const next: string[] = []
      for (const id of todo)
        for (const e of edges) {
          if (e.to !== id || seen.has(e.from)) continue
          if (isFact.has(e.from)) return e.from
          seen.add(e.from)
          next.push(e.from)
        }
      todo = next
    }
    const before = facts.filter((f) => (f.from ?? LATE) <= (c.from ?? LATE))
    return (before.reduce<GC | undefined>((m, f) => (!m || (f.from ?? LATE) >= (m.from ?? LATE) ? f : m), undefined) ?? facts[0]).id
  }

  // the circle
  const order = ringOrder(edges).filter((id) => byId.has(id))
  const rf = order.filter((id) => isFact.has(id))
  if (order.length >= 3 && order.length <= 4 && rf.length <= 1) {
    const hub = rf[0] ?? anchorOf(byId.get(order[0])!)
    if (rf.length) while (order[0] !== hub) order.push(order.shift()!)
    const h = at[hub]
    const cy = rf.length ? -1 : -2 // the empty middle: above the fact (no fact on the circle: above the card that sits on the fact)
    const slots = order.length === 3 ? ['bottom', 'left', 'right'] : ['bottom', 'left', 'top', 'right']
    const fits = h.w === 1 && order.every((id, k) => isFact.has(id) || (dim(id).h === 1 && (slots[k] === 'left' || slots[k] === 'right' || dim(id).w === 1)))
    if (fits) {
      order.forEach((id, k) => {
        if (isFact.has(id)) return
        const d = dim(id)
        const s = slots[k]
        at[id] = s === 'bottom' ? { c: h.c, r: cy + 1, ...d } : s === 'top' ? { c: h.c, r: cy - 1, ...d } : s === 'left' ? { c: h.c - d.w, r: cy, ...d } : { c: h.c + 1, r: cy, ...d }
        side[id] = 'ring'
        anchor[id] = hub
      })
      keep.push({ c: h.c, r: cy, w: 1, h: 1 })
      if (order.length === 3) keep.push({ c: h.c, r: cy - 1, w: 1, h: 1 })
      for (const [dc, dr] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) keep.push({ c: h.c + dc, r: cy + dr, w: 1, h: 1 })
      ring = { cx: h.c * P + P / 2, cy: cy * P + P / 2, r: P, ids: order }
    }
  }

  // everyone else, nearest the spine (in lines) first, then in the order said
  const nbrs = (id: string) => edges.flatMap((e) => (e.to === id ? [e.from] : e.from === id ? [e.to] : []))
  const dist = new Map<string, number>(Object.keys(at).map((id) => [id, 0]))
  for (let todo = [...dist.keys()]; todo.length; ) {
    const next: string[] = []
    for (const id of todo)
      for (const n of nbrs(id))
        if (!dist.has(n) && byId.has(n)) {
          dist.set(n, dist.get(id)! + 1)
          next.push(n)
        }
    todo = next
  }
  const rest = sorted
    .filter((c) => !at[c.id])
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (dist.get(a.c.id) ?? LATE) - (dist.get(b.c.id) ?? LATE) || a.i - b.i)
    .map((x) => x.c)
  for (const c of rest) {
    anchor[c.id] = anchorOf(c)
    let near = [...new Set(nbrs(c.id))].filter((id) => at[id]).map((id) => at[id])
    // another way (not a side comment) goes below the spine, in its card's column, stacking down (Tyler 2026-12-06: "往下排", not squeezed in above):
    // it hangs from the spine cell under each card it answers, and from the other ways already placed for the same card
    const below = c.kind === 'DE' && !c.side
    if (below) {
      const of = new Set(nbrs(c.id))
      const sibs = rest.filter((x) => x.kind === 'DE' && !x.side && at[x.id] && nbrs(x.id).some((n) => of.has(n))).map((x) => at[x.id])
      near = [...near.map((p) => (p.r + p.h <= 0 ? { c: p.c, r: 0, w: 1, h: 1 } : p)), ...sibs]
    }
    const k = best(dim(c.id), near.length ? near : [at[anchor[c.id]]], below ? 1 : c.side ? -1 : wantOf(c.kind), free, below ? 1 : 0.3)
    at[c.id] = k
    side[c.id] = k.r < 0 ? 'up' : c.kind === 'NEXT' ? 'next' : 'down'
  }
  return out()
}

// ---- after the layout ---------------------------------------------------------------------------------------------------

export type Head = { id: string; edge?: string; x: number; y: number; angle: number } // px; angle: where the point faces, degrees (0 right, 90 down)
type HC = Box & { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string }
// a rounded triangle for every joined pair of cards that touch: at the middle of the seam they share (corner to corner: at the corner),
// pointing from → to; and between neighbours on the spine, pointing right. skip: the loop's lines (they keep their arcs). One head per pair.
export function heads(cards: HC[], edges: GE[], skip: Set<string> = new Set()): Head[] {
  const k = new Map(cards.flatMap((c) => {
    const x = cellOf(c)
    return x ? [[c.id, x] as const] : []
  }))
  const out: Head[] = []
  const done = new Set<string>()
  const add = (id: string, from: string, to: string, edge?: string) => {
    const [a, b] = [k.get(from), k.get(to)]
    const pair = [from, to].sort().join(' ')
    if (!a || !b || done.has(pair) || !touch(a, b)) return
    done.add(pair)
    const ox = [Math.max(a.c, b.c), Math.min(a.c + a.w, b.c + b.w)]
    const oy = [Math.max(a.r, b.r), Math.min(a.r + a.h, b.r + b.h)]
    const [dx, dy] = [Math.sign(2 * b.c + b.w - 2 * a.c - a.w), Math.sign(2 * b.r + b.h - 2 * a.r - a.h)]
    const angle = ox[0] === ox[1] && oy[0] === oy[1] ? (Math.atan2(dy, dx) * 180) / Math.PI : ox[0] === ox[1] ? (dx > 0 ? 0 : 180) : dy > 0 ? 90 : -90
    out.push({ id, edge, x: ((ox[0] + ox[1]) / 2) * P, y: ((oy[0] + oy[1]) / 2) * P, angle })
  }
  for (const e of edges) if (!skip.has(e.id)) add(e.id, e.from, e.to, e.id)
  const facts = storyOrder(cards.filter((c) => c.kind === 'A'))
  for (let i = 1; i < facts.length; i++) add(`spine-${facts[i - 1].id}-${facts[i].id}`, facts[i - 1].id, facts[i].id)
  return out
}

// the square round the circle that cards added later keep clear of
export const ringRoom = (ring?: Ring): Box[] => (ring ? [{ x: ring.cx - ring.r, y: ring.cy - ring.r, w: 2 * ring.r, h: 2 * ring.r }] : [])

// a spot for one card added after the layout, joined to `to`: touching it where there is room, else the nearest free spot
export function nextTo(boxes: Box[], to: Box, size: Size, kind?: Kind, avoid: Box[] = []): { x: number; y: number } {
  const taken = [...boxes, ...avoid].map(loose)
  const k = best(dims(size), [loose(to)], wantOf(kind), (b) => taken.every((t) => !overlaps(t, b)))
  return toPx(k, size)
}

// the free cell nearest to where a card was dropped (its top-left at x, y)
export function snap(boxes: Box[], x: number, y: number, size: Size, avoid: Box[] = []): { x: number; y: number } {
  const taken = [...boxes, ...avoid].map(loose)
  const d = dims(size)
  const [c0, r0] = [Math.round((x - inset(d.w, size.w)) / P), Math.round((y - inset(d.h, size.h)) / P)]
  for (let g = 0; g < 40; g++) {
    let pick: Cell | null = null
    let low = Infinity
    for (let r = r0 - g; r <= r0 + g; r++)
      for (let c = c0 - g; c <= c0 + g; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== g) continue
        const b = { c, r, ...d }
        if (taken.some((t) => overlaps(t, b))) continue
        const q = toPx(b, size)
        const k = Math.hypot(q.x - x, q.y - y)
        if (k < low) [pick, low] = [b, k]
      }
    if (pick) return toPx(pick, size)
  }
  return toPx({ c: c0, r: r0, ...d }, size)
}
