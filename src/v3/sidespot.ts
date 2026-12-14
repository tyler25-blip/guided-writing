// Where a side comment's draft card goes (plain code, no AI; Nicole 2026-12-07: "neither the line nor the card may overlap anything").
// The nearest spot to the thought it answers (spots on a grid around it, nearest first) where
//   - the card keeps PAD px clear of every other card, and
//   - with the card and its line added, the lines (spine.ts `routes`, worked out again) cross no card and no other line, and no two
//     lines run alongside each other closer than NEAR px (they would read as one line), any more than before: the new line runs clear,
//     and no existing line has to run through the new card.
// No such spot: the first spot that is at least clear of the cards.
import { routes, type Box, type RCard } from './spine.ts'

type Pt = { x: number; y: number }
type E = { id: string; from: string; to: string }
type Opt = Parameters<typeof routes>[2]
export const PAD = 24
export const NEAR = 14 // two straight runs closer than this, side by side for more than RUN px, read as one line
const RUN = 24

// two segments cross (touching ends do not count)
function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const [d1, d2, d3, d4] = [o(c, d, a), o(c, d, b), o(a, b, c), o(a, b, d)]
  return ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) && ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))
}
// a segment runs through a box, or within CLEAR px of it (a line grazing a card reads as touching it); only for cards that are not the line's own ends
export const CLEAR = 12
function through(a: Pt, b: Pt, box: Box): boolean {
  const [x0, y0, x1, y1] = [box.x - CLEAR, box.y - CLEAR, box.x + box.w + CLEAR, box.y + box.h + CLEAR]
  if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) return false
  const inside = (p: Pt) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1
  if (inside(a) || inside(b)) return true
  const corners = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }]
  return corners.some((p, i) => crosses(a, b, p, corners[(i + 1) % 4]))
}

// two straight runs (both level or both upright) lie closer than NEAR side by side for more than RUN px
export function alongside(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const level = (p: Pt, q: Pt) => Math.abs(p.y - q.y) < 0.5
  const upright = (p: Pt, q: Pt) => Math.abs(p.x - q.x) < 0.5
  const run = (p0: number, p1: number, q0: number, q1: number) => Math.min(Math.max(p0, p1), Math.max(q0, q1)) - Math.max(Math.min(p0, p1), Math.min(q0, q1))
  if (level(a, b) && level(c, d)) return Math.abs(a.y - c.y) < NEAR && run(a.x, b.x, c.x, d.x) > RUN
  if (upright(a, b) && upright(c, d)) return Math.abs(a.x - c.x) < NEAR && run(a.y, b.y, c.y, d.y) > RUN
  return false
}

// a line's straight runs: its points are sampled every few px, so the level (or upright) steps in a row are joined into one run first
export function runs(pts: Pt[]): (readonly [Pt, Pt])[] {
  const out: [Pt, Pt][] = []
  const way = (a: Pt, b: Pt) => (Math.abs(a.y - b.y) < 0.5 ? 'level' : Math.abs(a.x - b.x) < 0.5 ? 'upright' : null)
  for (let i = 1; i < pts.length; i++) {
    const w = way(pts[i - 1], pts[i])
    if (!w) continue
    const last = out[out.length - 1]
    if (last && last[1] === pts[i - 1] && way(last[0], last[1]) === w) last[1] = pts[i]
    else out.push([pts[i - 1], pts[i]])
  }
  return out
}

// how tangled the map's lines are: lines through cards (not their own ends) + pairs of lines that cross (lines that share a card are not
// compared for crossing: they meet at it) + pairs of lines that run alongside each other (compared always: lines leaving one card can do that too)
export function tangles(cards: RCard[], edges: E[], opt: Opt = {}): number {
  const R = routes(cards, edges, opt)
  const ends = new Map(edges.map((e) => [e.id, [e.from, e.to]]))
  const ls = [...Object.entries(R.lines).map(([id, r]) => ({ pts: r.pts, ends: ends.get(id) ?? [] })), ...R.spine.filter((r) => !r.edge).map((r) => ({ pts: r.pts, ends: [r.from, r.to] }))] // a spine arrow that is also a line is in R.lines already
  const segs = (pts: Pt[]) => pts.slice(1).map((p, i) => [pts[i], p] as const)
  let bad = 0
  for (const l of ls)
    for (const c of cards) if (!l.ends.includes(c.id) && segs(l.pts).some(([a, b]) => through(a, b, c))) bad++
  for (let i = 0; i < ls.length; i++)
    for (let j = i + 1; j < ls.length; j++) {
      const [si, sj] = [segs(ls[i].pts), segs(ls[j].pts)]
      const [ri, rj] = [runs(ls[i].pts), runs(ls[j].pts)]
      if (ri.some(([a, b]) => rj.some(([c, d]) => alongside(a, b, c, d)))) bad++
      if (ls[i].ends.some((id) => ls[j].ends.includes(id))) continue
      if (si.some(([a, b]) => sj.some(([c, d]) => crosses(a, b, c, d)))) bad++
    }
  return bad
}

export const DRAFT = 'draft~spot'

const STEP = 24 // the spots tried lie on a grid this fine around the thought…
const REACH = 1440 // …this far out from its middle, each way
const TRIES = 600 // at most this many spots get their lines worked out (the nearest first)

// also: a second card the draft is joined from (a conclusion card hangs from both sides of the exchange, Nicole 2026-12-08): the spots are
// tried around the middle between the two, and both lines must run clear
// near: try the spots around this point instead (where the small window with a voice was open, Nicole 2026-12-14)
export function sideSpot(on: RCard, size: { w: number; h: number }, cards: RCard[], edges: E[], opt: Opt = {}, kind: 'DE' | 'NEXT' = 'DE', also?: RCard, near?: Pt): Pt {
  const { w, h } = size
  const clear = (x: number, y: number) => cards.every((b) => x + w + PAD <= b.x || x >= b.x + b.w + PAD || y + h + PAD <= b.y || y >= b.y + b.h + PAD)
  const mid = (c: RCard) => [c.x + c.w / 2, c.y + c.h / 2]
  const [mx, my] = near ? [near.x, near.y] : also ? [(mid(on)[0] + mid(also)[0]) / 2, (mid(on)[1] + mid(also)[1]) / 2] : mid(on)
  const spots: { x: number; y: number; d: number }[] = []
  for (let dx = -REACH; dx <= REACH; dx += STEP)
    for (let dy = -REACH; dy <= REACH; dy += STEP) {
      const [x, y] = [mx + dx - w / 2, my + dy - h / 2]
      if (clear(x, y)) spots.push({ x, y, d: Math.hypot(dx, dy) })
    }
  spots.sort((p, q) => p.d - q.d)
  const base = tangles(cards, edges, opt)
  for (const p of spots.slice(0, TRIES)) {
    const lines = [{ id: `${DRAFT}-line`, from: on.id, to: DRAFT }, ...(also ? [{ id: `${DRAFT}-line2`, from: also.id, to: DRAFT }] : [])]
    const t = tangles([...cards, { id: DRAFT, text: '', kind, x: p.x, y: p.y, w, h }], [...edges, ...lines], opt)
    if (t <= base) return { x: p.x, y: p.y }
  }
  return spots[0] ? { x: spots[0].x, y: spots[0].y } : { x: on.x, y: Math.max(...cards.map((b) => b.y + b.h)) + 60 }
}
