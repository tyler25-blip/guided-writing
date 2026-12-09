// acts.ts: the parts of a session and the time each took
import assert from 'node:assert/strict'
import { act, onAct, partsOf, type Act } from './acts.ts'

const got: Act[] = []
onAct((a) => got.push(a))
act('keep', 'Seneca')
act('link')
assert.equal(got.length, 2)
assert.deepEqual({ e: got[0].e, d: got[0].d }, { e: 'keep', d: 'Seneca' })
assert.ok(!('d' in got[1]))

const m = 60000
const acts: Act[] = [
  { at: 0, e: 'chat-start' },
  { at: 6 * m, e: 'map' },
  { at: 10 * m, e: 'walk-end' },
  { at: 12 * m, e: 'keep' },
  { at: 19 * m, e: 'ended' },
  { at: 20 * m, e: 'summary' },
]
assert.deepEqual(partsOf(acts), [
  { part: 'chat-start', min: 6 },
  { part: 'map', min: 4 },
  { part: 'walk-end', min: 9 },
  { part: 'ended', min: 1 },
])
assert.deepEqual(partsOf([]), [])
console.log('acts checks pass')
