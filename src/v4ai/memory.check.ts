// memory.ts: the record keeps only what the user said, drafts keep their ids, and a draft's links find the right card
import assert from 'node:assert/strict'
import { organizerInput, ORGANIZER_SCHEMA } from '../../sandbox/organizer.ts'
import { systemFor, type Card } from '../../sandbox/brain-v4.ts'
import { timeline } from './layout.ts'
import { anchor, applyNotes, keepDrafts, learnLinks, openDrafts, wantsCard, type Draft, type Note, type NoteOp } from './memory.ts'

const op = (id: string, kind: NoteOp['kind'], text: string, said: string, extra: Partial<NoteOp> = {}): NoteOp => ({ op: 'add', id, kind, text, said, from: [], when: 0, ...extra })
const line = (...notes: string[]) => notes.map((note) => ({ what: '', card: '', note }))
const you = (text: string) => ({ who: 'you' as const, text })
const talk = [you('老闆說，明天要談一談。三月才裁過人。'), { who: 'ai' as const, text: '你是不是覺得自己很沒用？' }, you('我覺得下一個就是我')]

// added in one go: ids are ours, links between new notes follow
let notes = applyNotes([], { timeline: line('', ''), notes: [op('new1', 'event', '老闆說明天要談一談', '老闆說明天要談一談', { when: 2 }), op('new2', 'event', '三月裁過人', '三月才裁過人', { when: 1 }), op('new3', 'thought', '下一個就是我', '下一個就是我', { from: ['new1', 'new2'] })] }, talk, 'v1', 't')
assert.deepEqual(notes.map((n) => [n.id, n.from, n.after]), [['n1', [], 'n2'], ['n2', [], 'start'], ['n3', ['n1', 'n2'], '']])

// the AI sometimes writes its own working name in the timeline
const named = { timeline: line('new2', 'new1'), notes: [op('new1', 'event', '老闆說明天要談一談', '老闆說明天要談一談', { when: 2 }), op('new2', 'event', '三月裁過人', '三月才裁過人', { when: 1 })] }
assert.deepEqual(applyNotes([], named, talk, 'v1', 't').map((n) => n.after), ['n2', 'start'])

// the main AI's guess, a made-up quote, an empty quote and anything about self-harm stay out; the same thing is not kept twice
const out = applyNotes(notes, { timeline: [], notes: [op('a', 'thought', '我很沒用', '自己很沒用'), op('b', 'feeling', '害怕', '我很害怕'), op('c', 'feeling', '害怕', ''), op('d', 'thought', '他想死', '下一個就是我'), op('e', 'thought', '下一個就是我。', '下一個就是我')] }, talk, 'v1', 't')
assert.deepEqual(out, notes)
// what is still unclear needs no quote
assert.equal(applyNotes(notes, { timeline: [], notes: [op('a', 'unclear', '三月裁了誰', '')] }, talk, 'v1', 't').length, 4)
// words on a card the user said 好 to count as theirs
const agreed = [...talk, { who: 'ai' as const, text: '', card: { kind: 'feeling' as const, text: '很悶', links_to: [], state: 'yes', placed: 'c9' } }]
assert.equal(applyNotes(notes, { timeline: [], notes: [op('a', 'feeling', '很悶', '很悶')] }, agreed, 'v1', 't').length, 4)

// a correction, and something the user wants gone: links to it go too
// something that happened earlier still, told last: it goes first and the old first one follows it
const earlier = applyNotes(notes, { timeline: line('', 'n2', 'n1'), notes: [op('x', 'event', '去年換過老闆', '去年換過老闆', { when: 1 })] }, [...talk, you('去年換過老闆')], 'v1', 't')
assert.deepEqual(earlier.filter((n) => n.kind === 'event').map((n) => [n.id, n.after]), [['n1', 'n2'], ['n2', 'n4'], ['n4', 'start']])
notes = applyNotes(notes, { timeline: line('n2'), notes: [op('n2', 'event', '四月裁過人', '不是三月是四月', { op: 'change', when: 1 }), op('n1', 'event', '', '忘掉談一談那件事', { op: 'remove' })] }, [...talk, you('不是三月，是四月。忘掉談一談那件事')], 'v1', 't')
assert.deepEqual(notes.map((n) => [n.id, n.text, n.from]), [['n2', '四月裁過人', []], ['n3', '下一個就是我', ['n2']]])

// drafts: a known one keeps its id, a new one never takes a used id, links between them follow
const draft = (id: string, kind: Draft['kind'], text: string, links_to: string[] = [], earlier?: string[]): Draft => ({ id, kind, text, links_to, ...(earlier && { earlier }) })
const raw = (d: Draft, when = 0) => ({ ...d, when })
const placed = (id: string, d: Draft, state: string, card?: string) => ({ who: 'ai' as const, text: '', card: { ...d, draft: id, state, placed: card } })
const d1 = draft('d1', 'event', '老闆說要談一談')
const d2 = draft('d2', 'thought', '下一個就是我', ['d1'])
assert.deepEqual(keepDrafts([d1], { timeline: [], drafts: [raw(d1), raw(draft('new1', 'thought', '下一個就是我', ['d1'])), raw(draft('new2', 'feeling', '悶', ['new1']))] }, [placed('d4', d1, 'no')]).map((d) => [d.id, d.links_to]), [['d1', []], ['d5', ['d1']], ['d6', ['d5']]])

