// Where the cards lie on the v3 map, and how the lines between them run (plain code, no AI).
//   the spine: what happened, one row through the middle, left to right in story time (`at`), joined by straight arrows; it never moves
//   the circle: the loop's cards sit on one circle that rests on the loop's fact and bulges above the spine; its lines are arcs of that circle
//   columns: every other card sits in the column of the fact it hangs from. Thoughts and feelings above it, stacked in chain order
//   (fact → thought → feeling reads bottom to top); another way below it, side by side; a next step below that
//   lines: the first of a few simple shapes that crosses no card; ends that share a card edge are spread along it
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import type { Size } from './size.ts'

type SC = { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string }
type SE = { id: string; from: string; to: string }
export type Box = { x: number; y: number; w: number; h: number }
export type Side = 'spine' | 'up' | 'down' | 'next' | 'ring'
export type Ring = { cx: number; cy: number; r: number; ids: string[] }
export type Spine = { pos: Record<string, { x: number; y: number }>; side: Record<string, Side>; anchor: Record<string, string>; loop: Set<string>; ring?: Ring }

export const SX = 72 // between columns
export const SY = 56 // between the spine and the cards above / below it, and between stacked cards
const GAP = 64 // the least room between two cards on the circle, so the arcs between them show

const LATE = 1e9 // a card with no message number sorts last

