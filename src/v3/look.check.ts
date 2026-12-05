// node src/v3/look.check.ts
import assert from 'node:assert/strict'
import { keepLook, lookFrom } from './look.ts'

assert.equal(lookFrom(''), 'base')
assert.equal(lookFrom('?demo'), 'base')
assert.equal(lookFrom('?demo&look=v2'), 'v2')
assert.equal(lookFrom('?look=v3&demo'), 'v3')
assert.equal(lookFrom('?look=calm'), 'base') // unknown value: the live look
assert.equal(keepLook('?demo&look=v3'), '?look=v3') // the demo flag goes, the look stays
assert.equal(keepLook('?demo'), '')
console.log('look ok')
