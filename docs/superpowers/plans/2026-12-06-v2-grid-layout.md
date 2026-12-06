# look=v2 Grid Layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/v3?demo&look=v2` lays every card on 252px cells (spine of facts in row 0, related cards touching), with a rounded triangle in the seam between related cards instead of lines; only the loop keeps its arc lines.

**Architecture:** A new pure module `src/v3/grid.ts` (`grid()` → same `Spine` shape as `spine.ts`, plus `heads()`, `nextTo()`, `snap()`, `ringRoom()`). `build.ts arrange()` picks `grid()` only when the look is `v2`. `MapApp.tsx` (v2 branches only) draws heads instead of lines, keeps loop arcs, and snaps cards added/dragged later onto free cells. base and look=v3 code paths are untouched.

**Tech Stack:** React 19 + TypeScript + Vite; checks are plain `node <file>.check.ts` (Node 24 type stripping, `node:assert/strict`).

## Global Constraints

- Branch `feat/v3-looks` only. Do not switch branches, do not push, do not touch `main`.
- `src/map/` must not change. `docs/demo-script-zh.md` must not be committed (it is untracked; never `git add -A` / `git add .`).
- base (no `look`) and `look=v3` must behave and look exactly as before. Do not change the rules in `src/v3/place.ts`, `src/v3/flow.ts`, or the logic of `src/v3/spine.ts` (only adding `export` to `ringOrder` is allowed).
- Cells: `CELL = 252` from `src/v3/size.ts`; card sizes from `sizeOf(c, 'v2')` (1×1, 2×1, 2×2 cells).
- Full check before every commit: `npm run build && npm run lint && find src -name '*.check.ts' -print0 | xargs -0 -n1 node`.
- If Vite / git / tsc hang at 0% CPU: iCloud dataless files → `rm -rf node_modules && npm ci`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Layout rules (decided with Tyler 2026-12-06)

- Facts: row 0, story order (`storyOrder`), side by side with no gap. Inside the facts' span, row 0 is for facts only.
- Loop (first loop, 3–4 cards, at most one fact, the fact 1 cell wide): rings the **empty cell above that fact** — fact at the bottom, then left, (top,) right in the order the loop runs (Tyler picked "圈在事件正上方"). Kept empty: the middle cell, the top cell when 3 cards ride it, and the four diagonal cells round the middle (the arc passes through their corners; the reference image keeps them empty too). Loops that do not fit fall back to normal placement (their lines are still drawn by `routes`).
- Everyone else, nearest to the spine first: the cheapest free spot that **touches** one of its joined cards (side by side, else corner to corner). Tyler: when a card is joined to several far-apart cards, it sticks to the nearest one; the far relation gets **no line**. Thoughts/feelings/side comments/no-kind want above the spine, next steps below, another way the side of the card it touches. Nothing touching free → the nearest free spot.
- Heads: one rounded triangle (`V2_HEAD`) at the middle of the shared seam (side touch) or the shared corner (corner touch), pointing from → to. Consecutive facts always get a head pointing right. Loop edges get no head (they keep their arcs).
- v2 drops: every non-loop line, the spine arrows, the line menu, the dashed "AI waiting" look (a waiting loop line is solid at half opacity; a waiting head is at half opacity).

---

### Task 1: `grid()` layout

**Files:**
- Create: `src/v3/grid.ts`
- Modify: `src/v3/spine.ts:44` (add `export` to `function ringOrder` — nothing else)
- Test: `src/v3/grid.check.ts`

**Interfaces:**
- Consumes: `storyOrder`, `ringOrder`, types `Box`, `Ring`, `Spine` from `./spine.ts`; `loops` from `./graph.ts`; `CELL`, `Size` from `./size.ts`.
- Produces:
  - `export type Cell = { c: number; r: number; w: number; h: number }`
  - `export function touch(a: Cell, b: Cell): 'side' | 'corner' | null`
  - `export function cellOf(b: Box): Cell | null` (strict: null when off-grid)
  - `export function grid(cards: GC[], edges: GE[], sizeOf: (c: GC) => Size): Spine` where `GC = { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string; side?: unknown }`, `GE = { id: string; from: string; to: string }`. `pos` values are px (multiples of 252); `ring` (when set) is `{ cx, cy, r: 252, ids }` in px.
  - internal helpers reused in Task 2: `dims`, `overlaps`, `loose`, `wantOf`, `best`.

