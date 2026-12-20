// friends.ts: at most four friends, adding, swapping and dragging
import assert from 'node:assert/strict'
import { add, drop, isFull, move, swap } from './friends.ts'

const four = ['adler', 'berg', 'seneca', 'james']
assert.deepEqual(add([], 'adler'), ['adler'])
assert.deepEqual(add(['adler'], 'adler'), ['adler'])
assert.equal(isFull(four), true)
assert.deepEqual(add(four, 'winnicott'), four) // the fifth never gets in without a swap

assert.deepEqual(swap(four, 'berg', 'winnicott'), ['adler', 'winnicott', 'seneca', 'james'])
assert.deepEqual(swap(four, 'berg', 'james'), four) // already a friend

assert.deepEqual(move(four, 'adler', 2), ['berg', 'seneca', 'adler', 'james'])
assert.deepEqual(move(four, 'james', 0), ['james', 'adler', 'berg', 'seneca'])
assert.deepEqual(move(['adler', 'berg'], 'adler', 3), ['berg', 'adler']) // an empty place: goes last

assert.deepEqual(drop(four, 'winnicott', { slot: 0 }), ['winnicott', 'berg', 'seneca', 'james'])
assert.deepEqual(drop(['adler'], 'winnicott', { slot: 3 }), ['adler', 'winnicott'])
assert.deepEqual(drop(four, 'adler', { slot: 1 }), ['berg', 'adler', 'seneca', 'james'])
assert.deepEqual(drop(four, 'adler', { person: 'winnicott' }), ['winnicott', 'berg', 'seneca', 'james'])
assert.deepEqual(drop(four, 'winnicott', { person: 'third' }), four) // two people who are not friends: nothing
assert.deepEqual(drop(four, 'adler', null), four)
console.log('v4 friends checks pass')
