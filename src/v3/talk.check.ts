// node src/v3/talk.check.ts — talking with a voice in the small window (Nicole 2026-12-14)
import assert from 'node:assert/strict'
import { trimmed } from './mapchecks.ts'
import { keptPoints, pointsOf, pointsText, type SideMeta } from './side.ts'
import { wordCount } from './lang.ts'
import { DEMO_TALK, demoSumUp, demoTalk } from './demo.ts'
import { CHAT_ZH, SUM_ZH } from './demo.zh.ts'
import { canDebate, canSum, inProgress, mineOf, quoteOf, SAID_WORDS, softSum, softTalk, sumProblems, talkProblems, unanswered, windowAt, WIN } from './talk.ts'

const you = (text: string) => ({ who: 'you', text })
const ad = (text: string) => ({ who: 'Adler', text })

// one reply: short, at most one question, no orders; the same thing twice is sent back
assert.deepEqual(talkProblems('That decision is in his hands. What is in yours tonight?', []), [])
assert.deepEqual(talkProblems('word '.repeat(40), []), [])
assert.ok(talkProblems('word '.repeat(60), []).every(softTalk)) // too long: rewritten, then shown anyway
assert.ok(talkProblems('What now? And then?', []).length)
assert.ok(talkProblems('You should just ask him.', []).some((p) => !softTalk(p))) // an order never gets through
assert.ok(talkProblems('This is a trauma.', []).some((p) => !softTalk(p)))
assert.ok(talkProblems('', []).some((p) => !softTalk(p)))
assert.ok(talkProblems('You are right that it is his call.', []).every(softTalk)) // granting a point is not judging them
assert.ok(talkProblems('你說得對，決定在他手上。', []).every(softTalk))
assert.ok(talkProblems('That decision is in his hands, not in yours tonight.', ['That decision is in his hands, not yours tonight.']).some((p) => /repeats/.test(p)))
assert.ok(talkProblems('那個決定在他手上，不在你手上。', ['那個決定在他手上，不是在你手上。']).some((p) => /repeats/.test(p)))
assert.deepEqual(talkProblems('What would one quiet hour look like?', ['That decision is in his hands, not yours tonight.']), [])

// summing up: their own words, what the voice agrees with, what it sees differently (only when it does)
const mine = ['But whether I keep my job is his decision', 'No, but I cannot stop']
const sum = { said: 'whether I keep my job is his decision', agree: 'That decision really is in his hands.', differ: 'How tonight goes is still yours.', kind: 'DE' as const }
assert.deepEqual(sumProblems(sum, mine), [])
assert.deepEqual(sumProblems({ ...sum, differ: '' }, mine), [])
assert.ok(sumProblems({ ...sum, said: 'my boss decides everything' }, mine).length) // not their words
assert.ok(sumProblems({ ...sum, said: 'my boss decides everything' }, mine).every(softSum)) // the program quotes them itself then
assert.ok(sumProblems({ ...sum, agree: '' }, mine).some((p) => !softSum(p)))
assert.ok(sumProblems({ ...sum, agree: 'What do you think?' }, mine).length)
assert.ok(sumProblems({ ...sum, differ: 'You must rest tonight.' }, mine).some((p) => !softSum(p)))

// the program's own quote: the last thing they said that says something, cut at a sentence end, always their words
assert.equal(quoteOf(mine), mine[1])
assert.equal(quoteOf(['他決定我的工作保不保得住', '嗯']), '他決定我的工作保不保得住')
assert.equal(quoteOf(['嗯']), '嗯')
const long = 'I keep replaying how he said it. Then I think about March and the layoffs and I cannot get to sleep because it all comes back every single night.'
assert.equal(quoteOf([long]), 'I keep replaying how he said it.')
for (const m of [long, 'word '.repeat(50).trim(), '我一直想到三月的裁員然後就睡不著而且每天晚上都會再來一次所以我現在很怕明天到底會發生什麼事情也不知道該找誰說', mine[0]]) {
  assert.ok(wordCount(quoteOf([m])) <= SAID_WORDS, m)
  assert.deepEqual(trimmed(quoteOf([m]), m), [], m)
}