- [ ] **Step 1: Write the failing check** — `src/v3/grid.check.ts`:

```ts
// node src/v3/grid.check.ts
import assert from 'node:assert/strict'
import { CARDS, demoLines } from './demo.ts'
import { cellOf, grid, touch, type Cell } from './grid.ts'
import { sizeOf } from './size.ts'

// touch
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 1, r: 0, w: 1, h: 1 }), 'side')
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 1, r: 1, w: 1, h: 1 }), 'corner')
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 2, r: 0, w: 1, h: 1 }), null)
assert.equal(touch({ c: 0, r: 0, w: 2, h: 1 }, { c: 1, r: 0, w: 1, h: 1 }), null) // overlapping is not touching
assert.equal(touch({ c: 0, r: 1, w: 2, h: 2 }, { c: 1, r: 0, w: 1, h: 1 }), 'side')
assert.deepEqual(cellOf({ x: 252, y: -504, w: 504, h: 252 }), { c: 1, r: -2, w: 2, h: 1 })
assert.equal(cellOf({ x: 10, y: 0, w: 252, h: 252 }), null)

// the demo story (keys as ids; from = the script step, so the order said is kept)
const cards = CARDS.map((c) => ({ id: c.key, text: c.text, kind: c.kind, from: c.step, at: c.at }))
const edges = demoLines(cards).map((l, i) => ({ id: `e${i}`, ...l }))
const sz = (c: { text: string; kind?: (typeof cards)[number]['kind']; side?: unknown }) => sizeOf(c, 'v2')
const g = grid(cards, edges, sz)
const cell = (id: string): Cell => cellOf({ ...g.pos[id], ...sz(cards.find((c) => c.id === id)!) })!

// every card on the grid, none overlapping
for (const c of cards) assert.ok(cell(c.id), `${c.id} on the grid`)
for (const a of cards) for (const b of cards) if (a.id < b.id) assert.ok(touch(cell(a.id), cell(b.id)) !== null || !overlapsAny(cell(a.id), cell(b.id)), `${a.id} / ${b.id} overlap`)
function overlapsAny(a: Cell, b: Cell) {
  return a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h
}

// the spine: row 0, story order, no gaps
const spine = ['A_mar', 'A_baby', 'A_asks', 'A_anna', 'A_talk', 'A_replay']
spine.forEach((id, i) => assert.deepEqual([cell(id).c, cell(id).r], [i, 0], id))

// the circle rests on "replaying" (col 5): I'm next on the left, the feeling on the right, the middle cell above the fact empty
assert.deepEqual([cell('B_next').c, cell('B_next').r], [4, -1])
assert.deepEqual([cell('C_chest').c, cell('C_chest').r], [6, -1])
assert.deepEqual(g.ring, { cx: 5 * 252 + 126, cy: -126, r: 252, ids: ['A_replay', 'B_next', 'C_chest'] })
const keptEmpty: Cell[] = [{ c: 5, r: -1, w: 1, h: 1 }, { c: 5, r: -2, w: 1, h: 1 }, { c: 4, r: -2, w: 1, h: 1 }, { c: 6, r: -2, w: 1, h: 1 }, { c: 6, r: 0, w: 1, h: 1 }]
for (const k of keptEmpty) for (const c of cards) assert.ok(!overlapsAny(k, cell(c.id)), `${c.id} sits in the circle's room`)

// thoughts above their facts; another way touching I'm next where there is room; the next step below "replaying", touching it
assert.deepEqual([cell('B_cost').c, cell('B_cost').r], [1, -1])
assert.deepEqual([cell('B_case').c, cell('B_case').r], [2, -1])
assert.equal(touch(cell('DE_mar'), cell('B_next')), 'side')
assert.equal(touch(cell('DE_bill'), cell('B_next')), 'corner')
assert.ok(cell('DE_verdict').r < 0)
assert.equal(touch(cell('NX'), cell('A_replay')), 'side')
assert.ok(cell('NX').r > 0)
// nothing but facts in row 0 inside the spine
for (const c of cards) if (c.kind !== 'A') assert.ok(cell(c.id).r + cell(c.id).h <= 0 || cell(c.id).r > 0 || cell(c.id).c >= 6, `${c.id} in the spine row`)