// the event went up as c1: it is no draft any more, and the thought's line finds it
const c1: Card = { id: 'c1', kind: 'event', text: d1.text, links_to: [] }
const said1 = [placed('d1', d1, 'yes', 'c1')]
assert.deepEqual(openDrafts([d1, d2], said1, [c1]).map((d) => [d.id, d.links_to]), [['d2', ['c1']]])
assert.deepEqual(anchor({ ...d2, draft: 'd2' }, said1, [c1]).links_to, ['c1'])
// the thought went up first: the event hangs on it when it follows
const c2: Card = { id: 'c2', kind: 'thought', text: d2.text, links_to: [] }
assert.deepEqual(anchor({ ...d2, draft: 'd2' }, [], []).links_to, [])
assert.deepEqual(anchor({ ...d1, draft: 'd1' }, [placed('d2', d2, 'yes', 'c2')], [c2]).links_to, ['c2'])
// the event went up before the 整理 AI linked it (the demo's boss message): the latest drafts link it, so the thought still finds it
const t2 = draft('d2', 'thought', '下一個就是我')
const later = [draft('d1', 'event', d1.text, ['d2']), t2]
assert.deepEqual(anchor({ ...t2, draft: 'd2' }, said1, [c1], later).links_to, ['c1'])
// ...and after the next 整理 AI run leaves the placed draft out, the message remembers the link
const said1b = learnLinks(said1, later)
assert.deepEqual(said1b[0].card.links_to, ['d2'])
assert.equal(learnLinks(said1b, later), said1b)
assert.deepEqual(anchor({ ...t2, draft: 'd2' }, said1b, [c1], [t2]).links_to, ['c1'])
// the link can come while the card is still waiting for 好
assert.deepEqual(learnLinks([placed('d1', d1, 'open')], later)[0].card.links_to, ['d2'])
// but not when the AI has since given d1 to something else
assert.deepEqual(anchor({ ...t2, draft: 'd2' }, said1, [c1], [draft('d1', 'event', '三月裁員', ['d2']), t2]).links_to, [])
// told last, happened first: whatever order the cards go up in, the map has them in time
const when = [draft('a', 'event', '今天報告卡住'), draft('b', 'event', '昨晚沒練'), draft('c', 'event', '大一被當過')]
const three = keepDrafts([], { timeline: line('', '', ''), drafts: [raw(when[0], 3), raw(when[1], 2), raw(when[2], 1)] }, [])
assert.deepEqual(three.map((d) => d.earlier), [['d2', 'd3'], ['d3'], []])
for (const go of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
  let cards: Card[] = []
  const t: ReturnType<typeof placed>[] = []
  for (const i of go) {
    const d = three[i]
    cards = [...cards, { id: `c${i}`, kind: 'event', text: d.text, ...anchor({ ...d, draft: d.id }, t, cards) }]
    t.push(placed(d.id, d, 'yes', `c${i}`))
  }
  assert.deepEqual(timeline(cards).map((c) => c.id), ['c2', 'c1', 'c0'], go.join())
}
// a draft between two cards that are up already
const mid = keepDrafts([], { timeline: [{ what: '', card: 'c1', note: '' }, ...line(''), { what: '', card: 'c2', note: '' }], drafts: [raw(when[1], 2)] }, [])
assert.equal(anchor({ ...mid[0], draft: mid[0].id }, [], [c1, c2]).after, 'c1')
// turned down: gone, also under a new id; written past without pressing: still there
assert.equal(openDrafts([draft('d9', 'thought', '下一個就是我。')], [placed('d2', d2, 'no')], []).length, 0)
assert.equal(openDrafts([d2], [placed('d2', d2, 'skip')], []).length, 1)

for (const t of ['把這個做成卡片', '幫我加一張卡片', '可以把這句放到地圖上嗎', '那張卡片改成「怕家人失望」', 'make this a card']) assert.ok(wantsCard(t), t)
for (const t of ['老闆說要談一談', '我信用卡刷爆了', '我不知道', '我收到一張生日卡片']) assert.ok(!wantsCard(t), t)

// what the two AIs get to read
const before: Note = { id: 'n8', kind: 'purpose', text: '想弄懂為什麼一直拖', from: [], after: '', visit: 'v0', at: '' }
const sys = systemFor([c1], [], false, [], { drafts: [d2], hint: '他兩次說到負擔', notes: [before, ...notes], visit: 'v1', back: true })
assert.match(sys, /這次聊到的[^]*關鍵念頭｜下一個就是我｜來自：四月裁過人[^]*以前聊過的[^]*想弄懂為什麼一直拖/)
assert.match(sys, /d2｜念頭｜下一個就是我[^]*他兩次說到負擔/)
assert.match(sys, /又見面了/)
assert.doesNotMatch(systemFor([], [], false), /又見面了|undefined/)
// it asks what they want today, and that decides when to offer to stop
assert.match(systemFor([], [], false), /今天聊完想得到什麼[^]*聊到哪裡算夠[^]*他今天想得到什麼？[^]*停下來\n/)
const input = organizerInput({ messages: [{ role: 'user', content: '嗨' }], cards: [c1], loops: [], notes: [before], drafts: [d2], visit: 'v1' })
assert.match(input, /n8｜以前｜今天的目的/)
assert.doesNotMatch(input + sys, /undefined/)
assert.deepEqual(Object.keys(ORGANIZER_SCHEMA.properties), ['timeline', 'notes', 'drafts', 'hint'])

console.log('memory.check ok')
