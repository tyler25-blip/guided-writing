// node src/v3/grid.check.ts
import assert from 'node:assert/strict'
import { CARDS, demoLines } from './demo.ts'
import { cellOf, grid, heads, nextTo, ringRoom, snap, touch, type Cell } from './grid.ts'
import { arrange } from './build.ts'
import { copyId, oneFact } from './onefact.ts'
import { sizeOf } from './size.ts'
import { spine as spineOf } from './spine.ts'

// touch
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 1, r: 0, w: 1, h: 1 }), 'side')
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 1, r: 1, w: 1, h: 1 }), 'corner')
assert.equal(touch({ c: 0, r: 0, w: 1, h: 1 }, { c: 2, r: 0, w: 1, h: 1 }), null)
assert.equal(touch({ c: 0, r: 0, w: 2, h: 1 }, { c: 1, r: 0, w: 1, h: 1 }), null) // overlapping is not touching
assert.equal(touch({ c: 0, r: 1, w: 2, h: 2 }, { c: 1, r: 0, w: 1, h: 1 }), 'side')
assert.deepEqual(cellOf({ x: 315 + 63, y: -630 + 31.5, w: 504, h: 252 }), { c: 1, r: -2, w: 2, h: 1 })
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
assert.deepEqual(g.ring, { cx: 5 * 315 + 157.5, cy: -157.5, r: 315, ids: ['A_replay', 'B_next', 'C_chest'] })
const keptEmpty: Cell[] = [{ c: 5, r: -1, w: 1, h: 1 }, { c: 5, r: -2, w: 1, h: 1 }, { c: 4, r: -2, w: 1, h: 1 }, { c: 6, r: -2, w: 1, h: 1 }, { c: 6, r: 0, w: 1, h: 1 }]
for (const k of keptEmpty) for (const c of cards) assert.ok(!overlapsAny(k, cell(c.id)), `${c.id} sits in the circle's room`)

// thoughts above their facts; another way touching I'm next where there is room; the next step below "replaying", touching it
assert.deepEqual([cell('B_cost').c, cell('B_cost').r], [1, -1])
assert.deepEqual([cell('B_case').c, cell('B_case').r], [2, -1])
// another way goes below the spine, under the talk (the fact under I'm next), stacking down (Tyler: 往下排)
assert.deepEqual([cell('DE_mar').c, cell('DE_mar').r], [4, 1])
assert.equal(touch(cell('DE_bill'), cell('DE_mar')), 'side')
assert.equal(touch(cell('DE_verdict'), cell('DE_mar')), 'side')
for (const k of ['DE_mar', 'DE_bill', 'DE_verdict']) assert.ok(cell(k).r > 0, `${k} below the spine`)
assert.equal(touch(cell('NX'), cell('A_replay')), 'side')
assert.ok(cell('NX').r > 0)
// nothing but facts in row 0 inside the spine
for (const c of cards) if (c.kind !== 'A') assert.ok(cell(c.id).r + cell(c.id).h <= 0 || cell(c.id).r > 0 || cell(c.id).c >= 6, `${c.id} in the spine row`)

