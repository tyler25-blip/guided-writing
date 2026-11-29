// node src/v3/spine.check.ts
import assert from 'node:assert/strict'
import { curve, spine, SX } from './spine.ts'
import { cardSize } from './size.ts'
import type { Kind } from './place.ts'

type C = { id: string; text: string; kind?: Kind; from?: number }
// the demo story (src/v3/demo.ts CARDS and LINES), from = the message it came from
const cards: C[] = [
  { id: 'c1', text: 'I just feel kind of pathetic tonight', kind: 'C', from: 0 },
  { id: 'a1', text: 'my friends all had dinner together on Saturday, and nobody asked me', kind: 'A', from: 1 },
  { id: 'b1', text: 'they don’t actually like me that much', kind: 'B', from: 2 },
  { id: 'a2', text: 'I just haven’t texted anyone all week', kind: 'A', from: 4 },
  { id: 'd1', text: 'Amy planned it last minute, and I’d told everyone I was busy that week', kind: 'DE', from: 5 },
  { id: 'd2', text: 'last month I was the one who set up dinner', kind: 'DE', from: 5 },
  { id: 'd3', text: 'one dinner doesn’t mean they don’t want you around', kind: 'DE', from: 6 },
  { id: 'n1', text: 'Text Mia and ask if she wants to get food on Thursday', kind: 'NEXT', from: 7 },
]
const e = (id: string, from: string, to: string) => ({ id, from, to })
const edges = [e('1', 'a1', 'b1'), e('2', 'b1', 'c1'), e('3', 'c1', 'a2'), e('4', 'a2', 'b1'), e('5', 'b1', 'd1'), e('6', 'b1', 'd2'), e('7', 'b1', 'd3'), e('8', 'a2', 'n1')]
const size = (c: C) => cardSize(c.text, c.kind)
const s = spine(cards, edges, size)
const box = (id: string) => ({ ...s.pos[id], ...size(cards.find((c) => c.id === id)!) })

// every card has a place
for (const c of cards) assert.ok(s.pos[c.id], `no place for ${c.id}`)
// facts: one row, in the order they happened, left to right
assert.equal(s.side.a1, 'spine')
assert.equal(s.side.a2, 'spine')
assert.ok(box('a1').x + box('a1').w + SX <= box('a2').x + 0.5)
const midY = (id: string) => box(id).y + box(id).h / 2
assert.ok(Math.abs(midY('a1') - midY('a2')) < 0.5) // same centre line
// thought / feeling: hang from the fact they follow from (lines traced back), alternating above / below in the order they were made
assert.equal(s.anchor.c1, 'a1')
assert.equal(s.anchor.b1, 'a1')
assert.equal(s.side.c1, 'up') // made first → above
assert.equal(s.side.b1, 'down') // made second → below
assert.ok(box('c1').y + box('c1').h <= box('a1').y) // above the spine
assert.ok(box('b1').y >= box('a1').y + box('a1').h) // below the spine
// another way: always below its fact, side by side
for (const id of ['d1', 'd2', 'd3']) assert.equal(s.side[id], 'down')
assert.ok(box('d1').x < box('d2').x && box('d2').x < box('d3').x)
// next step: a column right of the last fact
assert.equal(s.side.n1, 'next')
assert.ok(box('n1').x >= box('a2').x + box('a2').w + SX)
// the loop a1… b1 → c1 → a2 → b1 is marked
for (const id of ['2', '3', '4']) assert.ok(s.loop.has(id), `line ${id} is on the loop`)
assert.ok(!s.loop.has('8'))
// no two cards overlap
const ids = cards.map((c) => c.id)
for (const i of ids)
  for (const j of ids) {
    if (i >= j) continue
    const [p, q] = [box(i), box(j)]
    assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${i} overlaps ${j}`)
  }
// no facts at all: still a place for everyone, in one row
const none = spine([{ id: 'x', text: 'hurt', kind: 'C' }, { id: 'y', text: 'they hate me', kind: 'B' }], [], size)
assert.ok(none.pos.x && none.pos.y && none.pos.x.x < none.pos.y.x)
// curve: from the bottom of the upper card to the top of the lower one
const d = curve({ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 200, w: 100, h: 50 })
assert.ok(d.startsWith('M 50 50 ') && d.endsWith(' 50 200'), d)
console.log('spine ok')
