// node src/v3/side.check.ts
import assert from 'node:assert/strict'
import { challengeProblems, cleanCustom, keptPoints, pointsOf, pointsText, commentLimit, commentProblems, conclusionCard, customVoice, debateProblems, draftCard, keepCard, MAX_ABOUT, MAX_NAME, OLD, PERSONAS, PROFILE_CARD, PROFILES, personaName, sideLabel, softDebate, splitText, tagOf } from './side.ts'
import { demoChallenge, demoDebate } from './demo.ts'

assert.deepEqual(Object.keys(PERSONAS), [...OLD, ...PROFILES]) // v2 / base offer the first four, v3 the four profiles
assert.deepEqual(OLD, ['friend', 'philosopher', 'cat', 'kid'])
assert.deepEqual(PROFILES, ['adler', 'kierkegaard', 'seneca', 'berg', 'frankl', 'rogers', 'beck', 'ellis', 'montaigne', 'zhuangzi', 'camus', 'winnicott']) // twelve since 2026-12-09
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
// one card is enough for a comment (Nicole 2026-12-08): no fact needed
const one = draftCard(ok, { persona: 'adler', on: 'c1' }, { x: 0, y: 0 })
assert.equal(one.side?.fact, undefined)
assert.equal(tagOf(one.side!), 'Side comment · Adler')
// challenge: the voice answers once (agree / push back), then two points (Nicole 2026-12-09): what it agrees with, what it sees differently
const reply = { verdict: 'push' as const, reply: 'I hear you. But that is still his part of tomorrow. What is the part that is yours?', kind: 'DE' as const, agree: 'Tomorrow’s talk matters to you, and that is worth taking seriously.', differ: 'What he will say is his part; how you answer is yours.' }
assert.deepEqual(challengeProblems(reply, 'adler'), [])
assert.ok(challengeProblems({ ...reply, agree: 'What do you think?' }, 'adler').length) // a question in a point
assert.ok(challengeProblems({ ...reply, reply: 'You should just ask him.' }, 'adler').length) // an order
assert.ok(challengeProblems({ ...reply, differ: 'word '.repeat(26) }, 'adler').length) // over 25 words
assert.deepEqual(challengeProblems({ ...reply, differ: 'Your map shows he relies on your billing knowledge, so what you bring and say tomorrow can still matter a great deal.' }, 'adler'), []) // 22 words: fine since 2026-12-09
assert.ok(challengeProblems({ ...reply, verdict: 'maybe' as never }, 'adler').length)
assert.ok(challengeProblems({ ...reply, differ: '' }, 'adler').length) // pushing back needs a point of difference
assert.deepEqual(challengeProblems({ ...reply, verdict: 'agree', differ: '' }, 'adler'), []) // no difference: one point only
for (const you of ['I stayed calm and finished the report', 'He will fire me']) assert.deepEqual(challengeProblems(demoChallenge(you), 'adler'), []) // the demo's answers pass
// points: a voice's answer has two points, or one when it has no difference; a two-voice card has three; picking keeps some
const mv = { persona: 'adler' as const, on: 'c1', trap: '', synth: { with: 'you' as const, turns: [], agree: 'A', differ: 'B' } }
assert.deepEqual(pointsOf(mv), [{ who: 'Adler agrees', text: 'A' }, { who: 'Adler sees it differently', text: 'B' }])
assert.equal(pointsOf({ ...mv, synth: { ...mv.synth, differ: '' } })!.length, 1)
assert.equal(pointsText(keptPoints({ ...mv, synth: { ...mv.synth, pick: [1] } })), 'Adler sees it differently: B')
assert.equal(keptPoints(mv).length, 2) // none picked: all kept
const mt = { persona: 'adler' as const, on: 'c1', trap: '', synth: { with: 'seneca' as const, turns: [], split: { common: 'C', a: 'A', b: 'B' } } }
assert.equal(pointsText(pointsOf(mt)!), 'Both agree: C\nAdler: A\nSeneca: B')
assert.equal(pointsText(keptPoints({ ...mt, synth: { ...mt.synth, pick: [0, 2] } })), 'Both agree: C\nSeneca: B')
assert.equal(pointsOf({ persona: 'adler', on: 'c1', trap: '', synth: { with: 'you', turns: [] } }), null) // an older one-text conclusion
// debate: a point, 3–4 turns taking turns from a, each short; then three points: what both accept, and each one's case where they differ most
const turns = [{ who: 'a' as const, text: 'They keep replaying how he said it.' }, { who: 'b' as const, text: 'The fear needs looking at first.' }, { who: 'a' as const, text: 'Your point about the tight chest convinces me. Name it once, then turn back.' }]
const three = { point: 'Fear first, or tomorrow first?', turns, kind: 'DE' as const, common: 'The fear is loud tonight, and what you bring tomorrow still matters.', a: 'Tonight is for your half: what you bring tomorrow and how you answer.', b: 'Tonight is for one full look at the worst case, before any preparing.' }
assert.deepEqual(debateProblems(three), [])
assert.deepEqual(debateProblems(demoDebate()), []) // the demo's own exchange passes
assert.ok(debateProblems({ ...three, turns: turns.slice(0, 2) }).length) // too few turns
assert.ok(debateProblems({ ...three, turns: [turns[1], turns[0], turns[2]] }).length) // b spoke first
assert.ok(debateProblems({ ...three, point: '' }).includes('empty point'))
assert.ok(debateProblems({ ...three, common: '' }).length) // the common point is always there
assert.ok(debateProblems({ ...three, common: 'Which part do you both accept?' }).length) // no question
assert.ok(debateProblems({ ...three, b: 'Look first.' }).includes('the two positions differ in length'))
assert.ok(debateProblems({ ...three, a: 'Tonight is for your half; looking at fear first is clearly a mistake.' }).includes('a position takes sides'))
// giving in names the point that convinced it (Nicole 2026-12-08)
const bare = debateProblems({ ...three, turns: [turns[0], turns[1], { who: 'a', text: 'Fair. Name it once, then turn back.' }] })
assert.ok(bare.some((p) => p.includes('gives in')) && bare.every(softDebate)) // only a rewrite, never a failed debate
assert.ok(softDebate('advice word in turn 4')) // an advice word between the voices: rewrite, then shown anyway (Nicole 2026-12-09)
assert.ok(!softDebate('advice word in position a')) // in a point for the person it still blocks
assert.ok(!debateProblems({ ...three, turns: [turns[0], turns[1], { who: 'a', text: 'You are right that the fear is loud. Name it once.' }] }).length) // granting a named point; "you" is the other voice
// the card's text, one point a line: what both agree on, then both cases (or the one kept); the common point always stays
const sp = { common: three.common, a: three.a, b: three.b }
assert.equal(splitText(sp, 'Adler', 'Seneca'), `Both agree: ${sp.common}\nAdler: ${sp.a}\nSeneca: ${sp.b}`)
assert.equal(splitText({ ...sp, kept: 'b' }, 'Adler', 'Seneca'), `Both agree: ${sp.common}\nSeneca: ${sp.b}`)
assert.equal(splitText({ ...sp, kept: 'both' }, 'Adler', 'Seneca'), splitText(sp, 'Adler', 'Seneca'))
// an older split card (2026-12-08): no common point, a cue last
assert.equal(splitText({ a: 'x', b: 'y', cue: 'z' }, 'Adler', 'Seneca'), 'Adler: x\nSeneca: y\nz')
// a conclusion card is a draft, says who took part, and keeps the exchange
const synth = conclusionCard('What I bring is mine to choose.', 'DE', { persona: 'adler', on: 'y1', synth: { with: 'you', turns: [{ who: 'Adler', text: 'x' }, { who: 'you', text: 'y' }], verdict: 'push' } }, { x: 1, y: 2 })
assert.ok(synth.side?.draft && synth.side.synth?.turns.length === 2)
assert.equal(tagOf(synth.side!), 'Conclusion · Adler & you')
assert.equal(tagOf({ ...synth.side!, synth: { with: 'seneca', turns: [] } }), 'Conclusion · Adler & Seneca')
assert.equal(keepCard(synth).side?.draft, undefined)
console.log('side ok')
// the picker (Nicole 2026-12-09): the three that fit the card best come first; the AI suggests them, the words on the card are the fallback
import { existsSync } from 'node:fs'
import { DEMO_COMMENTS } from './demo.ts'
import { goodTop, pickerOrder, rankByWords } from './side.ts'
for (const p of PROFILES) {
  assert.ok(existsSync(new URL(`../../public/profiles/${p}.png`, import.meta.url)), `${p}: picture`)
  assert.deepEqual(commentProblems(DEMO_COMMENTS[p], p), [], `${p}: demo comment`)
}
assert.deepEqual(rankByWords("I'm next"), ['seneca', 'beck', 'adler'])
assert.equal(rankByWords('My chest has been tight all evening')[0], 'rogers')
assert.equal(rankByWords('I want it to be perfect for the kids')[0], 'winnicott')
assert.equal(rankByWords('').length, 3) // no words to go on: three still, in the usual order
assert.deepEqual(rankByWords(''), PROFILES.slice(0, 3))
const order = pickerOrder(['camus', 'beck', 'adler'])
assert.deepEqual(order.slice(0, 3), ['camus', 'beck', 'adler'])
assert.equal(order.length, 12)
assert.equal(new Set(order).size, 12)
assert.ok(goodTop(['camus', 'beck', 'adler']))
assert.ok(!goodTop(['camus', 'camus', 'adler'])) // three different ones
assert.ok(!goodTop(['camus', 'beck'])) // three
assert.ok(!goodTop(['camus', 'beck', 'friend'])) // profiles only
console.log('side picker ok')
// a voice's own comment (Nicole 2026-12-09): that voice is never among the three suggested
assert.deepEqual(rankByWords("I'm next"), ['seneca', 'beck', 'adler'])
assert.ok(!rankByWords("I'm next", 'seneca').includes('seneca'))
assert.equal(rankByWords("I'm next", 'seneca').length, 3)
assert.ok(!goodTop(['seneca', 'beck', 'adler'], 'seneca'))
assert.ok(goodTop(['seneca', 'beck', 'adler'], 'rogers'))
console.log('side picker without ok')
