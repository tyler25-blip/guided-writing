// node src/v3/size.check.ts
import assert from 'node:assert/strict'
import { cardSize, sizeOf, CELL, MAX_W, MIN_W, SIDE_W } from './size.ts'

const short = cardSize('hurt', 'C')
assert.equal(short.w, MIN_W) // a word is never a sliver: the card keeps a minimum width
const long = 'my friends all had dinner together on Saturday, and nobody asked me and I only found out from their stories'
const fact = cardSize(long, 'A')
const thought = cardSize(long, 'B')
assert.equal(fact.w, MAX_W.A) // long text fills up to the kind's max width…
assert.ok(thought.h > fact.h) // …and a narrower kind wraps into more lines
assert.ok(fact.w > thought.w) // facts are wider than the rest (Figma)
assert.ok(cardSize(long + long, 'A').h > fact.h) // more text, taller card
const mid = cardSize('they don’t actually like me', 'B')
assert.ok(mid.w > MIN_W && mid.w < MAX_W.B) // in between: the width follows the text
// look=v2: the shapes sit on 252px cells, like the old /map
const v2 = (t: string, k: Parameters<typeof cardSize>[1]) => cardSize(t, k, 'v2')
assert.deepEqual(v2('hurt', 'C'), { w: CELL, h: CELL })
assert.deepEqual(v2(long + long, 'B'), { w: 2 * CELL, h: CELL }) // too long for one cell: two wide
assert.deepEqual(v2('ask Jonas', 'NEXT'), { w: 2 * CELL, h: 2 * CELL }) // a next step is always 2×2
// a side comment under v2 is always two cells wide (room for the Noticed line and Keep / Discard), whatever its length
assert.deepEqual(cardSize('short', 'DE', 'v2', true), { w: 2 * CELL, h: CELL })
assert.deepEqual(cardSize(long, 'B', 'v2', true), { w: 2 * CELL, h: CELL })
assert.deepEqual(sizeOf({ text: 'short', kind: 'DE', side: {} }, 'v2'), { w: 2 * CELL, h: CELL })
assert.deepEqual(sizeOf({ text: 'short', kind: 'DE' }, 'v2'), { w: CELL, h: CELL }) // not a side comment: unchanged
assert.equal(cardSize('short', 'DE', 'base', true).w, SIDE_W) // base / v3: a side card is one fixed width (Nicole 2026-12-08); v2 keeps its 2×1 cells
assert.deepEqual(cardSize('hurt', 'C', 'v3'), cardSize('hurt', 'C', 'base')) // the glass look keeps the live sizes
// a voice's card (look=v3 / base): always the same width, whatever its kind or length (Nicole 2026-12-08)
for (const [t, k] of [['short', 'DE'], [long, 'NEXT'], [long + long, 'DE'], ['ok', 'NEXT']] as const) assert.equal(cardSize(t, k, 'v3', true).w, SIDE_W)
assert.ok(cardSize(long + long, 'DE', 'v3', true).h > cardSize('short', 'DE', 'v3', true).h) // the height still follows the text
assert.notEqual(cardSize('short', 'DE', 'v3').w, SIDE_W) // the person's own cards keep following their text
console.log('size ok')
// a split conclusion: each part on its own line, so it is taller than the same words run together
assert.ok(cardSize('Adler: a\nSeneca: b\ncue', 'DE', 'base', true).h > cardSize('Adler: a Seneca: b cue', 'DE', 'base', true).h)