// no facts: one row
const loose = grid([{ id: 'x', text: 'a thought', kind: 'B' }, { id: 'y', text: 'a feeling', kind: 'C' }], [], sz)
assert.deepEqual([loose.pos.x, loose.pos.y], [{ x: 31.5, y: 31.5 }, { x: 346.5, y: 31.5 }]) // 252px cards in the middle of 315px cells
// heads: the demo after the walk — every joined pair that touches, plus the spine; loop lines keep their arcs (no head)
const boxes = cards.map((c) => ({ ...c, ...g.pos[c.id], ...sz(c) }))
const loopIds = new Set(edges.filter((e) => g.loop.has(e.id)).map((e) => e.id))
const hs = heads(boxes, edges, loopIds)
const head = (from: string, to: string) => hs.find((h) => h.edge === edges.find((e) => e.from === from && e.to === to)?.id)
assert.equal(hs.length, 9) // 5 joined touching pairs (thoughts on their facts, anna→talk, replaying→next step) + 4 spine seams; another way is below the spine, so no head from I'm next
assert.deepEqual(head('A_talk', 'B_next'), { id: head('A_talk', 'B_next')!.id, edge: head('A_talk', 'B_next')!.edge, x: 4.5 * 315, y: 0, angle: -90 }) // up, in the seam between the talk and I'm next
assert.equal(head('A_anna', 'A_talk')!.angle, 0)
assert.equal(head('B_next', 'DE_bill'), undefined) // another way sits below the spine, away from its thought: no head
assert.equal(head('A_replay', 'NX')!.angle, 90)
assert.equal(head('A_mar', 'B_next'), undefined) // far apart: no head, no line (Tyler)
assert.ok(hs.some((h) => h.id === 'spine-A_mar-A_baby' && h.angle === 0 && h.x === 315 && h.y === 157.5))
assert.ok(!hs.some((h) => h.edge && loopIds.has(h.edge)))
assert.deepEqual(heads([{ id: 'p', text: 'x', kind: 'B', x: 3, y: 0, w: 252, h: 252 }, { id: 'q', text: 'y', kind: 'C', x: 255, y: 0, w: 252, h: 252 }], [{ id: 'e', from: 'p', to: 'q' }]), []) // off the grid: no head

// nextTo: a card added later touches its card where there is room, never inside the circle's room
const nb = nextTo(boxes, { ...g.pos.B_cost, w: 252, h: 252 }, { w: 252, h: 252 }, 'DE', ringRoom(g.ring))
assert.deepEqual(nb, { x: 31.5, y: -283.5 }) // beside the thought, above "March" (cheaper than straight above: closer to the spine)
const side = nextTo(boxes, { ...g.pos.B_next, w: 252, h: 252 }, { w: 504, h: 252 }, 'DE', ringRoom(g.ring))
const sc = cellOf({ ...side, w: 504, h: 252 })!
for (const c of cards) assert.ok(!overlapsAny(sc, cell(c.id)))
for (const k of keptEmpty) assert.ok(!overlapsAny(sc, k))
assert.deepEqual(ringRoom(undefined), [])

// snap: the nearest free cell to a drop; an occupied cell sends it next door
assert.deepEqual(snap(boxes, 7 * 315 + 30, -2 * 315 - 40, { w: 252, h: 252 }), { x: 7 * 315 + 31.5, y: -2 * 315 + 31.5 })
const s2 = snap(boxes, 0, 0, { w: 252, h: 252 }) // on "March": the nearest free cell
assert.ok(!cards.some((c) => overlapsAny(cell(c.id), cellOf({ ...s2, w: 252, h: 252 })!)))

// arrange: look=v2 uses the grid; base uses the spine exactly as before; v3 lays out the one-fact view on the spine (onefact.ts, 2026-12-07)
const st = { cards: cards.map((c) => ({ ...c, src: 'you' as const, x: 0, y: 0, stack: [] })), edges }
const v2 = arrange(st, undefined, 'v2')
for (const c of v2.cards) assert.deepEqual({ x: c.x, y: c.y }, g.pos[c.id])
{
  const lay = arrange(st, undefined, 'base')
  const ref = spineOf(st.cards, st.edges, (c) => sizeOf(c, 'base'))
  for (const c of lay.cards) assert.deepEqual({ x: c.x, y: c.y }, ref.pos[c.id], `base ${c.id}`)
}
{
  const lay = arrange(st, undefined, 'v3')
  const v = oneFact(st.cards, st.edges)
  const ref = spineOf(v.cards, v.edges, (c) => sizeOf(c, 'v3'), { deUp: true })
  for (const c of lay.cards) assert.deepEqual({ x: c.x, y: c.y }, ref.pos[c.id], `v3 ${c.id}`)
  for (const c of lay.cards) assert.deepEqual(c.ring, v.copies.has(c.id) ? ref.pos[copyId(c.id)] : undefined, `v3 ring ${c.id}`)
}
console.log('grid ok')
