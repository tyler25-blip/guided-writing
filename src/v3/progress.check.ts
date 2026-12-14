// node src/v3/progress.check.ts — the chat's progress ring: never goes back, full only when the AI offers the map, one soft line at a time
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EVENTS, FROM, MIN_TURNS, progressOf } from './progress.ts'
import { afterNaming, demoNotes, SCRIPT } from './demo.ts'

// the numbers are the ones the AI is held to
const brain = readFileSync(new URL('./brain.ts', import.meta.url), 'utf8')
for (const [name, n] of [['MIN_TURNS', MIN_TURNS], ['MIN_EVENTS', EVENTS]] as const) assert.match(brain, new RegExp(`const ${name} = ${n}\\b`), name)

type M = Parameters<typeof progressOf>[0][number]
const you: M = { role: 'you' }
const ai = (have: string, events: number, named = false, heard: string[] = [], propose = false): M => ({
  role: 'ai', propose, notes: { have: Object.fromEntries(['A', 'B', 'C', 'DE'].map((k) => [k, have.split(' ').includes(k)])), events, named, heard: heard.map((kind) => ({ kind, text: 'x' })), core: '', stuck: 'other', help: '', ready: false },
})

assert.deepEqual([progressOf([]).pct, progressOf([]).late], [0, false])
// the line follows what the AI's last reply asks for, whatever the ring says
const asks = (kind: string, more: Partial<M> = {}): M => ({ ...ai('A', 1), ...more, notes: { ...ai('A', 1).notes!, asks: kind } })
for (const kind of ['A', 'B', 'C', 'evidence', 'DE', 'NEXT', 'meaning', 'word']) assert.equal(progressOf([you, asks(kind)]).cue, kind)
assert.equal(progressOf([you, asks('B'), you, asks('A')]).cue, 'A')
assert.equal(progressOf([you, asks('B'), you]).cue, 'B') // the next reply is still on its way
assert.equal(progressOf([you, asks('C', { options: ['dread', 'panic'] })]).cue, 'word') // two words on screen
assert.equal(progressOf([you, asks('NEXT', { propose: true })]).cue, 'none') // the map is on offer
// it asks nothing: the line names what is still missing, then nothing in particular
assert.equal(progressOf([you, asks('none')]).cue, 'A')
assert.equal(progressOf([you, { role: 'ai' }]).cue, 'A') // no notes: an older chat, or the AI could not be reached
assert.equal(progressOf([you, asks('something new')]).cue, 'A')
assert.equal(progressOf([you, ai('A', 3)]).cue, 'B')
assert.equal(progressOf([you, ai('A B', 3)]).cue, 'C')
assert.equal(progressOf([you, ai('A B C', 3)]).cue, 'none')
// the line and "Spread it out now" come with the reply to message 6, not before, and stay
const talk = (n: number): M[] => Array.from({ length: n }, () => [you, asks('B')]).flat()
assert.equal(progressOf(talk(FROM - 1)).late, false)
assert.equal(progressOf([...talk(FROM - 1), you]).late, false) // that reply is still on its way
assert.equal(progressOf([...talk(FROM - 1), { role: 'you', naming: true }, asks('A')]).late, false) // a picked word is not a message
assert.equal(progressOf(talk(FROM)).late, true)
assert.equal(progressOf([...talk(FROM), you]).late, true)
assert.ok(FROM < MIN_TURNS) // there is time left to add something before the AI offers the map
// the same kinds in the AI's schema
const kinds = (f: string) => f.match(/const ASKS = (\[[^\]]+\]) as const/)![1]
assert.equal(kinds(brain), kinds(readFileSync(new URL('./progress.ts', import.meta.url), 'utf8')))
// the AI counting lower later does not take anything back
const up = [you, ai('A B C', 3, true)]
assert.ok(progressOf([...up, you, ai('A', 1)]).pct >= progressOf(up).pct)
assert.equal(progressOf([...up, you, ai('A', 1)]).told, 3)
// everything in, not offered: short of full. Offered, also after "talk a bit more": full
const all = [...Array.from({ length: 9 }, () => you), ai('A B C DE', 4, true, ['NEXT'])]
assert.ok(progressOf(all).pct < 1)
assert.equal(progressOf([you, ai('A', 1, false, [], true), you, ai('A', 1)]).pct, 1)
// replies without notes (the AI could not be reached) still move it a little
assert.ok(progressOf([you, { role: 'ai' }]).pct > 0)
// picking a word for the feeling is not one more message
assert.equal(progressOf([you, { role: 'you', naming: true }]).pct, progressOf([you]).pct)

// every line invites them to tell something: no comment on how far they are
const ui = readFileSync(new URL('./Progress.tsx', import.meta.url), 'utf8')
const lines = ui.slice(ui.indexOf('const CUE'), ui.indexOf('function Ring'))
assert.doesNotMatch(lines, /快好了|全貌|攤開|還缺|still need|missing|[Nn]early/)
// one row next to send on a computer, at most two on a phone
const texts = [...lines.matchAll(/t\('([^']+)', '([^']+)'\)/g)]
assert.equal(texts.length, 8)
for (const [, en, zh] of texts) assert.ok(en.length <= 48 && zh.length <= 20, `${en} / ${zh}`)

// the demo story: forward at every reply, full at the last one only
const msgs: M[] = []
let before = 0
SCRIPT.forEach((s, i) => {
  msgs.push(you, { role: 'ai', propose: s.propose, notes: demoNotes(i) })
  if (s.options) msgs.push({ role: 'you', naming: true }, { role: 'ai', notes: afterNaming(s.ai, [s.options[0]])!.notes })
  const now = progressOf(msgs)
  assert.ok(now.pct > before, `step ${i}`)
  assert.equal(now.pct === 1, i === SCRIPT.length - 1, `full at step ${i}`)
  if (process.argv.includes('-v')) console.log(i + 1, Math.round(now.pct * 100) + '%', now.late ? now.cue : '-', JSON.stringify(now.parts))
  before = now.pct
})
console.log('progress ok')
