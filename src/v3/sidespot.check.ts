// node src/v3/sidespot.check.ts
import assert from 'node:assert/strict'
import { alongside, DRAFT, PAD, runs, sideSpot, tangles } from './sidespot.ts'
import type { RCard } from './spine.ts'

// a spine of three facts joined by arrows; a thought above the middle one; a tall draft (a long comment) answers the thought
const cards: RCard[] = [
  { id: 'a1', text: 'a1', kind: 'A', x: 0, y: 0, w: 300, h: 150 },
  { id: 'a2', text: 'a2', kind: 'A', x: 400, y: 0, w: 300, h: 150 },
  { id: 'a3', text: 'a3', kind: 'A', x: 800, y: 0, w: 300, h: 150 },
  { id: 't', text: 't', kind: 'B', x: 470, y: -160, w: 160, h: 100 },
]
const edges = [{ id: 'e1', from: 'a1', to: 'a2' }, { id: 'e2', from: 'a2', to: 'a3' }, { id: 'e3', from: 'a2', to: 't' }]
const size = { w: 240, h: 410 }
const base = tangles(cards, edges)
assert.equal(base, 0)
// a spot straddling the spine arrow between a2 and a3 tangles the map (the arrow runs through the card)
const across = { id: DRAFT, text: '', kind: 'DE' as const, x: 720, y: -150, ...size }
assert.ok(tangles([...cards, across], [...edges, { id: 'x', from: 't', to: DRAFT }]) > base)

const at = sideSpot(cards.find((c) => c.id === 't')!, size, cards, edges)
const box = { x: at.x, y: at.y, ...size }
// clear of every card by PAD
for (const c of cards) assert.ok(box.x + box.w + PAD <= c.x || box.x >= c.x + c.w + PAD || box.y + box.h + PAD <= c.y || box.y >= c.y + c.h + PAD, `clear of ${c.id}`)
// with the draft and its line, nothing crosses a card or another line
assert.equal(tangles([...cards, { id: DRAFT, text: '', kind: 'DE', ...box }], [...edges, { id: 'd', from: 't', to: DRAFT }]), base)
// it stays near the thought (the first rings of spots), not thrown far away
assert.ok(Math.hypot(box.x + box.w / 2 - 550, box.y + box.h / 2 + 110) < 900)

// two straight runs 7 px apart side by side read as one line (the demo's draft line along the line to "we need to talk")
assert.ok(alongside({ x: 2139, y: -190 }, { x: 2525, y: -190 }, { x: 2104, y: -183 }, { x: 2380, y: -183 }))
assert.ok(!alongside({ x: 2139, y: -190 }, { x: 2525, y: -190 }, { x: 2104, y: -160 }, { x: 2380, y: -160 })) // 30 px apart: two lines
assert.ok(!alongside({ x: 1765, y: -190 }, { x: 1999, y: -190 }, { x: 2104, y: -183 }, { x: 2380, y: -183 })) // close but not side by side
assert.ok(alongside({ x: 10, y: 0 }, { x: 10, y: 100 }, { x: 18, y: 50 }, { x: 18, y: 200 })) // upright runs too
// sampled lines: the short level steps in a row make one run, so two lines that share 46 px of one level count (the demo's draft line on top of the line to March)
const sampled = (y: number, x0: number, x1: number) => Array.from({ length: 10 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / 9, y }))
const ra = runs([{ x: 2055, y: -162 }, ...sampled(-190, 2027, 1953), { x: 1925, y: -218 }, { x: 1925, y: -414 }])
const rb = runs([{ x: 2027, y: -162 }, ...sampled(-190, 1999, 1765), { x: 1737, y: -240 }])
assert.equal(ra.length, 2) // the level run and the upright run
assert.ok(ra.some(([a, b]) => rb.some(([c, d]) => alongside(a, b, c, d))))
// a line that grazes a card (within CLEAR px) counts as touching it
{
  const cs: RCard[] = [
    { id: 'a', text: 'a', kind: 'B', x: 0, y: 0, w: 100, h: 100 },
    { id: 'b', text: 'b', kind: 'B', x: 400, y: 0, w: 100, h: 100 },
    { id: 'c', text: 'c', kind: 'DE', x: 200, y: 104, w: 100, h: 100 }, // its top 54 px under the straight line a → b (y 50)
  ]
  assert.equal(tangles(cs, [{ id: 'ab', from: 'a', to: 'b' }]), 0)
  const graze = [cs[0], cs[1], { ...cs[2], y: 56 }] // its top 6 px under the line
  assert.equal(tangles(graze, [{ id: 'ab', from: 'a', to: 'b' }]), 1)
}
// a conclusion joined from two cards (Nicole 2026-12-08): placed between them, and neither of its two lines crosses a card or a line
{
  const v1 = { id: 'v1', text: 'v1', kind: 'DE' as const, x: 0, y: 250, w: 260, h: 300 }
  const v2 = { id: 'v2', text: 'v2', kind: 'DE' as const, x: 800, y: 250, w: 260, h: 300 }
  const cs = [...cards, v1, v2]
  const es = [...edges, { id: 'l1', from: 'a1', to: 'v1' }, { id: 'l2', from: 'a3', to: 'v2' }]
  const sz = { w: 260, h: 200 }
  const p = sideSpot(v2, sz, cs, es, {}, 'NEXT', v1)
  const b = { id: DRAFT, text: '', kind: 'NEXT' as const, x: p.x, y: p.y, ...sz }
  assert.equal(tangles([...cs, b], [...es, { id: 'c1', from: 'v1', to: DRAFT }, { id: 'c2', from: 'v2', to: DRAFT }]), tangles(cs, es))
  const [cx, d1, d2] = [p.x + sz.w / 2, Math.hypot(p.x - 130, p.y - 400), Math.hypot(p.x - 930, p.y - 400)]
  assert.ok(cx > 260 && cx < 800, `between the two (x ${cx})`) // not next to one of them only
  assert.ok(Math.abs(d1 - d2) < 500)
}
console.log('sidespot ok', at)
