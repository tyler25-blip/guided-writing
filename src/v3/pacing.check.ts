// node src/v3/pacing.check.ts — the chat's map offer waits (8+ of their messages, named feeling, an invitation answered); side comments say why they were dropped
import assert from 'node:assert/strict'
import { mapRoute } from './brain.ts'

// a fake client that always answers with the same JSON
const fake = (out: unknown) => ({ messages: { create: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(out) }] }) } }) as never
const full = { have: { A: true, B: true, C: true, DE: true }, events: 3, named: true, deAsked: 1, core: 'c', stuck: 'other', help: 'h', ready: true, heard: [], asked_because: 'all in' }
const reply = (notes: typeof full) => ({ notes, reply: 'That sounds heavy to carry. Shall we spread it out?'.replace('?', '.'), options: [], propose: true, risk: false })
const chat = (n: number) => Array.from({ length: n }, (_, i) => [{ role: 'you', text: `line ${i} about my week` }, { role: 'ai', text: `reply ${i} here` }]).flat().slice(0, -1)

// their 4th message: too early, the offer is taken back but the reply stays
const r4 = (await mapRoute(fake(reply(full)), 'm', 'reply', { msgs: chat(4) })) as { propose: boolean; reply: string }
assert.equal(r4.propose, false)
assert.ok(r4.reply)
// their 8th message with everything in: offered
assert.equal(((await mapRoute(fake(reply(full)), 'm', 'reply', { msgs: chat(8) })) as { propose: boolean }).propose, true)
// their 8th message, feeling not named yet: not offered
assert.equal(((await mapRoute(fake(reply({ ...full, named: false })), 'm', 'reply', { msgs: chat(8) })) as { propose: boolean }).propose, false)
// their 8th message, only two things that happened: not offered (Nicole 2026-12-09: the story line needs three)
assert.equal(((await mapRoute(fake(reply({ ...full, events: 2 })), 'm', 'reply', { msgs: chat(8) })) as { propose: boolean }).propose, false)
// their 12th message: offered even with material missing
assert.equal(((await mapRoute(fake(reply({ ...full, named: false, deAsked: 0 })), 'm', 'reply', { msgs: chat(12) })) as { propose: boolean }).propose, true)
// a reply that keeps judging still falls back (null → the page's stub)
assert.equal(await mapRoute(fake({ ...reply(full), propose: false, reply: 'Well done, you are overreacting.' }), 'm', 'reply', { msgs: chat(3) }), null)

// side comments: a long one gets through, an order is dropped with its reason
const ask = { persona: 'friend', thought: { text: "I'm really tired", kind: 'C' }, fact: { text: 'he showed a poker face' }, cards: [] }
const long = 'Of course you are tired after explaining yourself again and again while he only went quiet and then asked about breaking up, which is a lot to carry in one evening.'
assert.equal(((await mapRoute(fake({ kind: 'DE', text: long, trap: 'reading his silence as a no' }), 'm', 'comment', ask)) as { text: string }).text, long)
const no = (await mapRoute(fake({ kind: 'NEXT', text: 'You must tell him how tired you are.', trap: 'taking his silence as an answer' }), 'm', 'comment', ask)) as { failed: string[] }
assert.ok(no.failed.some((x) => /advice/.test(x)))
// the new voices: a cat, a schoolkid, and one the person describes (a name is needed; an unknown persona gets nothing)
const fine = { kind: 'DE', text: 'Nothing in this room has changed tonight.', trap: 'living tomorrow before it comes' }
for (const persona of ['cat', 'kid']) assert.equal(((await mapRoute(fake(fine), 'm', 'comment', { ...ask, persona })) as { text: string }).text, fine.text, persona)
assert.equal(((await mapRoute(fake(fine), 'm', 'comment', { ...ask, persona: 'custom', custom: { name: 'My grandma', about: 'kind' } })) as { text: string }).text, fine.text)
assert.equal(await mapRoute(fake(fine), 'm', 'comment', { ...ask, persona: 'custom', custom: { name: ' ', about: 'kind' } }), null)
assert.equal(await mapRoute(fake(fine), 'm', 'comment', { ...ask, persona: 'toString' }), null)
console.log('pacing ok')
