// node src/v3/side.check.ts
import assert from 'node:assert/strict'
import { cleanCustom, commentLimit, commentProblems, customVoice, draftCard, keepCard, MAX_ABOUT, MAX_NAME, OLD, PERSONAS, PROFILE_CARD, PROFILES, personaName, sideLabel } from './side.ts'

assert.deepEqual(Object.keys(PERSONAS), [...OLD, ...PROFILES]) // v2 / base offer the first four, v3 the four profiles
assert.deepEqual(OLD, ['friend', 'philosopher', 'cat', 'kid'])
assert.deepEqual(PROFILES, ['adler', 'kierkegaard', 'seneca', 'berg'])
for (const p of PROFILES) assert.ok(PROFILE_CARD[p].good.length && PROFILE_CARD[p].bad.length && PROFILE_CARD[p].school, p)
assert.equal(sideLabel('seneca'), 'Side comment · Seneca')
// the profiles may speak longer (the survey cards are about 50 words, up to two questions); the old voices stay at 30 words, one question
assert.deepEqual(commentLimit('berg'), { words: 60, q: 2 })
assert.deepEqual(commentLimit('cat'), { words: 30, q: 1 })
assert.equal(sideLabel('philosopher'), 'Side comment · Philosopher')

const ok = { kind: 'DE' as const, text: 'A talk tomorrow is a question, not an answer yet.', trap: 'reading his mind before he has said anything' }
assert.deepEqual(commentProblems(ok), [])
assert.ok(commentProblems({ ...ok, text: '' }).length) // empty
assert.ok(commentProblems({ ...ok, text: 'word '.repeat(31) }).length) // over 30 words
assert.deepEqual(commentProblems({ ...ok, text: 'word '.repeat(55) }, 'seneca'), []) // a profile: up to 60
assert.ok(commentProblems({ ...ok, text: 'word '.repeat(61) }, 'seneca').length)
assert.deepEqual(commentProblems({ ...ok, text: 'What helped then? Which part could you do again?' }, 'berg'), [])
assert.ok(commentProblems({ ...ok, text: 'What helped then? Which part could you do again?' }, 'kid').length)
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

// your own voice: a name is needed, both fields are tidied to one line and cut to length; it is labelled with its name
assert.equal(cleanCustom({ name: '  ', about: 'kind' }), null)
assert.equal(cleanCustom(null), null)
assert.deepEqual(cleanCustom({ name: ' My\n grandma ', about: undefined }), { name: 'My grandma', about: '' })
const big = cleanCustom({ name: 'n'.repeat(99), about: 'a '.repeat(200) })!
assert.ok(big.name.length <= MAX_NAME && big.about.length <= MAX_ABOUT)
const gran = { name: 'My grandma', about: 'says it straight' }
assert.equal(sideLabel('custom', gran), 'Side comment · My grandma')
assert.equal(personaName('cat'), 'A cat')
assert.ok(customVoice(gran).includes('"My grandma"') && customVoice(gran).includes('says it straight'))
assert.ok(!customVoice({ name: 'Yoda', about: '' }).includes('describe this voice'))
const own = keepCard(draftCard(ok, { persona: 'custom', custom: gran, on: 'b1', fact: 'a1' }, { x: 0, y: 0 }))
assert.deepEqual(own.side?.custom, gran) // a kept card still says whose voice it was
assert.equal(personaName('scientist' as never), 'Scientist') // a retired voice on an older saved map still has a name
console.log('side ok')
