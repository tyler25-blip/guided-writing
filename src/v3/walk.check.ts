// node src/map/walk.check.ts
import assert from 'node:assert/strict'
import { ask, askOther, candidates, closeGuess, insertNew, rewire, sayCircle, stages, through, walkPlan, walkWhy } from './walk.ts'

type C = Parameters<typeof walkPlan>[0][number]
type E = Parameters<typeof walkPlan>[1][number]
const cards: C[] = [
  { id: 'a1', text: 'nobody asked me', kind: 'A' },
  { id: 'b1', text: 'they don’t like me', kind: 'B' },
  { id: 'c1', text: 'pathetic', kind: 'C', names: ['embarrassed'] },
  { id: 'a2', text: 'I haven’t texted anyone', kind: 'A' },
  { id: 'd1', text: 'Amy planned it last minute', kind: 'DE' },
]
const edges: E[] = [
  { id: 'e1', from: 'a1', to: 'b1' },
  { id: 'e2', from: 'b1', to: 'c1' },
  { id: 'e3', from: 'c1', to: 'a2' },
  { id: 'e4', from: 'a2', to: 'b1' },
  { id: 'e5', from: 'b1', to: 'd1' },
]
const p = walkPlan(cards, edges)
// the circle as it is told; the walk brings out the facts first (a2 comes back for the line from the feeling into it)
assert.deepEqual(p.circle, ['a1', 'b1', 'c1', 'a2'])
assert.equal(p.ring, 1)
assert.deepEqual(p.path, ['a1', 'a2', 'b1', 'c1', 'a2'])
assert.deepEqual(p.links, ['', '', 'e1', 'e2', 'e3'])
assert.equal(p.facts, 2)
assert.equal(p.close, 'e4')
assert.deepEqual(p.options.map((o) => [o.edge, o.kind]), [['e4', 'DE'], ['e3', 'NEXT']])
// said, not asked: the buttons do the checking
assert.equal(ask(cards[0], 0), `It started here: “${cards[0].text}”`)
assert.equal(ask(cards[1], 1), 'Then a thought came: “they don’t like me”')
assert.equal(ask(cards[2], 2), 'And it left you feeling embarrassed.')
assert.equal(ask(cards[3], 3), `And then: “${cards[3].text}”`)
// facts first: the first fact opens the story line, the next ones follow, a fact that comes back is where the line leads
assert.equal(ask(cards[0], 0, p), `First, what happened, in order: “${cards[0].text}”`)
assert.equal(ask(cards[3], 1, p), `Then: “${cards[3].text}”`)
assert.equal(ask(cards[1], 2, p), 'Then a thought came: “they don’t like me”')
assert.equal(ask(cards[3], 4, p), `And that leads to: “${cards[3].text}”`)
assert.equal(askOther('DE', cards[1]), 'The other way you found: “they don’t like me”')
assert.equal(askOther('NEXT', cards[1]), 'And one small step: “they don’t like me”')
// no circle: the chain from the first A
assert.deepEqual(walkPlan(cards, edges.slice(0, 3)).circle, ['a1', 'b1', 'c1', 'a2'])
assert.deepEqual(walkPlan(cards, edges.slice(0, 3)).path, ['a1', 'a2', 'b1', 'c1', 'a2'])
assert.equal(walkPlan(cards, edges.slice(0, 3)).close, undefined)
// the hint ladder: level 1 lights the guess and where it started, never the card they are on
assert.deepEqual(candidates(p, edges), ['b1', 'a1'])
assert.equal(stages(p).pick, stages(p).close + 1)
// they tap where it started instead of the guess: their line replaces the guess, the circle is theirs
const own = rewire(edges, p, 'a1', 'mine')
const p2 = walkPlan(cards, own)
assert.deepEqual(p2.circle, ['a1', 'b1', 'c1', 'a2'])
assert.equal(p2.close, 'mine')
assert.ok(!own.some((e) => e.id === 'e4'))
// they tap the feeling: a smaller circle, and the cards before it stay on the map as the way in
const small = walkPlan(cards, rewire(edges, p, 'c1', 'mine'))
assert.deepEqual(small.circle, ['a1', 'b1', 'c1', 'a2'])
assert.deepEqual(small.links, ['', '', 'e1', 'e2', 'e3'])
assert.equal(small.close, 'mine')
assert.deepEqual(small.options.map((o) => [o.edge, o.kind]), [['e3', 'NEXT']])
// somewhere new: the new thought goes in after the last card, and the guess now starts from it
const cards3 = [...cards, { id: 'b2', text: 'if they cared they would text me', kind: 'B' as const }]
const more = insertNew(edges, p, 'b2', ['n1', 'n2'])
const p3 = walkPlan(cards3, more)
assert.deepEqual(p3.circle, ['a1', 'b1', 'c1', 'a2', 'b2'])
assert.deepEqual(p3.path, ['a1', 'a2', 'b1', 'c1', 'a2', 'b2'])
assert.equal(p3.close, 'n2')
assert.equal(more.find((e) => e.id === 'n2')!.by, 'ai')
assert.equal(more.find((e) => e.id === 'n1')!.by, undefined)
assert.deepEqual(candidates(p3, more), ['b1', 'a1'])
assert.deepEqual(p3.options.map((o) => [o.edge, o.kind]), [['n1', 'DE'], ['n2', 'DE'], ['e3', 'NEXT']])
// they tap where it all started: the dinner is on the circle, but there is nothing to "do differently" about an event that happened to them
assert.deepEqual(p2.options.map((o) => [o.edge, o.kind]), [['e1', 'DE'], ['e3', 'NEXT']])
// the sentence about the circle starts on the circle (the dinner led into it, it is not where the circle "came back" to)
assert.equal(sayCircle(cards[1]), 'Do you see your circle? From “they don’t like me” it goes round and comes back here.')
// the circle through a card they added beside the thought: both lines are theirs (no line is added for them)
const cards4 = [...cards, { id: 's1', text: 'I’m the extra one', kind: 'B' as const }]
const edges4 = [...edges, { id: 'e9', from: 'a1', to: 's1' }]
const via = through(edges4, walkPlan(cards4, edges4), 's1', 'c1', ['v1', 'v2'])
assert.ok(!via.some((e) => e.id === 'e4'))
assert.deepEqual(via.slice(-2), [{ id: 'v1', from: 'a2', to: 's1' }, { id: 'v2', from: 's1', to: 'c1' }])
const p4 = walkPlan(cards4, via)
assert.deepEqual(p4.circle, ['a1', 's1', 'c1', 'a2'])
assert.equal(p4.close, 'v1')
assert.deepEqual(walkPlan(cards4, through(edges4, walkPlan(cards4, edges4), 's1', 'b1', ['v1', 'v2'])).circle, ['a1', 'b1', 'c1', 'a2', 's1']) // or back through the thought itself
// --- facts first, with the new demo story (said in one order, happened in another) ---
type SC = C & { at?: number; from?: number }
const story: SC[] = [
  { id: 'talk', text: 'said we need to talk tomorrow', kind: 'A', from: 0, at: 5 },
  { id: 'next', text: 'I’m next', kind: 'B', from: 1 },
  { id: 'mar', text: 'Four people got laid off in March', kind: 'A', from: 1, at: 1 },
  { id: 'anna', text: 'Anna quit last week', kind: 'A', from: 1, at: 4 },
  { id: 'chest', text: 'My chest has been tight all evening', kind: 'C', names: ['dread'], from: 2 },
  { id: 'replay', text: 'I keep replaying how he said it', kind: 'A', from: 2, at: 6 },
  { id: 'baby', text: 'Two weeks ago I told him about the baby', kind: 'A', from: 3, at: 2 },
  { id: 'cost', text: 'a baby means my insurance costs them more', kind: 'B', from: 3 },
  { id: 'asks', text: 'Lately he keeps asking what I’m working on', kind: 'A', from: 4, at: 3 },
  { id: 'case', text: 'he’s building a case', kind: 'B', from: 4 },
  { id: 'dm', text: 'nobody got a heads-up', kind: 'DE', from: 5 },
  { id: 'nx', text: 'ask him first thing', kind: 'NEXT', from: 7 },
]
const sl: E[] = [['talk', 'next'], ['next', 'chest'], ['chest', 'replay'], ['replay', 'next'], ['mar', 'next'], ['baby', 'cost'], ['asks', 'case'], ['anna', 'talk'], ['next', 'dm'], ['replay', 'nx']].map(([from, to], i) => ({ id: `s${i}`, from, to }))
const sp = walkPlan(story, sl)
// every fact first, in story time (left to right on the spine); then the thoughts on their facts; then the circle, the replaying fact coming back for its line
assert.deepEqual(sp.path, ['mar', 'baby', 'asks', 'anna', 'talk', 'replay', 'cost', 'case', 'next', 'chest', 'replay'])
assert.equal(sp.facts, 6)
assert.deepEqual(sp.links, ['', '', '', '', 's7', '', 's5', 's6', 's0', 's1', 's2'])
assert.deepEqual(sp.also[8], ['s4']) // March → I'm next turns solid with the thought
assert.ok(sp.also.every((a, i) => i === 8 || !a.length))
assert.equal(sp.close, 's3')
assert.deepEqual(sp.circle, ['anna', 'talk', 'next', 'chest', 'replay'])
assert.equal(ask(story[2], 0, sp), 'First, what happened, in order: “Four people got laid off in March”')
assert.equal(ask(story[5], 10, sp), 'And that leads to: “I keep replaying how he said it”')
assert.equal(walkWhy(sp, 0, story)!.what, 'The map starts with what happened, in the order it happened.')
assert.equal(walkWhy(sp, 3, story)!.what, 'Another thing that happened, in its place in time.')
assert.match(walkWhy(sp, 6, story)!.what, /^All that happened is out/)
assert.match(walkWhy(sp, 10, story)!.what, /the feeling → what they did/)
// the circle closes at "I'm next"; both ways to break it are there: see "I'm next" another way, or do something other than replaying
assert.deepEqual(sp.options.map((o) => [o.edge, o.kind, o.label]), [['s3', 'DE', 'See “I’m next” another way'], ['s2', 'NEXT', 'Do something other than “I keep replaying how he said it”']])
assert.deepEqual(candidates(sp, sl), ['next', 'anna'])
assert.equal(stages(sp).close, 11)
// a card added beside one during the walk does not change the walk's steps
assert.deepEqual(walkPlan([...story, { id: 'side', text: 'He didn’t say about what', kind: 'A', beside: 'talk' } as SC], sl).path, sp.path)
console.log('walk ok')

// no circle in the AI's lines: the program guesses the closing line, from the end of the longest chain back to its first thought
{
  const k = [
    { id: 'a1', kind: 'A' as const }, { id: 'a2', kind: 'A' as const }, { id: 'b0', kind: 'B' as const },
    { id: 'b1', kind: 'B' as const }, { id: 'b2', kind: 'B' as const }, { id: 'c1', kind: 'C' as const }, { id: 'n1', kind: 'NEXT' as const },
  ]
  const l = [{ from: 'a1', to: 'b0' }, { from: 'a2', to: 'b1' }, { from: 'b1', to: 'b2' }, { from: 'b2', to: 'c1' }, { from: 'a2', to: 'n1' }]
  assert.deepEqual(closeGuess(k, l), { from: 'c1', to: 'b1' })
  assert.equal(closeGuess(k, [...l, { from: 'c1', to: 'b1' }]), null) // already a circle
  assert.equal(closeGuess(k, [{ from: 'a1', to: 'b0' }]), null) // a single thought: nothing to close
}
console.log('closeGuess checks pass')