// The facts in story time: by `at` (1 = earliest) when the AI or the script gave it, else in the order they were said.
// A fact without `at` goes after the latest-in-time fact said before it (so a card added by hand later lands at the end, and never reshuffles the row);
// a fact added beside another during the walk goes right after that one.
export function storyOrder<T extends SC>(facts: T[]): T[] {
  const said = facts.map((c, i) => ({ c, i })).sort((a, b) => (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i)
  let last = 0
  const key = new Map<T, number>()
  const byId = new Map(facts.map((c) => [c.id, c]))
  for (const { c } of said) {
    const by = c.beside ? byId.get(c.beside) : undefined
    if (by && key.has(by)) key.set(c, key.get(by)! + 0.25) // added beside a fact during the walk: right after it
    else if (c.at && c.at > 0) {
      key.set(c, c.at)
      last = Math.max(last, c.at)
    } else key.set(c, last + 0.5)
  }
  return said.sort((a, b) => key.get(a.c)! - key.get(b.c)! || (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i).map((x) => x.c)
}

// the loop's cards in the order the loop runs (the first loop found), starting anywhere
export function ringOrder(edges: SE[]): string[] {
  const cyc = loops(edges)[0]
  if (!cyc) return []
  const ring = edges.filter((e) => cyc.includes(e.id))
  const order = [ring[0].from]
  for (let at = ring[0].from; ; ) {
    const e = ring.find((x) => x.from === at && !order.includes(x.to)) // one simple cycle through the loop
    if (!e) break
    order.push(e.to)
    at = e.to
  }
  return ring.some((e) => e.from === order.at(-1) && e.to === order[0]) ? order : []
}

const apart = (p: Box, q: Box, gap = 0) => p.x + p.w + gap <= q.x || q.x + q.w + gap <= p.x || p.y + p.h + gap <= q.y || q.y + q.h + gap <= p.y

export function spine(cards: SC[], edges: SE[], sizeOf: (c: SC) => Size): Spine {
  const sorted = cards.map((c, i) => ({ c, i })).sort((a, b) => (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i).map((x) => x.c)
  const pos: Spine['pos'] = {}
  const side: Spine['side'] = {}
  const anchor: Spine['anchor'] = {}
  const loop = new Set(loops(edges).flat())
  const facts = storyOrder(sorted.filter((c) => c.kind === 'A'))
  const byId = new Map(cards.map((c) => [c.id, c]))
  const sz = (id: string) => sizeOf(byId.get(id)!)

  if (!facts.length) {
    // nothing that happened yet: everyone in one row
    let x = 0
    for (const c of sorted) (pos[c.id] = { x, y: 0 }), (side[c.id] = 'spine'), (x += sizeOf(c).w + SX)
    return { pos, side, anchor, loop }
  }

  const rowH = Math.max(...facts.map((f) => sizeOf(f).h))
  const isFact = new Set(facts.map((f) => f.id))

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
    const before = facts.filter((f) => (f.from ?? LATE) <= (c.from ?? LATE))
    return (before.reduce<SC | undefined>((m, f) => (!m || (f.from ?? LATE) >= (m.from ?? LATE) ? f : m), undefined) ?? facts[0]).id
  }

  // the circle: the loop's cards evenly round one circle, clockwise in the order the loop runs. With one fact on the loop, that fact
  // stays on the spine at the bottom of the circle and the circle bulges above it; with none, the circle floats over the fact it hangs from.
  // (Two or more facts on the loop: no circle, the lines are routed like any others.)
  let order = ringOrder(edges).filter((id) => byId.has(id))
  const ringFacts = order.filter((id) => isFact.has(id))
  if (order.length < 3 || ringFacts.length > 1) order = []
  let ring: (Ring & { hub: string; off: Record<string, { x: number; y: number }> }) | undefined
  if (order.length) {
    const hub = ringFacts[0] ?? anchorOf(byId.get(order[0])!)
    if (ringFacts.length) while (order[0] !== hub) order.push(order.shift()!)
    const start = ringFacts.length ? 270 : 225
    const ang = order.map((_, k) => ((start - (k * 360) / order.length) * Math.PI) / 180)
    const hubH = sz(hub).h
    for (let r = Math.max(170, 0.7 * Math.max(...order.map((id) => sz(id).w))); r < 2000; r += 6) {
      // offsets of each card's top-left from the circle's centre (screen y runs down)
      const off: Record<string, { x: number; y: number }> = {}
      order.forEach((id, k) => (off[id] = { x: r * Math.cos(ang[k]) - sz(id).w / 2, y: -r * Math.sin(ang[k]) - sz(id).h / 2 }))
      const boxes = order.map((id) => ({ ...off[id], ...sz(id) }))
      if (!boxes.every((b, i) => boxes.every((q, j) => i >= j || apart(b, q, GAP)))) continue
      // the circle's centre: r above the hub fact's middle; with no fact on it, high enough that every card clears the spine
      const cy = ringFacts.length ? (rowH - hubH) / 2 + hubH / 2 - r : -SY - Math.max(...boxes.map((b) => b.y + b.h))
      if (!order.every((id) => isFact.has(id) || cy + off[id].y + sz(id).h <= -SY)) continue
      ring = { cx: 0, cy, r, ids: order, hub, off }
      break
    }
  }
  const onRing = new Set(ring?.ids ?? [])

  // the columns: who sits in which fact's column
  const col = new Map(facts.map((f) => [f.id, { up: [] as SC[], de: [] as SC[], nx: [] as SC[] }]))
  for (const c of sorted) {
    if (isFact.has(c.id) || onRing.has(c.id)) continue
    const a = (anchor[c.id] = anchorOf(c))
    col.get(a)![c.kind === 'DE' ? 'de' : c.kind === 'NEXT' ? 'nx' : 'up'].push(c)
  }
  for (const id of onRing) if (!isFact.has(id)) anchor[id] = ring!.hub
  // chain order above a fact: how many lines out from it (fact → thought → feeling), then the order they were made
  const depth = (a: string) => {
    const d = new Map([[a, 0]])
    for (let todo = [a]; todo.length; ) {
      const next: string[] = []
      for (const id of todo)
        for (const e of edges)
          if (e.from === id && !d.has(e.to) && !isFact.has(e.to)) {
            d.set(e.to, d.get(id)! + 1)
            next.push(e.to)
          }
      todo = next
    }
    return d
  }
  for (const [a, k] of col) {
    const d = depth(a)
    k.up = k.up.map((c, i) => ({ c, i })).sort((p, q) => (d.get(p.c.id) ?? 99) - (d.get(q.c.id) ?? 99) || p.i - q.i).map((x) => x.c)
  }

  // how far each column reaches left and right of its fact's middle
  const fan = (row: SC[]) => row.reduce((t, c) => t + sizeOf(c).w, 0) + SX * Math.max(0, row.length - 1)
  const reach = (f: SC) => {
    const k = col.get(f.id)!
    const half = Math.max(sizeOf(f).w, ...k.up.map((c) => sizeOf(c).w), ...k.nx.map((c) => sizeOf(c).w), fan(k.de)) / 2
    let [l, r] = [half, half]
    if (ring && ring.hub === f.id)
      for (const id of ring.ids) {
        l = Math.max(l, -ring.off[id].x)
        r = Math.max(r, ring.off[id].x + sz(id).w)
      }
    return { l, r }
  }

  // the spine, left to right
  const mid: Record<string, number> = {}
  let x = 0
  for (const f of facts) {
    const { l, r } = reach(f)
    mid[f.id] = x + l
    const s = sizeOf(f)
    pos[f.id] = { x: mid[f.id] - s.w / 2, y: (rowH - s.h) / 2 }
    side[f.id] = 'spine'
    x = mid[f.id] + r + SX
  }
  if (ring) {
    ring.cx = mid[ring.hub]
    for (const id of ring.ids) {
      if (isFact.has(id)) continue
      pos[id] = { x: ring.cx + ring.off[id].x, y: ring.cy + ring.off[id].y }
      side[id] = 'ring'
    }
  }

  for (const f of facts) {
    const k = col.get(f.id)!
    // above: stacked upwards from the fact (over the circle, if the circle rests on this fact)
    let top = ring && ring.hub === f.id ? Math.min(0, ...ring.ids.map((id) => pos[id].y)) : 0
    for (const c of k.up) {
      const s = sizeOf(c)
      top -= SY + s.h
      pos[c.id] = { x: mid[f.id] - s.w / 2, y: top }
      side[c.id] = 'up'
    }
    // below: another way side by side, then the next steps
    let y = rowH + SY
    if (k.de.length) {
      let at = mid[f.id] - fan(k.de) / 2
      for (const c of k.de) {
        pos[c.id] = { x: at, y }
        side[c.id] = 'down'
        at += sizeOf(c).w + SX
      }
      y += Math.max(...k.de.map((c) => sizeOf(c).h)) + SY
    }
    for (const c of k.nx) {
      const s = sizeOf(c)
      pos[c.id] = { x: mid[f.id] - s.w / 2, y }
      side[c.id] = 'next'
      y += s.h + SY / 2
    }
  }
  return { pos, side, anchor, loop, ring: ring && { cx: ring.cx, cy: ring.cy, r: ring.r, ids: ring.ids } }
}

// ---- the lines ----------------------------------------------------------------------------------------------------------
type Pt = { x: number; y: number }
type Edge4 = 'top' | 'bottom' | 'left' | 'right'
export type RCard = SC & Box
// d = the SVG path; mid = a point halfway along it (for popovers); pts = points along it (for the checks)
export type Route = { d: string; mid: Pt; pts: Pt[]; arc?: Ring }
export type Routes = { lines: Record<string, Route>; spine: (Route & { id: string; from: string; to: string; edge?: string })[] }

const dirOf: Record<Edge4, Pt> = { top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }
const onEdge = (b: Box, e: Edge4, t = 0.5): Pt =>
  e === 'top' ? { x: b.x + b.w * t, y: b.y } : e === 'bottom' ? { x: b.x + b.w * t, y: b.y + b.h } : e === 'left' ? { x: b.x, y: b.y + b.h * t } : { x: b.x + b.w, y: b.y + b.h * t }
const bez = (p0: Pt, c0: Pt, c1: Pt, p1: Pt, t: number): Pt => {
  const u = 1 - t
  return { x: u * u * u * p0.x + 3 * u * u * t * c0.x + 3 * u * t * t * c1.x + t * t * t * p1.x, y: u * u * u * p0.y + 3 * u * u * t * c0.y + 3 * u * t * t * c1.y + t * t * t * p1.y }
}
const N = 40
// inside a card whose corners are rounded by r
const insideRound = (p: Pt, b: Box, r: number) => {
  const qx = Math.abs(p.x - b.x - b.w / 2) - b.w / 2 + r
  const qy = Math.abs(p.y - b.y - b.h / 2) - b.h / 2 + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r < 0
}
const inside = (p: Pt, b: Box, m = 1) => p.x > b.x + m && p.x < b.x + b.w - m && p.y > b.y + m && p.y < b.y + b.h - m

// a shape: from one card edge to another; how the curve bends between them
type Shape = { a: string; ea: Edge4; b: string; eb: Edge4; kind: 'facing' | 'corner' | 'arc'; level?: number; tb?: number } // level: where the run across sits (arc always; facing when untangling); tb: where on b's edge it lands (untangling)
// A line drawn like a subway map: straight runs joined by round corners. It turns early, just after it leaves its card, runs level,
// then turns once more and drops straight into the other card, so it never swings round at the last moment.
//   facing: leave a's edge, turn into a channel TURN out from a, cross, turn, straight in to b
//   corner: run along a's edge direction, one round corner, straight in to b
//   arc (over / under everything): out to the channel at `level`, across, straight back in to b
const TURN = 28 // the corners' radius, at most
const K = 0.5523 // a cubic's handle for a quarter circle
type Seg = { d: string; pts: Pt[] }
function runs(p0: Pt, corners: { at: Pt; r: number }[], p1: Pt): Route {
  // p0 → (each corner, rounded by r) → p1, all straight runs
  const way = [p0, ...corners.map((c) => c.at), p1]
  const segs: Seg[] = []
  let from = p0
  let d = `M ${p0.x} ${p0.y}`
  const line = (to: Pt) => {
    if (Math.hypot(to.x - from.x, to.y - from.y) > 0.01) segs.push({ d: `L ${to.x} ${to.y}`, pts: Array.from({ length: 9 }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / 9, y: from.y + ((to.y - from.y) * (i + 1)) / 9 })) })
    from = to
  }
  corners.forEach((c, i) => {
    const [prev, next] = [way[i], way[i + 2]]
    const u = unit(c.at, prev) // from the corner back along the way in
    const v = unit(c.at, next) // from the corner on along the way out
    const r = Math.min(c.r, Math.hypot(c.at.x - prev.x, c.at.y - prev.y) / (i === 0 ? 1 : 2), i === corners.length - 1 ? Math.hypot(next.x - c.at.x, next.y - c.at.y) - STUB : Math.hypot(next.x - c.at.x, next.y - c.at.y) / 2) // the last run keeps STUB straight
    if (!u || !v || r < 0.5) return line(c.at)
    const [i0, i1] = [offset(c.at, u, r), offset(c.at, v, r)]
    line(i0)
    const [h0, h1] = [offset(i0, u, -r * K), offset(i1, v, -r * K)]
    segs.push({ d: `C ${h0.x} ${h0.y}, ${h1.x} ${h1.y}, ${i1.x} ${i1.y}`, pts: Array.from({ length: 8 }, (_, j) => bez(i0, h0, h1, i1, (j + 1) / 8)) })
    from = i1
  })
  line(p1)
  for (const g of segs) d += ` ${g.d}`
  const pts = [p0, ...segs.flatMap((g) => g.pts)]
  return { d, mid: pts[Math.floor(pts.length / 2)], pts }
}
const unit = (a: Pt, b: Pt): Pt | null => {
  const l = Math.hypot(b.x - a.x, b.y - a.y)
  return l < 0.01 ? null : { x: (b.x - a.x) / l, y: (b.y - a.y) / l }
}
function shapePath(sh: Shape, p0: Pt, p1: Pt): Route {
  const along = (e: Edge4) => e === 'top' || e === 'bottom' // leaves up / down
  if (sh.kind === 'corner') {
    const at = along(sh.ea) ? { x: p0.x, y: p1.y } : { x: p1.x, y: p0.y }
    return runs(p0, [{ at, r: TURN }], p1)
  }
  const v = along(sh.ea)
  const [a0, a1] = v ? [p0.y, p1.y] : [p0.x, p1.x] // along the way out
  const [c0, c1] = v ? [p0.x, p1.x] : [p0.y, p1.y] // across
  if (Math.abs(c1 - c0) < 1) return runs(p0, [], p1) // straight across the gap
  // the channel: early, TURN out from a (never past halfway, so the drop into b stays the longer run); for arc, at its level
  const out = v ? dirOf[sh.ea].y : dirOf[sh.ea].x
  const ch = sh.level ?? a0 + out * Math.min(TURN, Math.max(0, (Math.abs(a1 - a0) - STUB) / 2))
  const pt = (al: number, ac: number): Pt => (v ? { x: ac, y: al } : { x: al, y: ac })
  return runs(p0, [{ at: pt(ch, c0), r: TURN }, { at: pt(ch, c1), r: TURN }], p1)
}
const cubic = (p0: Pt, c: [Pt, Pt], p1: Pt): Route => ({
  d: `M ${p0.x} ${p0.y} C ${c[0].x} ${c[0].y}, ${c[1].x} ${c[1].y}, ${p1.x} ${p1.y}`,
  mid: bez(p0, c[0], c[1], p1, 0.5),
  pts: Array.from({ length: N + 1 }, (_, i) => bez(p0, c[0], c[1], p1, i / N)),
})

