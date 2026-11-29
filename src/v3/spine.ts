// Where the cards lie on the v3 map (plain code, no AI).
//   the spine: what happened, one row through the middle, left to right in the order it happened; it never moves
//   thought / feeling: over the fact they follow from, alternating above / below in the order they were made
//   another way: fanned out below its fact · next step: a column right of the last fact
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import type { Size } from './size.ts'

type SC = { id: string; text: string; kind?: Kind; from?: number }
type SE = { id: string; from: string; to: string }
export type Box = { x: number; y: number; w: number; h: number }
export type Side = 'spine' | 'up' | 'down' | 'next'
export type Spine = { pos: Record<string, { x: number; y: number }>; side: Record<string, Side>; anchor: Record<string, string>; loop: Set<string> }

export const SX = 56 // between cards side by side
export const SY = 64 // between the spine and the cards above / below it, and between stacked cards

const LATE = 1e9 // a card with no message number sorts last

export function spine(cards: SC[], edges: SE[], sizeOf: (c: SC) => Size): Spine {
  const sorted = cards.map((c, i) => ({ c, i })).sort((a, b) => (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i).map((x) => x.c)
  const pos: Spine['pos'] = {}
  const side: Spine['side'] = {}
  const anchor: Spine['anchor'] = {}
  const loop = new Set(loops(edges).flat())
  const facts = sorted.filter((c) => c.kind === 'A')

  if (!facts.length) {
    // nothing that happened yet: everyone in one row
    let x = 0
    for (const c of sorted) (pos[c.id] = { x, y: 0 }), (side[c.id] = 'spine'), (x += sizeOf(c).w + SX)
    return { pos, side, anchor, loop }
  }

  // the spine, centred on one line
  const rowH = Math.max(...facts.map((f) => sizeOf(f).h))
  let x = 0
  for (const f of facts) {
    const s = sizeOf(f)
    pos[f.id] = { x, y: (rowH - s.h) / 2 }
    side[f.id] = 'spine'
    x += s.w + SX
  }
  const spineEnd = x - SX
  const isFact = new Set(facts.map((f) => f.id))
  const factOf = new Map(facts.map((f) => [f.id, f]))
  const mid = (id: string) => pos[id].x + sizeOf(factOf.get(id)!).w / 2

  // which fact a card hangs from: follow the lines back to the nearest fact; otherwise the last fact said before it; otherwise the first
  const anchorOf = (c: SC): string => {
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
    return (facts.filter((f) => (f.from ?? LATE) <= (c.from ?? LATE)).at(-1) ?? facts[0]).id
  }

  // how far out each fact's stacks reach: up = the next free bottom edge above, down = the next free top edge below
  const up: Record<string, number> = {}
  const down: Record<string, number> = {}
  const upEdge = (a: string) => up[a] ?? -SY
  const downEdge = (a: string) => down[a] ?? rowH + SY

  let flip = 0
  for (const c of sorted) {
    if (isFact.has(c.id) || c.kind === 'DE' || c.kind === 'NEXT') continue
    const a = anchorOf(c)
    const s = sizeOf(c)
    anchor[c.id] = a
    if (flip++ % 2 === 0) {
      const y = upEdge(a) - s.h
      pos[c.id] = { x: mid(a) - s.w / 2, y }
      side[c.id] = 'up'
      up[a] = y - SY
    } else {
      const y = downEdge(a)
      pos[c.id] = { x: mid(a) - s.w / 2, y }
      side[c.id] = 'down'
      down[a] = y + s.h + SY
    }
  }

  // another way: one row per fact, below everything else under it, centred under the fact
  const fans = new Map<string, SC[]>()
  for (const c of sorted) if (c.kind === 'DE') (anchor[c.id] = anchorOf(c)), (fans.get(anchor[c.id]) ?? fans.set(anchor[c.id], []).get(anchor[c.id])!).push(c)
  for (const [a, row] of fans) {
    const widths = row.map((c) => sizeOf(c).w)
    const total = widths.reduce((t, w) => t + w, 0) + SX * (row.length - 1)
    const y = downEdge(a)
    let at = mid(a) - total / 2
    row.forEach((c, i) => {
      pos[c.id] = { x: at, y }
      side[c.id] = 'down'
      at += widths[i] + SX
    })
    down[a] = y + Math.max(...row.map((c) => sizeOf(c).h)) + SY
  }

  // next steps: a column right of the spine
  let ny = 0
  for (const c of sorted) {
    if (c.kind !== 'NEXT') continue
    pos[c.id] = { x: spineEnd + SX * 2, y: ny }
    side[c.id] = 'next'
    ny += sizeOf(c).h + SY / 2
  }

  // neighbours' stacks can collide: push a card further out (away from the spine) until it is clear of the ones already settled
  const settled: Box[] = sorted.filter((c) => side[c.id] === 'spine' || side[c.id] === 'next').map((c) => ({ ...pos[c.id], ...sizeOf(c) }))
  const hit = (p: Box, q: Box) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h
  for (const c of sorted) {
    if (side[c.id] !== 'up' && side[c.id] !== 'down') continue
    const b: Box = { ...pos[c.id], ...sizeOf(c) }
    for (let guard = 0; guard < 100; guard++) {
      const o = settled.find((q) => hit(b, q))
      if (!o) break
      b.y = side[c.id] === 'up' ? o.y - SY - b.h : o.y + o.h + SY
    }
    pos[c.id] = { x: b.x, y: b.y }
    settled.push(b)
  }
  return { pos, side, anchor, loop }
}

// A soft curve between two cards (Figma: thin lines that branch): it leaves the side of `a` that faces `b` and arrives at the facing side of `b`.
export function curve(a: Box, b: Box): string {
  const [acx, acy, bcx, bcy] = [a.x + a.w / 2, a.y + a.h / 2, b.x + b.w / 2, b.y + b.h / 2]
  if (b.y >= a.y + a.h) return vertical(acx, a.y + a.h, bcx, b.y) // b below a
  if (b.y + b.h <= a.y) return vertical(acx, a.y, bcx, b.y + b.h) // b above a
  const [x1, x2] = bcx >= acx ? [a.x + a.w, b.x] : [a.x, b.x + b.w] // side by side
  const mx = (x1 + x2) / 2
  return `M ${x1} ${acy} C ${mx} ${acy}, ${mx} ${bcy}, ${x2} ${bcy}`
}
const vertical = (x1: number, y1: number, x2: number, y2: number) => {
  const my = (y1 + y2) / 2
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`
}
