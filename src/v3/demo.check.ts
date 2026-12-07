// node src/v3/demo.check.ts
import assert from 'node:assert/strict'
import { CARDS, DEMO_COMMENTS, DEMO_CUSTOM, DEMO_OUTCOME, NEW, SCRIPT, SIDE, afterNaming, demoLines, demoMade, demoMsgs, demoNewKind, demoSide, demoState } from './demo.ts'
import { trimmed } from './mapchecks.ts'
import { cleanCustom, commentProblems, PERSONAS, type Persona } from './side.ts'
import { candidates, insertNew, walkPlan } from './walk.ts'

// 6–8 turns, the last reply offers the map, every reply has its popup text
assert.ok(SCRIPT.length >= 6 && SCRIPT.length <= 8)
assert.ok(SCRIPT.at(-1)!.propose)
assert.ok(SCRIPT.every((s) => s.why))
// every scripted card is a delete-only trim of the line it comes from
for (const c of CARDS) assert.deepEqual(trimmed(c.text, SCRIPT[c.step].p), [], c.key)
// the feeling is named once (dread or panic); an own word works like a chosen one
assert.deepEqual(SCRIPT.filter((s) => s.options).map((s) => s.options), [['dread', 'panic']])
const named = SCRIPT.findIndex((s) => s.options)
assert.equal(named, 2)
assert.match(afterNaming(SCRIPT[named].ai, ['dread'])!.text, /^Dread\. That’s a hard one/)
assert.match(afterNaming(SCRIPT[named].ai, ['dread'])!.why!.what, /picked “dread”/)
assert.match(afterNaming(SCRIPT[named].ai, ['scared'])!.text, /^Scared\. That’s a hard one/)
assert.equal(afterNaming(SCRIPT[named].ai, ['dread'])!.next, 3)
assert.ok(demoMsgs().some((m) => m.naming && m.text === 'dread'))
// all five labels are collected along the way
const got = new Set(demoMsgs().flatMap((m) => m.why?.got ?? []))
assert.deepEqual([...got].sort(), ['A', 'B', 'C', 'DE', 'NEXT'])
// 14 cards: 6 facts (each with its place in story time 1–6), 3 thoughts, 1 feeling, 3 other ways, 1 next step
assert.equal(CARDS.length, 14)
assert.deepEqual(['A', 'B', 'C', 'DE', 'NEXT'].map((k) => CARDS.filter((c) => c.kind === k).length), [6, 3, 1, 3, 1])
assert.deepEqual(CARDS.filter((c) => c.kind === 'A').map((c) => c.at).sort(), [1, 2, 3, 4, 5, 6])
assert.ok(CARDS.every((c) => (c.kind === 'A') === (c.at !== undefined)))
// the scripted cut follows the messages that were really sent, and carries story time
const made = demoMade(demoMsgs())
assert.equal(made.length, CARDS.length)
assert.deepEqual(made.map((c) => c.at), CARDS.map((c) => c.at))
const cards = made.map((c, i) => ({ id: CARDS[i].key, text: c.text, kind: CARDS[i].kind, from: c.from, at: c.at }))
const lines = demoLines(cards).map((l, i) => ({ id: `e${i}`, ...l }))
const p = walkPlan(cards, lines)
// the walk: the six facts in story time first (March → baby → asks → Anna → the talk → replaying), then the thoughts and the feeling, then back to replaying
assert.deepEqual(p.path, ['A_mar', 'A_baby', 'A_asks', 'A_anna', 'A_talk', 'A_replay', 'B_cost', 'B_case', 'B_next', 'C_chest', 'A_replay'])
assert.equal(p.facts, 6)
// the circle: the talk → I'm next → dread → replaying → back to I'm next
assert.deepEqual(p.circle, ['A_anna', 'A_talk', 'B_next', 'C_chest', 'A_replay'])
assert.deepEqual(lines.find((l) => l.id === p.close), { id: p.close, from: 'A_replay', to: 'B_next' })
assert.deepEqual(p.options.map((o) => o.kind), ['DE', 'NEXT'])
assert.equal(p.options[0].label, 'See “I\'m next” another way')
// closing the circle: level 1 lights "I'm next" and where the circle was entered; "somewhere new" adds a thought that leads back to the same card
assert.deepEqual(candidates(p, lines), ['B_next', 'A_anna'])
assert.equal(demoNewKind(NEW.text), 'B')
assert.equal(demoNewKind('something else'), undefined)
const withNew = insertNew(lines, p, 'B_new', ['n1', 'n2'])
const p2 = walkPlan([...cards, { id: 'B_new', text: NEW.text, kind: NEW.kind, from: undefined, at: undefined }], withNew)
assert.deepEqual(p2.circle, ['A_anna', 'A_talk', 'B_next', 'C_chest', 'A_replay', 'B_new'])
assert.deepEqual(withNew.find((l) => l.id === p2.close), { id: 'n2', from: 'B_new', to: 'B_next', by: 'ai' })
// a card added beside another during the walk: the second thing in the same message (a delete-only trim of it), offered once
for (const [key, text] of Object.entries(SIDE)) assert.deepEqual(trimmed(text, SCRIPT[CARDS.find((c) => c.key === key)!.step].p), [], key)
const talk = CARDS.find((c) => c.key === 'A_talk')!.text
assert.equal(demoSide(talk, []), "He didn't say about what")
assert.equal(demoSide(talk, [{ text: "He didn't say about what" }]), '')
assert.equal(demoSide(CARDS.find((c) => c.key === 'B_next')!.text, []), '')
// the demo menu's jumps: the walk starts at step 0; the summary has the circle cut at "I'm next"
const laid = demoState('laid', { w: 1400, h: 900 })
assert.equal(laid.walk?.step, 0)
assert.equal(laid.cards.length, 14)
const sum = demoState('summary', { w: 1400, h: 900 })
assert.ok(sum.ended)
const cut = sum.edges.find((e) => e.cut)!
assert.equal(sum.cards.find((c) => c.id === cut.to)!.text, "I'm next")
// the summary jump already holds the side comment the presenter invites live (the cat), kept and linked to "I'm next"
const sc = sum.cards.filter((c) => c.side)
assert.equal(sc.length, 1)
assert.equal(sc[0].side!.persona, 'cat')
assert.equal(sc[0].side!.draft, undefined)
assert.ok(sum.edges.some((e) => e.to === sc[0].id && sum.cards.find((c) => c.id === e.from)!.text === "I'm next"))
assert.equal(laid.cards.filter((c) => c.side).length, 0) // the walk starts without it
// the scripted side comments pass the same checks as the AI's
assert.deepEqual(Object.keys(DEMO_COMMENTS), [...Object.keys(PERSONAS), 'custom']) // every ready-made voice, and your own
for (const p of Object.keys(DEMO_COMMENTS)) assert.deepEqual(commentProblems(DEMO_COMMENTS[p as Persona], p), [], p)
assert.deepEqual(cleanCustom(DEMO_CUSTOM), DEMO_CUSTOM) // the offered voice is already tidy and within length
// the check-in's scripted answer: his words, short enough for one card
assert.ok(DEMO_OUTCOME.note.split(/\s+/).length <= 40)
console.log('demo ok')

// the AI report: every scripted reply carries the AI's private notes (what it heard, why it asked)
const ais = demoMsgs().filter((m) => m.role === 'ai')
assert.ok(ais.every((m) => m.notes?.asked_because && m.notes.core))
assert.deepEqual(ais[0].notes!.heard, [{ kind: 'A', text: CARDS[0].text }])
assert.deepEqual(ais.find((m, i) => i > 0 && ais[i - 1].options)!.notes!.heard, [{ kind: 'C', text: 'dread' }])
assert.deepEqual(ais.at(-1)!.notes!.have, { A: true, B: true, C: true, DE: true })
assert.equal(ais.findIndex((m) => m.propose), ais.length - 1)