// Every arrow lands square: the line's last STUB runs straight in, at right angles to the card edge it ends on, so the arrowhead
// (drawn along the line's very last direction) points the way the eye reads the line arriving. Longer than the head (about 9).
export const STUB = 14
// the card's corner rounding (the fact cards' 16; the others' 12): an end stays this far from a corner, where the edge curves away
export const CORNER = 16
// a card's corner rounding, as map.css draws it: what happened 16, the others 12
const radiusOf = (c: SC) => (c.kind === 'A' ? 16 : 12)
const square = (route: Route, p1: Pt): Route => ({ ...route, d: `${route.d} L ${p1.x} ${p1.y}`, pts: [...route.pts, p1] })
const offset = (p: Pt, n: Pt, k: number): Pt => ({ x: p.x + n.x * k, y: p.y + n.y * k })
// a point on an edge, kept clear of the rounded corners
const clampOnEdge = (b: Box, e: Edge4, p: Pt): Pt =>
  e === 'top' || e === 'bottom'
    ? { x: Math.min(Math.max(p.x, b.x + CORNER), b.x + b.w - CORNER), y: p.y }
    : { x: p.x, y: Math.min(Math.max(p.y, b.y + CORNER), b.y + b.h - CORNER) }

// The circle through the loop's card centres (least squares), if they really lie on one: every centre within 15% of the radius.
export function fitCircle(ps: Pt[]): { cx: number; cy: number; r: number } | null {
  if (ps.length < 3) return null
  // Kåsa fit: x² + y² + Dx + Ey + F = 0
  const n = ps.length
  let [sx, sy, sxx, syy, sxy, sxz, syz, sz] = [0, 0, 0, 0, 0, 0, 0, 0]
  for (const { x, y } of ps) {
    const z = x * x + y * y
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z
  }
  // solve [[sxx sxy sx][sxy syy sy][sx sy n]] [D E F] = -[sxz syz sz]
  const A = [[sxx, sxy, sx, -sxz], [sxy, syy, sy, -syz], [sx, sy, n, -sz]]
  for (let i = 0; i < 3; i++) {
    const piv = A[i][i]
    if (Math.abs(piv) < 1e-9) return null
    for (let j = 0; j < 3; j++) if (j !== i) { const f = A[j][i] / piv; for (let k = i; k < 4; k++) A[j][k] -= f * A[i][k] }
  }
  const [D, E, F] = [A[0][3] / A[0][0], A[1][3] / A[1][1], A[2][3] / A[2][2]]
  const [cx, cy] = [-D / 2, -E / 2]
  const r = Math.sqrt(Math.max(0, cx * cx + cy * cy - F))
  return ps.every((p) => Math.abs(Math.hypot(p.x - cx, p.y - cy) - r) <= 0.15 * r) ? { cx, cy, r } : null
}

