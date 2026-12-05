// node src/v3/glass.check.ts
import assert from 'node:assert/strict'
import { glassMap } from './glass.ts'

const [w, h, r, bezel] = [200, 120, 18, 16]
const px = glassMap(w, h, r, bezel)
const at = (x: number, y: number) => [...px.slice((y * w + x) * 4, (y * w + x) * 4 + 4)]
assert.equal(px.length, w * h * 4)
assert.deepEqual(at(100, 60), [128, 128, 128, 255]) // the middle is not bent
assert.deepEqual(at(60, 40), [128, 128, 128, 255]) // nor anything deeper than the bezel
assert.ok(at(0, 60)[0] > 128 + 60) // left rim: strongly pulls from the right (inside)
assert.ok(at(w - 1, 60)[0] < 128 - 60) // right rim: pulls from the left
assert.ok(at(100, 0)[1] > 128 + 60) // top rim: pulls from below
assert.ok(at(100, h - 1)[1] < 128 - 60) // bottom rim: pulls from above
assert.equal(at(0, 60)[1], 128) // a side rim does not bend up or down
assert.ok(at(4, 60)[0] < at(0, 60)[0]) // the bend fades going in
console.log('glass ok')
