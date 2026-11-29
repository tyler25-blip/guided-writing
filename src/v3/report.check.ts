// node src/v3/report.check.ts
import assert from 'node:assert/strict'
import { demoMsgs } from './demo.ts'
import { cardsLog, offeredAt, rounds } from './report.ts'

const base = { phase: 'chat' as const, cards: [], edges: [], ended: false }
// the demo: 8 scripted lines + the naming word = 9 rounds, the map is offered in the last one
const r = rounds({ ...base, msgs: demoMsgs() })
assert.equal(r.length, 9)
assert.deepEqual(r.map((x) => x.n), [1, 2, 3, 4, 5, 6, 7, 8, 9])
assert.ok(r[3].you[0].naming)
assert.equal(offeredAt(r), r[8])
assert.ok(r.every((x) => x.notes?.asked_because))
// a stub reply has no notes; "talk a bit more" is a round without a message of theirs; nothing offered yet
const s = rounds({ ...base, msgs: [{ role: 'you', text: 'hi' }, { role: 'ai', text: 'stub', propose: true, declined: true }, { role: 'ai', text: 'Of course.' }, { role: 'you', text: 'still typing' }] })
assert.equal(s.length, 2)
assert.equal(s[0].notes, undefined)
assert.ok(s[0].offered && s[0].declined)
assert.deepEqual(s[1].you, [])
assert.equal(offeredAt(rounds({ ...base, msgs: [] })), undefined)
// the latest cards entry of the log
const made = [{ id: 'x', text: 't', kind: 'A', from: 1, why: 'w' }]
assert.equal(cardsLog({ ...base, msgs: [], log: [{ t: 'cards', at: 1, made: [], skipped: [] }, { t: 'stack', at: 2, pairs: [] }, { t: 'cards', at: 3, made, skipped: [] }] })?.made, made)
assert.equal(cardsLog({ ...base, msgs: [] }), undefined)
console.log('report ok')