// an arc of the circle from card a to card b, the way that passes no other loop card; it starts and ends exactly on the cards' edges
function arcRoute(c: { cx: number; cy: number; r: number }, a: Box, b: Box, others: Box[], ra = 0, rb = 0): Route {
  const at = (t: number): Pt => ({ x: c.cx + c.r * Math.cos(t), y: c.cy + c.r * Math.sin(t) })
  const ang = (q: Box) => Math.atan2(q.y + q.h / 2 - c.cy, q.x + q.w / 2 - c.cx)
  const a0 = ang(a)
  const between = (dir: number) => {
    let a1 = ang(b)
    while (dir * (a1 - a0) <= 1e-6) a1 += dir * 2 * Math.PI
    return { a1, hits: others.filter((o) => { let t = ang(o); while (dir * (t - a0) <= 0) t += dir * 2 * Math.PI; return dir * (t - a1) < 0 }).length }
  }
  const [cw, ccw] = [between(1), between(-1)]
  const dir = cw.hits < ccw.hits || (cw.hits === ccw.hits && Math.abs(cw.a1 - a0) <= Math.abs(ccw.a1 - a0)) ? 1 : -1
  const a1 = dir === 1 ? cw.a1 : ccw.a1
  // walk off each card along the circle, then settle exactly on its outline (rounded corners included, so a tip near a corner touches the card)
  const leave = (q: Box, from: number, step: number, rad: number) => {
    let t = from
    while (insideRound(at(t), q, rad) && Math.abs(t - from) < Math.PI) t += step
    let [lo, hi] = [t - step, t]
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2
      if (insideRound(at(m), q, rad)) lo = m
      else hi = m
    }
    return hi
  }
  const v0 = leave(a, a0, dir * 0.01, ra)
  const v1 = leave(b, a1, -dir * 0.01, rb)
  const [p0, p1] = [at(v0), at(v1)]
  const span = Math.abs(v1 - v0)
  return {
    d: `M ${p0.x} ${p0.y} A ${c.r} ${c.r} 0 ${span > Math.PI ? 1 : 0} ${dir === 1 ? 1 : 0} ${p1.x} ${p1.y}`,
    mid: at((v0 + v1) / 2),
    pts: Array.from({ length: N + 1 }, (_, i) => at(v0 + ((v1 - v0) * i) / N)),
    arc: { ...c, ids: [] },
  }
}

