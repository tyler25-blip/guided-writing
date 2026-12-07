// node src/v3/onefact.check.ts
import assert from 'node:assert/strict'
import { copyId, oneFact } from './onefact.ts'

// the demo story, cut down: two facts point at "I'm next"; the loop I'm next → chest → replaying → I'm next
const cards = [
  { id: 'four', text: 'four', kind: 'A' as const, from: 1, at: 1 },
  { id: 'boss', text: 'boss', kind: 'A' as const, from: 2, at: 2 },
  { id: 'next', text: 'next', kind: 'B' as const, from: 3 },
  { id: 'chest', text: 'chest', kind: 'C' as const, from: 4 },
  { id: 'replay', text: 'replay', kind: 'A' as const, from: 5, at: 3 },
  { id: 'de', text: 'de', kind: 'DE' as const, from: 6 },
]
const edges = [
  { id: 'e1', from: 'boss', to: 'next' },
  { id: 'e2', from: 'four', to: 'next' },
  { id: 'e3', from: 'next', to: 'chest' },
  { id: 'e4', from: 'chest', to: 'replay' },
  { id: 'e5', from: 'replay', to: 'next' },
  { id: 'e6', from: 'next', to: 'de' },
]
const r = oneFact(cards, edges)
// 1. the trigger is the latest fact said before the thought (boss); four's line is hidden, the loop's line does not count
assert.deepEqual([...r.hidden], ['e2'])
// 2. "I'm next" has a trigger off the circle: the circle gets a copy; the feeling (no fact of its own) stays on the circle
assert.deepEqual([...r.copies], ['next'])
assert.ok(r.cards.some((c) => c.id === copyId('next')))
const by = new Map(r.edges.map((e) => [e.id, e]))
assert.deepEqual([by.get('e3')!.from, by.get('e5')!.to], [copyId('next'), copyId('next')]) // the loop runs through the copy
assert.equal(by.get('e1')!.to, 'next') // the trigger's line and the other way stay with the original
assert.equal(by.get('e6')!.from, 'next')
assert.ok(!by.has('e2'))

// a later fact linked to the thought becomes the trigger (the line moves: Nicole 2026-12-07)
const late = oneFact([...cards, { id: 'later', text: 'later', kind: 'A' as const, from: 2.5, at: 2.5 }], [...edges, { id: 'e7', from: 'later', to: 'next' }])
assert.deepEqual([...late.hidden].sort(), ['e1', 'e2'])

// no fact said before the thought: the earliest fact
const early = oneFact([{ id: 'a', text: 'a', kind: 'A' as const, from: 5, at: 2 }, { id: 'b', text: 'b', kind: 'A' as const, from: 6, at: 1 }, { id: 't', text: 't', kind: 'B' as const, from: 1 }], [{ id: 'x', from: 'a', to: 't' }, { id: 'y', from: 'b', to: 't' }])
assert.deepEqual([...early.hidden], ['x'])

// two facts on the loop: no circle, so no copy (spec §3)
const two = oneFact(cards, [...edges.filter((e) => e.id !== 'e5'), { id: 'f1', from: 'replay', to: 'boss' }, { id: 'f2', from: 'boss', to: 'next' }])
assert.equal(two.copies.size, 0)

// one fact per thought only: a next step or another way may have several
const many = oneFact(cards, [{ id: 'm1', from: 'four', to: 'de' }, { id: 'm2', from: 'boss', to: 'de' }])
assert.equal(many.hidden.size, 0)
console.log('onefact ok')