// where a conversation stands
assert.equal(inProgress(undefined), false)
assert.equal(inProgress({ turns: [], draft: 'half a sent' }), false) // only typed, never sent
const t2 = { turns: [you('a'), ad('b')] }
assert.equal(inProgress(t2), true)
assert.equal(canSum(t2), true)
assert.equal(canSum({ turns: [you('a')] }), false) // the voice has not answered yet
assert.equal(unanswered({ turns: [you('a')] }), true)
assert.equal(inProgress({ ...t2, done: 2 }), false) // summed up: the conclusion card stands for it
assert.equal(canSum({ ...t2, done: 2 }), false)
assert.equal(inProgress({ turns: [...t2.turns, you('c')], done: 2 }), true) // talked on
assert.deepEqual(mineOf({ turns: [...t2.turns, you('c')] }), ['a', 'c'])

// two voices can debate only when both commented on the same card
const v = (persona: string, on: string, more: Partial<SideMeta> = {}) => ({ side: { persona, on, trap: '', ...more } as SideMeta })
assert.ok(canDebate(v('adler', 'b1'), v('seneca', 'b1')))
assert.ok(!canDebate(v('adler', 'b1'), v('seneca', 'b2')))
assert.ok(!canDebate(v('adler', 'b1'), v('seneca', 'adlers-card'))) // a comment on a comment
assert.ok(!canDebate(v('adler', 'b1'), v('adler', 'b1'))) // never with itself
assert.ok(canDebate(v('custom', 'b1', { custom: { name: 'Gran', about: '' } }), v('custom', 'b1', { custom: { name: 'Mia', about: '' } })))
assert.ok(!canDebate(v('adler', 'b1'), {}))
assert.ok(!canDebate(v('adler', 'b1'), v('adler', 'b1', { synth: { with: 'you', turns: [] } })))

// the conclusion card: "You said" first and always kept; the voice's points can be picked
const m: SideMeta = { persona: 'adler', on: 'v1', trap: '', synth: { with: 'you', turns: [], said: 'X', agree: 'A', differ: 'B' } }
assert.deepEqual(pointsOf(m)!.map((p) => p.text), ['X', 'A', 'B'])
assert.equal(pointsText(keptPoints({ ...m, synth: { ...m.synth!, pick: [2] } })), 'You said: X\nAdler sees it differently: B')
assert.equal(keptPoints(m).length, 3)

// where the window opens: at the spot that was clicked, inside the board, never over the voice's card
const board = { w: 1200, h: 800 }
const over = (a: { x: number; y: number }, b: { x: number; y: number; w: number; h: number }, h = 400) => a.x < b.x + b.w && a.x + WIN.w > b.x && a.y < b.y + b.h && a.y + h > b.y
assert.deepEqual(windowAt({ x: 600, y: 200 }, 400, { x: 100, y: 100, w: 260, h: 200 }, board), { x: 600, y: 200 })
for (const at of [{ x: 1190, y: 790 }, { x: -50, y: -50 }, { x: 300, y: 150 }, { x: 500, y: 795 }, { x: 5000, y: 5000 }]) {
  const c = { x: 420, y: 250, w: 260, h: 200 }
  const p = windowAt(at, 400, c, board)
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + WIN.w <= board.w && p.y + 400 <= board.h, JSON.stringify([at, p]))
  assert.ok(!over(p, c), JSON.stringify([at, p]))
}

// the demo's talk passes the same checks, in both languages
for (const s of [...DEMO_TALK, ...CHAT_ZH]) assert.deepEqual(talkProblems(s.ai, []), [], s.ai)
assert.deepEqual(talkProblems(demoTalk(9), []), [])
assert.deepEqual(sumProblems(demoSumUp(DEMO_TALK.map((s) => s.you)), DEMO_TALK.map((s) => s.you)), [])
assert.deepEqual(sumProblems({ ...SUM_ZH, said: quoteOf([CHAT_ZH[0].you]) }, [CHAT_ZH[0].you]), [])
console.log('talk ok')
