// layout.ts: events in the order they happened, forks side by side, no card twice, dragged cards stay, nothing overlaps
import assert from 'node:assert/strict'
import type { Card } from '../../sandbox/brain-v4.ts'
import { edges, layout, same, timeline, W, type Placed } from './layout.ts'

const card = (id: string, kind: Card['kind'], links_to: string[] = [], extra: Partial<Card> = {}): Card => ({ id, kind, text: `${id} 的文字`, links_to, ...extra })
const clear = (ps: Placed[]) => {
  for (const a of ps) for (const b of ps) if (a !== b) assert.ok(a.x + W <= b.x || b.x + W <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} overlaps ${b.id}`)
}
const at = (ps: Placed[], id: string) => ps.find((p) => p.id === id)!

// Tyler's map from 2026-12-20: two events, a thought that forks into two deeper ones, a feeling, a next step
const tyler = [
  card('c1', 'event'),
  card('c2', 'thought', ['c1']),
  card('c3', 'thought', ['c2']),
  card('c4', 'thought', ['c2']), // fork: c3 and c4 both grow out of c2
  card('c5', 'feeling', ['c3']),
  card('c6', 'event', [], { after: 'start' }), // happened before c1
  card('c7', 'thought', ['c6']),
  card('c8', 'next_step', ['c1']),
]
const p = layout(tyler)
clear(p)
assert.deepEqual(timeline(tyler).map((c) => c.id), ['c6', 'c1']) // time order, not the order they came up
assert.ok(at(p, 'c6').x < at(p, 'c1').x)
assert.equal(at(p, 'c6').y, at(p, 'c1').y) // one timeline row
{
  // a long event and a short one: the timeline's cards are equally tall, so its line runs straight
  const two = layout([{ ...tyler[0], text: '很長的一件事'.repeat(6) }, tyler[5]])
  assert.equal(at(two, 'c1').h, at(two, 'c6').h)
}
assert.ok(at(p, 'c2').y < at(p, 'c1').y && at(p, 'c8').y > at(p, 'c1').y) // thoughts above, next steps below
// the fork: c3 and c4 side by side on the same row, above c2, one each side of it
assert.equal(at(p, 'c3').y, at(p, 'c4').y)
assert.ok(at(p, 'c3').y < at(p, 'c2').y)
assert.ok(at(p, 'c3').x < at(p, 'c2').x && at(p, 'c4').x > at(p, 'c2').x)
assert.equal(at(p, 'c3').parent, 'c2')
assert.equal(at(p, 'c5').parent, 'c3')

// every line once, pointing away from the timeline
assert.deepEqual(
  edges(tyler).map((e) => `${e.from}>${e.to}`),
  ['c1>c2', 'c2>c3', 'c2>c4', 'c3>c5', 'c6>c7', 'c1>c8'],
)
// an event found after its thought: the line still runs event → thought
assert.deepEqual(edges([card('a', 'thought'), card('b', 'event', ['a'])]), [{ from: 'b', to: 'a' }])

// the same card twice is caught (punctuation and spaces don't count)
const dupes = [{ ...card('c1', 'thought'), text: '如果一直這樣，就是在犧牲我自己' }]
assert.equal(same(dupes, 'thought', '如果一直這樣 就是在犧牲我自己。')?.id, 'c1')
assert.equal(same(dupes, 'feeling', '如果一直這樣，就是在犧牲我自己'), undefined)

// a dragged card stays put, and a card that would land on it steps away
const dragged = tyler.map((c) => (c.id === 'c8' ? { ...c, pos: { x: at(p, 'c2').x, y: at(p, 'c3').y } } : c))
const q = layout(dragged)
assert.deepEqual({ x: at(q, 'c8').x, y: at(q, 'c8').y }, { x: at(p, 'c2').x, y: at(p, 'c3').y })
clear(q)

// a card with nothing to hang on gets its own column, clear of the rest
clear(layout([...tyler, card('c9', 'thought'), card('c10', 'other_view')]))

console.log('layout.check ok')
