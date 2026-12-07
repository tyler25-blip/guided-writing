// node src/v3/look.check.ts
import assert from 'node:assert/strict'
import { keepLook, lookFrom } from './look.ts'

assert.equal(lookFrom(''), 'v3') // no value: v3 is the default
assert.equal(lookFrom('?demo'), 'v3')
assert.equal(lookFrom('?look=base'), 'base')
assert.equal(lookFrom('?demo&look=v2'), 'v2')
assert.equal(lookFrom('?look=v3&demo'), 'v3')
assert.equal(lookFrom('?look=calm'), 'v3') // unknown value: the default
assert.equal(keepLook('?demo&look=v2'), '?look=v2') // the demo flag goes, the look stays
assert.equal(keepLook('?demo&look=base'), '?look=base')
assert.equal(keepLook('?demo'), '')
console.log('look ok')
