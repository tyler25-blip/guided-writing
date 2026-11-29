// node src/v3/history.check.ts
import assert from 'node:assert/strict'
import { file, MAX_KEPT, open, titleOf, type Entry } from './history.ts'

const map = (sid: string, text = `about ${sid}`) => ({ sid, phase: 'chat' as const, msgs: [{ role: 'you' as const, text }], cards: [], edges: [], ended: false })
const empty = { sid: 'e', phase: 'chat' as const, msgs: [], cards: [], edges: [], ended: false }
// filing: newest first, an empty map or the demo is not kept, the same map is not kept twice
let h: Entry[] = []
h = file(h, map('a'), 1)
h = file(h, map('b'), 2)
assert.deepEqual(h.map((e) => e.state.sid), ['b', 'a'])
assert.equal(file(h, empty, 3), h)
assert.equal(file(h, { ...map('d'), demo: true }, 3), h)
h = file(h, map('a', 'about a, later'), 4)
assert.deepEqual(h.map((e) => [e.state.sid, e.at]), [['a', 4], ['b', 2]])
// at most MAX_KEPT
let many: Entry[] = []
for (let i = 0; i < MAX_KEPT + 5; i++) many = file(many, map(`m${i}`), i)
assert.equal(many.length, MAX_KEPT)
assert.equal(many[0].state.sid, `m${MAX_KEPT + 4}`)
// opening one: it leaves the list, the current map goes in
const o = open(h, 'b', map('c'), 5)!
assert.equal(o.state.sid, 'b')
assert.deepEqual(o.list.map((e) => e.state.sid), ['c', 'a'])
assert.equal(open(h, 'nope', map('c'), 5), null)
// a title: their first line
assert.equal(titleOf(map('x', 'Um, so my boss stopped by my desk on his way out tonight and said we need to talk tomorrow.')), 'Um, so my boss stopped by my desk on his way out tonight…')
assert.equal(titleOf(empty), 'Empty map')
console.log('history ok')
