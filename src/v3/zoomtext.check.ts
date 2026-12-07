// node src/v3/zoomtext.check.ts
import assert from 'node:assert/strict'
import { SHORT_Z, shortOf, zoomLevel } from './zoomtext.ts'

assert.equal(zoomLevel(1), 'near')
assert.equal(zoomLevel(SHORT_Z), 'near')
assert.equal(zoomLevel(0.5), 'far')
assert.equal(zoomLevel(0.2), 'far')
// the demo story is written by hand
assert.equal(shortOf("he did say last month that I'm the only one who knows the billing system"), 'Only I know the billing system')
assert.equal(shortOf("I'm next"), "I'm next")
// any other card: the first clause, at most six words
assert.equal(shortOf('I keep thinking that my manager will never trust me again, no matter what I do'), 'I keep thinking that my manager…')
assert.equal(shortOf('dread'), 'Dread')
// a next step keeps the whole action: what, and when / with what (at most fourteen words, first sentence)
assert.equal(shortOf('text Mia tonight that I miss her, and ask if we can talk on Sunday', 'NEXT'), 'Text Mia tonight that I miss her, and ask if we can talk on…')
assert.equal(shortOf('Write down one question for him. Then sleep.', 'NEXT'), 'Write down one question for him')
assert.ok(shortOf("ask him first thing what it's about, and bring a list of what I've covered since Anna left", 'NEXT').split(' ').length >= 10)
// every card look=v3's demo can show has a hand-written short version (so none falls back to the rule)
import { CARDS, DEMO_COMMENTS } from './demo.ts'
import { PROFILES } from './side.ts'
for (const t of [...CARDS.map((c) => c.text), ...PROFILES.map((p) => DEMO_COMMENTS[p].text)]) assert.notEqual(shortOf(t), shortOf(t + ' x'), t)
console.log('zoomtext ok')
