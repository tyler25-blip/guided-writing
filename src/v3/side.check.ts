// node src/v3/side.check.ts
import assert from 'node:assert/strict'
import { commentProblems, draftCard, keepCard, PERSONAS, sideLabel } from './side.ts'

assert.deepEqual(Object.keys(PERSONAS), ['friend', 'philosopher', 'scientist'])
assert.equal(sideLabel('philosopher'), 'Side comment · Philosopher')

const ok = { kind: 'DE' as const, text: 'A talk tomorrow is a question, not an answer yet.', trap: 'reading his mind before he has said anything' }
assert.deepEqual(commentProblems(ok), [])
assert.ok(commentProblems({ ...ok, text: '' }).length) // empty
assert.ok(commentProblems({ ...ok, text: 'word '.repeat(31) }).length) // over 30 words
assert.ok(commentProblems({ ...ok, trap: 'catastrophizing' }).length) // clinical / analysis word
assert.ok(commentProblems({ ...ok, text: 'You should just ask him.' }).length) // advice word
assert.ok(commentProblems({ ...ok, trap: 'x '.repeat(16) }).length) // trap over 15 words

const d = draftCard(ok, { persona: 'scientist', on: 'b1', fact: 'a1' }, { x: 10, y: 20 })
assert.equal(d.src, 'side')
assert.equal(d.side.draft, true)
assert.equal(d.side.trap, ok.trap)
assert.equal(d.kind, 'DE')
const k = keepCard(d)
assert.equal(k.side?.draft, undefined) // kept: no longer a draft…
assert.equal(k.side?.persona, 'scientist') // …but still marked as a side comment
// the trap is held to the same rules as the text: plain words, no orders, no textbook labels
for (const trap of ['you should not guess', 'overthinking', 'all-or-nothing thinking', 'fortune telling', 'emotional reasoning'])
  assert.ok(commentProblems({ ...ok, trap }).length, trap)
assert.ok(commentProblems({ ...ok, text: 'He should have told you what it was about.' }).length) // a bare should
// the philosopher quotes their must / should back: allowed inside quotation marks, never as an order outside them
assert.deepEqual(commentProblems({ ...ok, text: '“He must be done with me” treats one blank face as the whole answer.', trap: 'hearing “we have to talk” as “it’s over”' }), [])
assert.deepEqual(commentProblems({ ...ok, text: 'The "should" in "I should have known" asks for a future you could not see.' }), [])
assert.ok(commentProblems({ ...ok, text: '“I’m tired” is honest, so you must tell him.' }).length) // the order outside the quote still counts
console.log('side ok')
