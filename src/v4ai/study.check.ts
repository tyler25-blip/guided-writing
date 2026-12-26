// node src/v4ai/study.check.ts : what is uploaded, and what the back office reads from it
import assert from 'node:assert/strict'
import { figures, lines } from './report.ts'
import { pack } from './saved.ts'

const T = 1_000_000
const you = (at: number, text: string, note?: string) => ({ id: `y${at}`, at: T + at, who: 'you' as const, text, note })
const ai = (at: number, text: string, more = {}) => ({ id: `a${at}`, at: T + at, who: 'ai' as const, text, ...more })
const state = {
  main: [
    { id: 'hello', who: 'ai' as const, text: 'hi' },
    you(0, 'they said layoffs'),
    ai(5_000, 'a card?', { card: { kind: 'event', text: 'layoffs', state: 'yes', placed: 'c1', draft: 'd1', links_to: [] }, dbg: { model: 'm', thinking: 'why', aside: 'SECRET record and drafts' } }),
    you(60_000, 'Yes', '(pressed)'),
    ai(65_000, "Can't reach the AI.", { dbg: { error: 'x' } }),
  ],
  // one line from an earlier map, one from this one
  chats: { adler: [you(-9_000, 'old map'), you(90_000, 'hello Adler')] },
  cards: [{ id: 'c1', kind: 'event' as const, text: 'layoffs', links_to: [], pos: { x: 10, y: 20 } }],
  loops: [], friends: ['adler'], crisis: false, back: false, cost: 0.1, began: T - 1_000,
  acts: [{ at: T + 61_000, e: 'move' }, { at: T + 62_000, e: 'move' }, { at: T + 80_000, e: 'friend', d: 'adler' }],
  drafts: { main: 'SECRET unsent' }, tidy: { cards: [], hint: 'SECRET hint', upto: '' }, notes: ['SECRET note'],
}
const saved = pack(state as never)
assert(!JSON.stringify(saved).includes('SECRET'), 'nothing private is uploaded')
assert.deepEqual(saved.cards[0].pos, { x: 10, y: 20 }, 'dragged positions are kept')
assert.equal(saved.msgs[2].dbg?.thinking, 'why')
assert.deepEqual(saved.chats.adler.map((m) => m.text), ['hello Adler'], 'only what was said on this map')

const f = Object.values(figures(saved)).map(([, v]) => v)
assert.match(f[0], /^1\.5 /) // length
assert.deepEqual(f.slice(1, 4), ['2', '1', '1 / 1']) // typed, replies (a failed one does not count), cards
assert.match(f[4], /^1 /) // first card, when the button was pressed
assert.equal(f[5], '–') // no thought confirmed

const l = lines(saved, (id) => (id === 'adler' ? 'Adler' : id)).map((x) => x.text)
assert.equal(l.length, 5) // wrote, pressed, moved (2 in one line), friend, wrote to Adler
assert(l.some((x) => /2/.test(x) && /Moved|拖動/.test(x)))
assert(l.some((x) => x.includes('Adler') && /friend|好友/.test(x)))
console.log('study.check ok')