// no facts: one row
const loose = grid([{ id: 'x', text: 'a thought', kind: 'B' }, { id: 'y', text: 'a feeling', kind: 'C' }], [], sz)
assert.deepEqual([loose.pos.x, loose.pos.y], [{ x: 0, y: 0 }, { x: 252, y: 0 }])
console.log('grid ok')
```

- [ ] **Step 2: Run it, expect failure**

Run: `node src/v3/grid.check.ts` → FAIL (`Cannot find module './grid.ts'`).

- [ ] **Step 3: Export `ringOrder`** — in `src/v3/spine.ts` change line 44 `function ringOrder(edges: SE[]): string[] {` to `export function ringOrder(edges: SE[]): string[] {`. No other change.

- [ ] **Step 4: Write `src/v3/grid.ts`**

```ts
// look=v2 only (spec 2026-12-05-v3-looks-design.md §6, Tyler 2026-12-06): the cards lie on 252px cells, a nine-square grid that grows outward. Plain code, no AI.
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
  const v = [b.x, b.y, b.w, b.h].map((n) => n / CELL)
  if (v.some((n) => Math.abs(n - Math.round(n)) > 0.01)) return null
  const [c, r, w, h] = v.map(Math.round)
  return { c, r, w, h }
}
// every cell a box (px) covers, even off the grid
export const loose = (b: Box): Cell => {
  const [c, r] = [Math.floor(b.x / CELL + 0.01), Math.floor(b.y / CELL + 0.01)]
  return { c, r, w: Math.max(1, Math.ceil((b.x + b.w) / CELL - 0.01) - c), h: Math.max(1, Math.ceil((b.y + b.h) / CELL - 0.01) - r) }
}

// which side of the spine a card wants: -1 above (thoughts, feelings, side comments, no kind), 1 below (next steps), 0 the side of the card it touches (another way)
export const wantOf = (kind?: Kind) => (kind === 'NEXT' ? 1 : kind === 'DE' ? 0 : -1)
// what a spot costs (lower is better): only a corner touching 3, the wrong side of the spine 4, covering row 0 2,
// then half a point per row away from the spine and 0.3 per column away from the card it hangs from
function cost(b: Cell, p: Cell, want: number, t: 'side' | 'corner' | null): number {
  const mid = b.r + (b.h - 1) / 2
  const side = want || Math.sign(p.r + (p.h - 1) / 2) || -1
  const row0 = b.r <= 0 && b.r + b.h > 0
  return (t === 'corner' ? 3 : 0) + (!row0 && Math.sign(mid) !== side ? 4 : 0) + (row0 ? 2 : 0) + Math.abs(mid) * 0.5 + Math.abs(b.c + b.w / 2 - (p.c + p.w / 2)) * 0.3
}
// the cheapest free spot for a card d cells big next to one of `near`: touching it if any spot is free, else the nearest free spot
export function best(d: { w: number; h: number }, near: Cell[], want: number, free: (b: Cell) => boolean): Cell {
  let pick: Cell | null = null
  let low = Infinity
  for (const p of near)
    for (let r = p.r - d.h; r <= p.r + p.h; r++)
      for (let c = p.c - d.w; c <= p.c + p.w; c++) {
        const b = { c, r, ...d }
        const t = touch(b, p)
        if (!t || !free(b)) continue
        const k = cost(b, p, want, t)
        if (k < low) [pick, low] = [b, k]
      }
  if (pick) return pick
  const p = near[0] ?? { c: 0, r: 0, w: 1, h: 1 }
  for (let g = 1; g < 40; g++) {
    for (let r = p.r - d.h - g; r <= p.r + p.h + g; r++)
      for (let c = p.c - d.w - g; c <= p.c + p.w + g; c++) {
        const b = { c, r, ...d }
        if (overlaps(b, p) || !free(b)) continue
        const k = cost(b, p, want, null)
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
  const out = (): Spine => ({ pos: Object.fromEntries(Object.entries(at).map(([id, k]) => [id, { x: k.c * CELL, y: k.r * CELL }])), side, anchor, loop, ring })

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
      ring = { cx: h.c * CELL + CELL / 2, cy: cy * CELL + CELL / 2, r: CELL, ids: order }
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
    const near = [...new Set(nbrs(c.id))].filter((id) => at[id]).map((id) => at[id])
    const k = best(dim(c.id), near.length ? near : [at[anchor[c.id]]], wantOf(c.kind), free)
    at[c.id] = k
    side[c.id] = k.r < 0 ? 'up' : c.kind === 'NEXT' ? 'next' : 'down'
  }
  return out()
}
```

- [ ] **Step 5: Run the check, expect pass**

Run: `node src/v3/grid.check.ts` → `grid ok`. If a position assertion fails, print `g.pos` and compare against the rules above before touching the assertion; the assertions encode Tyler's chosen layout (circle above "replaying", I'm next above "the talk").

- [ ] **Step 6: Full check + commit**

```bash
npm run build && npm run lint && find src -name '*.check.ts' -print0 | xargs -0 -n1 node
git add src/v3/grid.ts src/v3/grid.check.ts src/v3/spine.ts
git commit -m "v3 look=v2: grid layout function (spine row, circle above its fact, related cards touching)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: heads, nextTo, snap, ringRoom

**Files:**
- Modify: `src/v3/grid.ts` (append)
- Test: `src/v3/grid.check.ts` (append before the final `console.log`)

**Interfaces:**
- Consumes: Task 1's `Cell`, `touch`, `cellOf`, `loose`, `dims`, `overlaps`, `wantOf`, `best`, `grid`.
- Produces:
  - `export type Head = { id: string; edge?: string; x: number; y: number; angle: number }` — px; `angle` in degrees the point faces (0 right, 90 down, ±45/±135 corners).
  - `export function heads(cards: (Box & { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string })[], edges: GE[], skip?: Set<string>): Head[]`
  - `export function nextTo(boxes: Box[], to: Box, size: Size, kind?: Kind, avoid?: Box[]): { x: number; y: number }`
  - `export function snap(boxes: Box[], x: number, y: number, size: Size, avoid?: Box[]): { x: number; y: number }`
  - `export const ringRoom = (ring?: Ring): Box[]` — the square round the circle to keep clear (empty when no ring).

- [ ] **Step 1: Append failing checks** to `src/v3/grid.check.ts` (above `console.log('grid ok')`), and add `heads, nextTo, ringRoom, snap` to the import from `./grid.ts`:

```ts
// heads: the demo after the walk — every joined pair that touches, plus the spine; loop lines keep their arcs (no head)
const boxes = cards.map((c) => ({ ...c, ...g.pos[c.id], ...sz(c) }))
const loopIds = new Set(edges.filter((e) => g.loop.has(e.id)).map((e) => e.id))
const hs = heads(boxes, edges, loopIds)
const head = (from: string, to: string) => hs.find((h) => h.edge === edges.find((e) => e.from === from && e.to === to)?.id)
assert.equal(hs.length, 12)
assert.deepEqual(head('A_talk', 'B_next'), { id: head('A_talk', 'B_next')!.id, edge: head('A_talk', 'B_next')!.edge, x: 4.5 * 252, y: 0, angle: -90 }) // up, in the seam between the talk and I'm next
assert.equal(head('A_anna', 'A_talk')!.angle, 0)
assert.equal(head('B_next', 'DE_bill')!.angle, -135) // corner to corner, up and left
assert.equal(head('A_replay', 'NX')!.angle, 90)
assert.equal(head('A_mar', 'B_next'), undefined) // far apart: no head, no line (Tyler)
assert.ok(hs.some((h) => h.id === 'spine-A_mar-A_baby' && h.angle === 0 && h.x === 252 && h.y === 126))
assert.ok(!hs.some((h) => h.edge && loopIds.has(h.edge)))
assert.deepEqual(heads([{ id: 'p', text: 'x', kind: 'B', x: 3, y: 0, w: 252, h: 252 }, { id: 'q', text: 'y', kind: 'C', x: 255, y: 0, w: 252, h: 252 }], [{ id: 'e', from: 'p', to: 'q' }]), []) // off the grid: no head

// nextTo: a card added later touches its card where there is room, never inside the circle's room
const nb = nextTo(boxes, { ...g.pos.B_cost, w: 252, h: 252 }, { w: 252, h: 252 }, 'DE', ringRoom(g.ring))
assert.deepEqual(nb, { x: 0, y: -252 }) // beside the thought, above "March" (cheaper than straight above: closer to the spine)
const side = nextTo(boxes, { ...g.pos.B_next, w: 252, h: 252 }, { w: 504, h: 252 }, 'DE', ringRoom(g.ring))
const sc = cellOf({ ...side, w: 504, h: 252 })!
for (const c of cards) assert.ok(!overlapsAny(sc, cell(c.id)))
for (const k of keptEmpty) assert.ok(!overlapsAny(sc, k))
assert.deepEqual(ringRoom(undefined), [])

// snap: the nearest free cell to a drop; an occupied cell sends it next door
assert.deepEqual(snap(boxes, 7 * 252 + 30, -2 * 252 - 40, { w: 252, h: 252 }), { x: 7 * 252, y: -2 * 252 })
const s2 = snap(boxes, 0, 0, { w: 252, h: 252 }) // on "March": the nearest free cell
assert.ok(!cards.some((c) => overlapsAny(cell(c.id), cellOf({ ...s2, w: 252, h: 252 })!)))
```

- [ ] **Step 2: Run, expect failure** — `node src/v3/grid.check.ts` → SyntaxError / missing export `heads`.

- [ ] **Step 3: Append to `src/v3/grid.ts`**

```ts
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
    out.push({ id, edge, x: ((ox[0] + ox[1]) / 2) * CELL, y: ((oy[0] + oy[1]) / 2) * CELL, angle })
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
  return { x: k.c * CELL, y: k.r * CELL }
}

// the free cell nearest to where a card was dropped (its top-left at x, y)
export function snap(boxes: Box[], x: number, y: number, size: Size, avoid: Box[] = []): { x: number; y: number } {
  const taken = [...boxes, ...avoid].map(loose)
  const d = dims(size)
  const [c0, r0] = [Math.round(x / CELL), Math.round(y / CELL)]
  for (let g = 0; g < 40; g++) {
    let pick: Cell | null = null
    let low = Infinity
    for (let r = r0 - g; r <= r0 + g; r++)
      for (let c = c0 - g; c <= c0 + g; c++) {
        if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== g) continue
        const b = { c, r, ...d }
        if (taken.some((t) => overlaps(t, b))) continue
        const k = Math.hypot(c * CELL - x, r * CELL - y)
        if (k < low) [pick, low] = [b, k]
      }
    if (pick) return { x: pick.c * CELL, y: pick.r * CELL }
  }
  return { x: c0 * CELL, y: r0 * CELL }
}
```

- [ ] **Step 4: Run, expect pass** — `node src/v3/grid.check.ts` → `grid ok`. (`nb`: B_cost sits at (1,−1); (0,−1) beside it costs 0.8, (1,−2) above it 1.0.)

- [ ] **Step 5: Full check + commit**

```bash
npm run build && npm run lint && find src -name '*.check.ts' -print0 | xargs -0 -n1 node
git add src/v3/grid.ts src/v3/grid.check.ts
git commit -m "v3 look=v2: heads between touching cards, nextTo / snap for cards added later

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Wire v2 into arrange, the canvas and the demo

**Files:**
- Modify: `src/v3/build.ts` (`arrange`)
- Modify: `src/v3/MapApp.tsx` (v2 branches only)
- Modify: `src/v3/demo.ts` (`withSide`)
- Modify: `src/v3/looks.css` (`.tm.look-v2` rules only)
- Test: `src/v3/grid.check.ts` (append arrange checks)

**Interfaces:**
- Consumes: `grid`, `heads`, `nextTo`, `snap`, `ringRoom`, `Head` from `./grid.ts`.
- Produces: `arrange<T>(st: T, hOf?: (id: string) => number, look: Look = LOOK): T`.

- [ ] **Step 1: Append failing arrange checks** to `src/v3/grid.check.ts` (above `console.log`), adding imports `import { arrange } from './build.ts'` and `import { spine } from './spine.ts'`:

```ts
// arrange: look=v2 uses the grid; base and v3 still use the spine, exactly as before
const st = { cards: cards.map((c) => ({ ...c, src: 'you' as const, x: 0, y: 0, stack: [] })), edges }
const v2 = arrange(st, undefined, 'v2')
for (const c of v2.cards) assert.deepEqual({ x: c.x, y: c.y }, g.pos[c.id])
const sp = spine(st.cards, st.edges, (c) => sizeOf(c, 'base'))
for (const look of ['base', 'v3'] as const) {
  const lay = arrange(st, undefined, look)
  const ref = look === 'base' ? sp : spine(st.cards, st.edges, (c) => sizeOf(c, 'v3'))
  for (const c of lay.cards) assert.deepEqual({ x: c.x, y: c.y }, ref.pos[c.id], `${look} ${c.id}`)
}
```

Run `node src/v3/grid.check.ts` → FAIL (arrange ignores the third argument, v2 positions differ).

- [ ] **Step 2: `src/v3/build.ts`** — add imports and the look switch. Replace the whole `arrange` function with:

```ts
// Put the cards on the fact spine (spine.ts), or under look=v2 on the grid (grid.ts). The lines are drawn at render time from the cards' boxes; a line on the circle is marked.
// hOf: the cards' real heights once they have been drawn (look=v2: every card's size is fixed by its cells, so it is not used).
export function arrange<T extends Pick<State, 'cards' | 'edges'>>(st: T, hOf?: (id: string) => number, look: Look = LOOK): T {
  const size = (c: { id: string; text: string; kind?: Kind; side?: unknown }) => {
    const s = sizeOf(c, look)
    return hOf && look !== 'v2' ? { w: s.w, h: hOf(c.id) } : s
  }
  const sp = look === 'v2' ? grid(st.cards, st.edges, size) : spine(st.cards, st.edges, size)
  const cards = st.cards.map((c) => ({ ...c, ...sp.pos[c.id], pile: undefined }))
  const edges = st.edges.map((e) => ({ ...e, loop: sp.loop.has(e.id) || undefined }))
  return { ...st, cards, edges }
}
```

with imports at the top of `build.ts`:

```ts
import { grid } from './grid.ts'
import { LOOK, type Look } from './look.ts'
```

(`sizeOf(c, look)`: for base and v3 `sizeOf(c)` already defaulted to `LOOK`, so passing `look = LOOK` is the same value — base/v3 unchanged.) Run the check → `grid ok`.

- [ ] **Step 3: `src/v3/MapApp.tsx` — import**

Add to the imports near line 18: `import { grid, heads, nextTo, ringRoom, snap } from './grid.ts'`.

- [ ] **Step 4: `MapApp.tsx` — the circle's room and the heads.**

  a. Right after the line `const hOf = hLay` (~line 972) add (the name `room` is already taken in this component, hence `ringKeep`):

```tsx
  // look=v2: the square round the circle; cards added or dropped later keep clear of it
  const ringKeep = LOOK === 'v2' ? ringRoom(grid(s.cards, s.edges, sizeOf).ring) : []
```

  b. Right after the line `const open = openLoop !== null ? groups[openLoop] : undefined` (just before the canvas `return (`) add:

```tsx
  // look=v2: a head between every two touching joined cards (no lines but the loop's)
  const v2Heads = LOOK === 'v2' ? heads(shown.map((c) => ({ ...c, ...sizeOf(c) })), live, inLoop) : []
```

- [ ] **Step 5: `MapApp.tsx` — lines.** In the `{live.map((x) => {` block inside `<svg className="tm3-lines" …>`, make the first line of the callback:

```tsx
            if (LOOK === 'v2' && !inLoop.has(x.id) && !x.cut) return null // look=v2: no lines but the loop's (the rest are heads)
```

In the `{R.spine` block change `.filter((x) => !x.edge)` to `.filter((x) => !x.edge && LOOK !== 'v2')`.

Right after the `R.spine` block (before `{openLines.map(`), add the heads:

```tsx
          {v2Heads.map((hd) => (
            <path key={hd.id} className={`tm3-head${hd.edge && s.edges.find((e) => e.id === hd.edge)?.by === 'ai' ? ' is-waiting' : ''}`} d={V2_HEAD} transform={`translate(${hd.x} ${hd.y}) rotate(${hd.angle + 90}) scale(0.9) translate(-15.13 -13.5)`} />
          ))}
```

(`V2_HEAD` points up with its middle at about (15.13, 13.5); `rotate(angle + 90)` turns "up" into the head's direction.)

- [ ] **Step 6: `MapApp.tsx` — cards added after the layout land on the grid (v2 only).**

  a. `addStep` (line ~1185): replace `const at = spotFor(src.x, src.y, h[edge.from] ?? 90, c.text)` with

```tsx
    const at = LOOK === 'v2' && find(edge.from) ? nextTo(shown.map(boxOf), boxOf(find(edge.from)!), sizeOf(c), 'NEXT', ringKeep) : spotFor(src.x, src.y, h[edge.from] ?? 90, c.text)
```

  b. `addDE` (line ~1206): replace `const at = spotFor(b.x, b.y, h[b.id] ?? 90, text)` with

```tsx
    const at = LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(b), sizeOf({ text, kind: 'DE' }), 'DE', ringKeep) : spotFor(b.x, b.y, h[b.id] ?? 90, text)
```

  c. `runComment`: replace `sideSpot(on, w, dh)` in the `draftCard(...)` call with `LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(on), sz, c.kind, ringKeep) : sideSpot(on, w, dh)`.

  d. Drag drop (in the pointer `up` handler): replace `moveTo(drag.id, p.x - drag.dx, p.y - drag.dy)` (the one inside `if (drag.kind === 'move' && moved.current) {`) with

```tsx
        const to = LOOK === 'v2' ? snap(s.cards.filter((c) => c.id !== drag.id).map(boxOf), p.x - drag.dx, p.y - drag.dy, sizeOf(card(drag.id)), ringKeep) : { x: p.x - drag.dx, y: p.y - drag.dy }
        moveTo(drag.id, to.x, to.y)
```

  (`boxOf` is declared later in the component (~line 1105); the handler runs after render, so this works. If lint or TS complains about use-before-define, use `({ x: c.x, y: c.y, ...sizeOf(c) })` instead of `boxOf`.)

  e. Double-click on empty canvas: in `onDoubleClick`, compute the new card's spot as

```tsx
        const at = LOOK === 'v2' ? snap(s.cards.map(boxOf), p.x - wOf({ text: '' }) / 2, p.y - 20, sizeOf({ text: '' }), ringKeep) : { x: p.x - wOf({ text: '' }) / 2, y: p.y - 20 }
```

  and use `x: at.x, y: at.y` in the new card instead of the inline expressions.

- [ ] **Step 7: `src/v3/demo.ts` — the cat's comment in the summary jump.** In `withSide`, replace the `const at = { … }` line with:

```ts
  // look=v2: touching the thought where there is room, clear of the circle; otherwise straight above the thought, clear of the circle's arcs
  const at = LOOK === 'v2'
    ? nextTo(st.cards.map((x) => ({ x: x.x, y: x.y, ...sizeOf(x) })), { x: on.x, y: on.y, ...sizeOf(on) }, { w, h }, c.kind, ringRoom(grid(st.cards, st.edges, (x) => sizeOf(x)).ring))
    : { x: on.x + ow / 2 - w / 2, y: Math.min(...st.cards.map((x) => x.y)) - h - 50 - 120 }
```

and imports `import { grid, nextTo, ringRoom } from './grid.ts'` and add `sizeOf` to the `./size.ts` import. Leave `ow` as is (still used by the base branch).

- [ ] **Step 8: `src/v3/looks.css`** — replace the line `.tm.look-v2 .tm3-line.is-waiting { stroke-dasharray: 10 12; stroke-opacity: 0.7; }` with:

```css
.tm.look-v2 .tm3-line.is-waiting { stroke-opacity: 0.5; } /* no dashed "AI waiting" lines in v2: only the loop's lines remain, solid */
.tm.look-v2 .tm3-head { fill: #FFFFFF; } /* the rounded triangle in the seam between two touching cards (Figma Polygon 17) */
.tm.look-v2 .tm3-head.is-waiting { opacity: 0.45; }
```

- [ ] **Step 9: Full check + commit**

```bash
npm run build && npm run lint && find src -name '*.check.ts' -print0 | xargs -0 -n1 node
git add src/v3/build.ts src/v3/MapApp.tsx src/v3/demo.ts src/v3/looks.css src/v3/grid.check.ts
git commit -m "v3 look=v2: grid layout on the canvas — heads instead of lines, loop arcs kept, later cards snap to free cells

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Verify in the browser (controller does this)

- [ ] Baseline screenshots of `/v3?demo` and `/v3?demo&look=v3` (demo menu → jump to summary, and the walk start) are taken **before Task 3** from commit `cec0ab2`'s code.
- [ ] After Task 3: preview `guided-writing`, open `/v3?demo&look=v2`, play from the opening chat through the walk to the Summary; screenshot the walk start, the cut step (loop lines clickable), and the Summary.
- [ ] Re-take base and look=v3 screenshots at the same steps; they must match the baselines.
- [ ] Update `docs/superpowers/specs/2026-12-05-v3-looks-design.md` §6 heading from 待實作 to 已實作 with the decisions above (nearest card, circle above its fact, diagonals kept empty), commit.