// Every line's path. Facts in a row get straight arrows between neighbours (a line that says the same is drawn once, as that arrow).
// The loop's lines are arcs of its circle. Every other line takes the first shape that crosses no card:
//   facing edges (up / down) · from the fact it would cross (a branch, like the Figma) · facing edges (sideways) · an elbow · an arc over / under everything.
// A fact's left and right edges belong to the spine arrows. Several ends on one card edge are spread along it.
// untangle: keep lines off each other. Lines are laid shortest first; each one, among the shapes that cross no card, takes the one that runs
// least along or across the lines already drawn (a few levels and lanes are tried for the run across), with a little weight on length.
const LANE = 12 // between two lines that run side by side
const NEAR = 7 // closer than this to a drawn line counts as touching it
const resample = (pts: Pt[], step = 6): Pt[] => {
  const out: Pt[] = pts.length ? [pts[0]] : []
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1], pts[i]]
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / step))
    for (let j = 1; j <= n; j++) out.push({ x: p.x + ((q.x - p.x) * j) / n, y: p.y + ((q.y - p.y) * j) / n })
  }
  return out
}
class Drawn {
  private cells = new Map<string, Pt[]>()
  private key = (x: number, y: number) => `${Math.floor(x / NEAR)} ${Math.floor(y / NEAR)}`
  add(pts: Pt[]) {
    for (const p of resample(pts)) {
      const k = this.key(p.x, p.y)
      ;(this.cells.get(k) ?? this.cells.set(k, []).get(k)!).push(p)
    }
  }
  // how many of the line's points touch a drawn line, leaving out the stretch next to its own ends (lines meet at a card anyway)
  touches(pts: Pt[], ends: Pt[], limit = Infinity): number {
    let n = 0
    for (const p of resample(pts)) {
      if (n >= limit) return n
      if (ends.some((e) => Math.hypot(p.x - e.x, p.y - e.y) < 26)) continue
      const [cx, cy] = [Math.floor(p.x / NEAR), Math.floor(p.y / NEAR)]
      search: for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++)
          for (const q of this.cells.get(`${cx + i} ${cy + j}`) ?? [])
            if (Math.hypot(p.x - q.x, p.y - q.y) < NEAR) { n++; break search }
    }
    return n
  }
}
const lengthOf = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0)

export function routes(cards: RCard[], edges: SE[], opt: { ringEdges?: SE[]; anchor?: Record<string, string>; untangle?: boolean } = {}): Routes {
  const ringEdges = opt.ringEdges ?? edges
  const by = new Map(cards.map((c) => [c.id, c]))
  const out: Routes = { lines: {}, spine: [] }
  const facts = storyOrder(cards.filter((c) => c.kind === 'A'))
  const row = (p: Box, q: Box) => Math.abs(p.y + p.h / 2 - (q.y + q.h / 2)) < 4 && p.x + p.w < q.x
  const absorbed = new Set<string>()
  for (let i = 1; i < facts.length; i++) {
    const [a, b] = [facts[i - 1], facts[i]]
    if (!row(a, b)) continue
    const e = edges.find((x) => x.from === a.id && x.to === b.id)
    if (e) absorbed.add(e.id)
    const [p0, p1] = [onEdge(a, 'right'), onEdge(b, 'left')]
    const q = offset(p1, dirOf.left, STUB)
    const r = { id: `spine-${a.id}-${b.id}`, from: a.id, to: b.id, edge: e?.id, ...square(cubic(p0, [{ x: (p0.x + q.x) / 2, y: p0.y }, { x: (p0.x + q.x) / 2, y: q.y }], q), p1) }
    out.spine.push(r)
    if (e) out.lines[e.id] = r // the line that says the same is drawn as this arrow
  }

  // the loop's circle, from where its cards lie now
  const ord = ringOrder(ringEdges).filter((id) => by.has(id))
  const circle = ord.length >= 3 ? fitCircle(ord.map((id) => ({ x: by.get(id)!.x + by.get(id)!.w / 2, y: by.get(id)!.y + by.get(id)!.h / 2 }))) : null
  const next = (id: string) => ord[(ord.indexOf(id) + 1) % ord.length]

  const top = Math.min(...cards.map((c) => c.y))
  const bottom = Math.max(...cards.map((c) => c.y + c.h))
  const clear = (sh: Shape, skip: string[]) => {
    const r = shapePath(sh, onEdge(by.get(sh.a)!, sh.ea), onEdge(by.get(sh.b)!, sh.eb))
    return cards.every((c) => skip.includes(c.id) || r.pts.every((p) => !inside(p, c, 1)))
  }
  const isFact = (id: string) => by.get(id)?.kind === 'A'
  const sideOk = (id: string, e: Edge4) => !(isFact(id) && (e === 'left' || e === 'right'))
  const centre = (id: string) => ({ x: by.get(id)!.x + by.get(id)!.w / 2, y: by.get(id)!.y + by.get(id)!.h / 2 })
  const chosen: { id: string; sh: Shape }[] = []
  const drawn = new Drawn()
  if (opt.untangle) for (const r of out.spine) drawn.add(r.pts)
  const dist = (e: SE) => (by.has(e.from) && by.has(e.to) ? Math.hypot(centre(e.from).x - centre(e.to).x, centre(e.from).y - centre(e.to).y) : 0)
  const isArc = (e: SE) => !!circle && ord.includes(e.from) && next(e.from) === e.to
  const order = opt.untangle ? [...edges.filter(isArc), ...edges.filter((e) => !isArc(e)).sort((p, q) => dist(p) - dist(q))] : edges
  for (const e of order) {
    if (absorbed.has(e.id) || !by.has(e.from) || !by.has(e.to)) continue
    const [a, b] = [by.get(e.from)!, by.get(e.to)!]
    if (circle && ord.includes(e.from) && next(e.from) === e.to) {
      out.lines[e.id] = arcRoute(circle, a, b, ord.filter((id) => id !== e.from && id !== e.to).map((id) => by.get(id)!), radiusOf(a), radiusOf(b))
      if (opt.untangle) drawn.add(out.lines[e.id].pts)
      continue
    }
    const skip = [a.id, b.id]
    const above = b.y + b.h <= a.y
    const below = b.y >= a.y + a.h
    const leftOf = b.x + b.w <= a.x
    const rightOf = b.x >= a.x + a.w
    const cands: { sh: Shape; skip: string[] }[] = []
    const v: Shape | null = above ? { a: a.id, ea: 'top', b: b.id, eb: 'bottom', kind: 'facing' } : below ? { a: a.id, ea: 'bottom', b: b.id, eb: 'top', kind: 'facing' } : null
    if (v) {
      cands.push({ sh: v, skip })
      // a branch: from the fact of b's column (another way under it), when a sits on the other side of the spine
      const f = opt.anchor?.[b.id] ? by.get(opt.anchor[b.id]) : undefined
      if (f && f.kind === 'A' && !skip.includes(f.id) && (below ? f.y >= a.y + a.h && f.y + f.h <= b.y : f.y + f.h <= a.y && f.y >= b.y + b.h)) {
        const br = { sh: (below ? { a: f.id, ea: 'bottom', b: b.id, eb: 'top', kind: 'facing' } : { a: f.id, ea: 'top', b: b.id, eb: 'bottom', kind: 'facing' }) as Shape, skip: [...skip, f.id] }
        if (b.kind === 'DE') cands.unshift(br) // another way always branches from its fact, like the Figma
        else cands.push(br)
      }
    }
    const hx: Edge4 | null = rightOf ? 'right' : leftOf ? 'left' : null
    const hy: Edge4 | null = above ? 'top' : below ? 'bottom' : null
    const opp: Record<Edge4, Edge4> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
    if (hx) cands.push({ sh: { a: a.id, ea: hx, b: b.id, eb: opp[hx], kind: 'facing' }, skip })
    if (hx && hy) {
      cands.push({ sh: { a: a.id, ea: hx, b: b.id, eb: opp[hy], kind: 'corner' }, skip })
      cands.push({ sh: { a: a.id, ea: hy, b: b.id, eb: opp[hx], kind: 'corner' }, skip })
    }
    if (hx && !hy) for (const yy of ['top', 'bottom'] as Edge4[]) cands.push({ sh: { a: a.id, ea: yy, b: b.id, eb: opp[hx], kind: 'corner' }, skip })
    if (hy && !hx) for (const xx of ['left', 'right'] as Edge4[]) cands.push({ sh: { a: a.id, ea: xx, b: b.id, eb: opp[hy], kind: 'corner' }, skip })
    // over / under everything: the line runs level 40 beyond the outermost card
    cands.push({ sh: { a: a.id, ea: 'top', b: b.id, eb: 'top', kind: 'arc', level: top - 40 }, skip })
    cands.push({ sh: { a: a.id, ea: 'bottom', b: b.id, eb: 'bottom', kind: 'arc', level: bottom + 40 }, skip })
    const ok = cands.filter((c) => sideOk(c.sh.a, c.sh.ea) && sideOk(c.sh.b, c.sh.eb))
    let pick = ok.find((c) => clear(c.sh, c.skip)) ?? ok[0] ?? cands[0]
    if (opt.untangle) {
      // more levels for a run across: just past each card in between, and lanes beside every level
      const more: { sh: Shape; skip: string[] }[] = []
      for (const c of ok) {
        if (c.sh.kind === 'corner') {
          // a corner's long run lands on b's side: lanes there are places along that side
          const b = by.get(c.sh.b)!
          const len = c.sh.eb === 'top' || c.sh.eb === 'bottom' ? b.w : b.h
          for (const k of [0, -1, 1, -2, 2]) {
            const tb = 0.5 + (k * LANE) / len
            if (tb * len >= CORNER && (1 - tb) * len >= CORNER) more.push({ sh: { ...c.sh, tb }, skip: c.skip })
          }
          continue
        }
        const pa = onEdge(by.get(c.sh.a)!, c.sh.ea), pb = onEdge(by.get(c.sh.b)!, c.sh.eb)
        const v = c.sh.ea === 'top' || c.sh.ea === 'bottom'
        const sgn = v ? dirOf[c.sh.ea].y : dirOf[c.sh.ea].x
        const [a0, a1] = v ? [pa.y, pb.y] : [pa.x, pb.x]
        const [lo, hi] = v ? [Math.min(pa.x, pb.x), Math.max(pa.x, pb.x)] : [Math.min(pa.y, pb.y), Math.max(pa.y, pb.y)]
        const base = c.sh.level ?? a0 + sgn * Math.min(TURN, Math.max(0, (Math.abs(a1 - a0) - STUB) / 2))
        const levels = [base]
        for (const o of cards) {
          if (c.skip.includes(o.id)) continue
          const [o0, o1] = v ? [o.x, o.x + o.w] : [o.y, o.y + o.h]
          if (o1 < lo || o0 > hi) continue
          const [n0, n1] = v ? [o.y, o.y + o.h] : [o.x, o.x + o.w]
          levels.push(sgn < 0 ? n0 - 20 : n1 + 20) // just past it, on the far side from a
        }
        const seen = new Set<number>()
        for (const l of levels)
          for (const k of [0, -1, 1, -2, 2]) {
            const lv = l + sgn * k * LANE
            if (seen.has(Math.round(lv / 4))) continue
            seen.add(Math.round(lv / 4))
            // a facing line's run across stays between its two cards, with room for the turns
            if (c.sh.kind === 'facing' && (sgn * (lv - a0) < 6 || sgn * (a1 - lv) < STUB + 6)) continue
            // an arc's run across lies beyond both cards (it leaves and comes back on the same side)
            if (c.sh.kind === 'arc' && (sgn * (lv - a0) < 6 || sgn * (lv - a1) < STUB + 6)) continue
            more.push({ sh: { ...c.sh, level: lv }, skip: c.skip })
          }
      }
      // shortest first, so a long detour is only measured when it could still win
      const tried = more.map((c) => {
        const p0 = onEdge(by.get(c.sh.a)!, c.sh.ea), p1 = onEdge(by.get(c.sh.b)!, c.sh.eb, c.sh.tb)
        const r = shapePath(c.sh, p0, p1)
        return { c, r, ends: [p0, p1], len: lengthOf(r.pts) * 0.002 }
      }).sort((p, q) => p.len - q.len)
      let best = Infinity
      for (const x of tried) {
        if (x.len >= best - 1e-6) break
        if (!cards.every((o) => x.c.skip.includes(o.id) || x.r.pts.every((p) => !inside(p, o, 1)))) continue
        const cost = x.len + drawn.touches(x.r.pts, x.ends, Math.ceil(best - x.len))
        if (cost < best - 1e-6) [best, pick] = [cost, x.c]
      }
      const p0 = onEdge(by.get(pick.sh.a)!, pick.sh.ea), p1 = onEdge(by.get(pick.sh.b)!, pick.sh.eb, pick.sh.tb)
      drawn.add(shapePath(pick.sh, p0, p1).pts)
    }
    chosen.push({ id: e.id, sh: pick.sh })
  }

  // spread the ends that share one card edge, in the order of where their other ends are
  const ends = new Map<string, { id: string; end: 0 | 1; other: Pt }[]>()
  const t = new Map<string, number>()
  for (const { id, sh } of chosen) {
    ;(ends.get(`${sh.a} ${sh.ea}`) ?? ends.set(`${sh.a} ${sh.ea}`, []).get(`${sh.a} ${sh.ea}`)!).push({ id, end: 0, other: centre(sh.b) })
    if (sh.tb === undefined) (ends.get(`${sh.b} ${sh.eb}`) ?? ends.set(`${sh.b} ${sh.eb}`, []).get(`${sh.b} ${sh.eb}`)!).push({ id, end: 1, other: centre(sh.a) })
    else t.set(`${id} 1`, sh.tb)
  }
  for (const [k, list] of ends) {
    const [cid, e] = k.split(' ') as [string, Edge4]
    const c = by.get(cid)!
    const horiz = e === 'top' || e === 'bottom'
    list.sort((p, q) => (horiz ? p.other.x - q.other.x : p.other.y - q.other.y))
    const len = horiz ? c.w : c.h
    const step = list.length > 1 ? Math.min(28, (len * 0.6) / (list.length - 1)) : 0
    list.forEach((x, i) => t.set(`${x.id} ${x.end}`, 0.5 + ((i - (list.length - 1) / 2) * step) / len))
  }
  for (const { id, sh } of chosen) {
    const p0 = onEdge(by.get(sh.a)!, sh.ea, t.get(`${id} 0`))
    const p1 = clampOnEdge(by.get(sh.b)!, sh.eb, onEdge(by.get(sh.b)!, sh.eb, t.get(`${id} 1`)))
    out.lines[id] = shapePath(sh, p0, p1) // its last run is straight into b, square to the edge
  }
  return out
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
