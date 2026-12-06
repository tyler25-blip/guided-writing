// node src/v3/spine.check.ts
import assert from 'node:assert/strict'
import { curve, fitCircle, routes, spine, storyOrder, SX } from './spine.ts'
import { cardSize } from './size.ts'
import type { Kind } from './place.ts'

type C = { id: string; text: string; kind?: Kind; from?: number; at?: number; beside?: string }
type Pt = { x: number; y: number }
const size = (c: C) => cardSize(c.text, c.kind)
const e = (id: string, from: string, to: string) => ({ id, from, to })
const inside = (p: Pt, b: { x: number; y: number; w: number; h: number }) => p.x > b.x + 1 && p.x < b.x + b.w - 1 && p.y > b.y + 1 && p.y < b.y + b.h - 1
const apart = (p: { x: number; y: number; w: number; h: number }, q: typeof p) => p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y

// --- the demo story (src/v3/demo.ts): said in one order, happened in another ---
const story: C[] = [
  { id: 'talk', text: 'my boss stopped by my desk on his way out tonight and said we need to talk tomorrow', kind: 'A', from: 0, at: 5 },
  { id: 'next', text: 'I’m next', kind: 'B', from: 1 },
  { id: 'mar', text: 'Four people got laid off in March', kind: 'A', from: 1, at: 1 },
  { id: 'anna', text: 'Anna quit last week, so I’ve been doing her work too', kind: 'A', from: 1, at: 4 },
  { id: 'chest', text: 'My chest has been tight all evening', kind: 'C', from: 2 },
  { id: 'replay', text: 'I keep replaying how he said it', kind: 'A', from: 2, at: 6 },
  { id: 'baby', text: 'Two weeks ago I told him my wife is having a baby in October', kind: 'A', from: 3, at: 2 },
  { id: 'cost', text: 'a baby means my insurance costs them more', kind: 'B', from: 3 },
  { id: 'asks', text: 'Lately he keeps asking what I’m working on', kind: 'A', from: 4, at: 3 },
  { id: 'case', text: 'he’s building a case', kind: 'B', from: 4 },
  { id: 'dm', text: 'when people were laid off in March, nobody got a heads-up', kind: 'DE', from: 5 },
  { id: 'db', text: 'he did say last month that I’m the only one who knows the billing system', kind: 'DE', from: 5 },
  { id: 'dv', text: '"we need to talk" isn’t a verdict', kind: 'DE', from: 6 },
  { id: 'nx', text: 'ask him first thing what it’s about, and bring a list of what I’ve covered since Anna left', kind: 'NEXT', from: 7 },
]
const sl = [['talk', 'next'], ['next', 'chest'], ['chest', 'replay'], ['replay', 'next'], ['mar', 'next'], ['baby', 'cost'], ['asks', 'case'], ['anna', 'talk'], ['next', 'dm'], ['next', 'db'], ['next', 'dv'], ['replay', 'nx']].map(([a, b], i) => e(`s${i}`, a, b))
const ss = spine(story, sl, size)
const box = (id: string) => ({ ...ss.pos[id], ...size(story.find((c) => c.id === id)!) })
const cx = (id: string) => box(id).x + box(id).w / 2
const cy = (id: string) => box(id).y + box(id).h / 2
for (const c of story) assert.ok(ss.pos[c.id], `no place for ${c.id}`)
// the facts follow `at`, not the order they were said: March → baby → asks → Anna → the talk tonight → replaying, on one centre line
const row = story.filter((c) => ss.side[c.id] === 'spine').sort((a, b) => box(a.id).x - box(b.id).x).map((c) => c.id)
assert.deepEqual(row, ['mar', 'baby', 'asks', 'anna', 'talk', 'replay'])
for (let i = 1; i < row.length; i++) {
  assert.ok(box(row[i - 1]).x + box(row[i - 1]).w + SX <= box(row[i]).x + 0.5, `${row[i - 1]} before ${row[i]}`)
  assert.ok(Math.abs(cy(row[i]) - cy(row[0])) < 0.5)
}
// thoughts and feelings above their fact, in its column; another way below the fact of the thought it answers, side by side; the next step below its fact
assert.equal(ss.side.cost, 'up')
assert.equal(ss.side.case, 'up')
assert.equal(ss.anchor.cost, 'baby')
assert.equal(ss.anchor.case, 'asks')
for (const id of ['cost', 'case']) assert.ok(box(id).y + box(id).h <= box(ss.anchor[id]).y && Math.abs(cx(id) - cx(ss.anchor[id])) < 0.5, `${id} above its fact`)
for (const id of ['dm', 'db', 'dv']) {
  assert.equal(ss.anchor[id], 'talk')
  assert.equal(ss.side[id], 'down')
  assert.ok(box(id).y >= box('talk').y + box('talk').h)
}
assert.ok(box('dm').x < box('db').x && box('db').x < box('dv').x)
assert.ok(Math.abs((box('dm').x + box('dv').x + box('dv').w) / 2 - cx('talk')) < 0.5) // the fan is centred under its fact
assert.equal(ss.side.nx, 'next')
assert.equal(ss.anchor.nx, 'replay')
assert.ok(box('nx').y >= box('replay').y + box('replay').h && Math.abs(cx('nx') - cx('replay')) < 0.5)
// the loop sits on one circle resting on its fact (replaying, on the spine) and bulging above it: I'm next and the chest on the circle, above the spine
assert.ok(ss.ring)
assert.deepEqual(ss.ring!.ids, ['replay', 'next', 'chest'])
for (const id of ss.ring!.ids) {
  const d = Math.hypot(cx(id) - ss.ring!.cx, cy(id) - ss.ring!.cy)
  assert.ok(Math.abs(d - ss.ring!.r) < 0.15 * ss.ring!.r, `${id} on the circle`)
}
for (const id of ['next', 'chest']) {
  assert.equal(ss.side[id], 'ring')
  assert.ok(box(id).y + box(id).h <= box('replay').y, `${id} above the spine`)
}
for (const id of ['s1', 's2', 's3']) assert.ok(ss.loop.has(id), `line ${id} is on the loop`)
// no two cards overlap
for (const i of story)
  for (const j of story) if (i.id < j.id) assert.ok(apart(box(i.id), box(j.id)), `${i.id} overlaps ${j.id}`)

// --- the lines ---
const rc = story.map((c) => ({ ...c, ...box(c.id) }))
const r = routes(rc, sl, { anchor: ss.anchor })
// spine arrows between every pair of neighbours, straight; Anna → the talk is drawn once, as that arrow
assert.deepEqual(r.spine.map((x) => [x.from, x.to]), [['mar', 'baby'], ['baby', 'asks'], ['asks', 'anna'], ['anna', 'talk'], ['talk', 'replay']])
for (const x of r.spine) assert.ok(x.pts.every((p) => Math.abs(p.y - x.pts[0].y) < 0.5), `${x.id} is straight`)
assert.equal(r.spine.find((x) => x.from === 'anna')!.edge, 's7')
assert.equal(r.lines.s7, r.spine.find((x) => x.from === 'anna'))
// the loop's lines are arcs of one circle, each ending exactly on its card's edge
const arcs = ['s1', 's2', 's3'].map((id) => r.lines[id])
for (const a of arcs) assert.ok(a.arc && a.d.includes(' A '), 'loop line is an arc')
const c0 = arcs[0].arc!
for (const a of arcs) assert.ok(Math.abs(a.arc!.cx - c0.cx) < 0.5 && Math.abs(a.arc!.cy - c0.cy) < 0.5 && Math.abs(a.arc!.r - c0.r) < 0.5, 'one circle')
const roundDist = (p: Pt, b: ReturnType<typeof box>, r: number) => {
  const qx = Math.abs(p.x - b.x - b.w / 2) - b.w / 2 + r
  const qy = Math.abs(p.y - b.y - b.h / 2) - b.h / 2 + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}
const onEdgeOf = (p: Pt, b: ReturnType<typeof box>) => (Math.abs(p.x - b.x) < 0.5 || Math.abs(p.x - b.x - b.w) < 0.5) && p.y >= b.y - 0.5 && p.y <= b.y + b.h + 0.5 || (Math.abs(p.y - b.y) < 0.5 || Math.abs(p.y - b.y - b.h) < 0.5) && p.x >= b.x - 0.5 && p.x <= b.x + b.w + 0.5
for (const x of sl) {
  const l = r.lines[x.id]
  assert.ok(l, `line ${x.id}`)
  // every line starts and ends on a card edge (another way branches from its fact's bottom edge), and no sampled point lies inside another card
  // (a loop arc follows its circle all the way and stops on the card's rounded outline, so near a corner it ends on the rounding)
  const rr = story.find((c) => c.id === x.to)!.kind === 'A' ? 16 : 12
  assert.ok(l.arc ? Math.abs(roundDist(l.pts.at(-1)!, box(x.to), rr)) < 0.5 : onEdgeOf(l.pts.at(-1)!, box(x.to)), `${x.id} ends on the edge of ${x.to}`)
  const ends = [x.from, x.to, ...(story.find((c) => c.id === x.to)!.kind === 'DE' ? [ss.anchor[x.to]] : [])]
  for (const c of story) if (!ends.includes(c.id)) assert.ok(l.pts.every((p) => !inside(p, box(c.id))), `line ${x.id} runs through ${c.id}`)
}
// every arrow but the loop's arcs lands square: its last stretch (longer than the arrowhead) runs straight in, at right angles to the
// card edge it ends on, and it lands clear of the card's rounded corners
const RAD = 16
for (const x of sl) {
  const l = r.lines[x.id]
  if (l.arc) continue
  const b = box(x.to)
  const p = l.pts.at(-1)!
  const across = Math.abs(p.y - b.y) < 0.5 || Math.abs(p.y - b.y - b.h) < 0.5 // on the top or bottom edge
  // walk back from the tip while the line stays on the square-on line through it
  let len = 0
  for (let i = l.pts.length - 2; i >= 0; i--) {
    const q = l.pts[i]
    if (across ? Math.abs(q.x - p.x) > 0.01 : Math.abs(q.y - p.y) > 0.01) break
    len = Math.hypot(p.x - q.x, p.y - q.y)
  }
  assert.ok(len >= 10, `${x.id} ends with a straight stretch, square to ${x.to}'s edge (${len.toFixed(1)})`)
  assert.ok(across ? p.x >= b.x + RAD && p.x <= b.x + b.w - RAD : p.y >= b.y + RAD && p.y <= b.y + b.h - RAD, `${x.id} lands clear of ${x.to}'s corners`)
}
// another way branches from the fact of its column, never through it
for (const id of ['s8', 's9', 's10']) assert.ok(Math.abs(r.lines[id].pts[0].y - (box('talk').y + box('talk').h)) < 0.5, `${id} branches from the talk's bottom`)
// ends that share a card edge are spread along it: the three branches leave the talk's bottom at three different points
assert.equal(new Set(['s8', 's9', 's10'].map((id) => Math.round(r.lines[id].pts[0].x))).size, 3)
// fitCircle: points on a circle are found again; points far off one are not
assert.ok(fitCircle([{ x: 10, y: 0 }, { x: 0, y: 10 }, { x: -10, y: 0 }, { x: 0, y: -10 }])!.r - 10 < 1e-6)
assert.equal(fitCircle([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }, { x: 50, y: 50 }]), null)

// --- the old demo story: no story time, so the facts follow the order said; its loop rests on the second fact ---
const old: C[] = [
  { id: 'c1', text: 'I just feel kind of pathetic tonight', kind: 'C', from: 0 },
  { id: 'a1', text: 'my friends all had dinner together on Saturday, and nobody asked me', kind: 'A', from: 1 },
  { id: 'b1', text: 'they don’t actually like me that much', kind: 'B', from: 2 },
  { id: 'a2', text: 'I just haven’t texted anyone all week', kind: 'A', from: 4 },
  { id: 'd1', text: 'Amy planned it last minute, and I’d told everyone I was busy that week', kind: 'DE', from: 5 },
  { id: 'n1', text: 'Text Mia and ask if she wants to get food on Thursday', kind: 'NEXT', from: 7 },
]
const ol = [e('1', 'a1', 'b1'), e('2', 'b1', 'c1'), e('3', 'c1', 'a2'), e('4', 'a2', 'b1'), e('5', 'b1', 'd1'), e('8', 'a2', 'n1')]
const os = spine(old, ol, size)
const ob = (id: string) => ({ ...os.pos[id], ...size(old.find((c) => c.id === id)!) })
assert.ok(ob('a1').x + ob('a1').w + SX <= ob('a2').x + 0.5)
assert.deepEqual(os.ring!.ids, ['a2', 'b1', 'c1'])
for (const i of old) for (const j of old) if (i.id < j.id) assert.ok(apart(ob(i.id), ob(j.id)), `${i.id} overlaps ${j.id}`)
const orr = routes(old.map((c) => ({ ...c, ...ob(c.id) })), ol, { anchor: os.anchor })
for (const x of ol) for (const c of old) if (c.id !== x.from && c.id !== x.to && c.id !== os.anchor[x.to]) assert.ok(orr.lines[x.id].pts.every((p) => !inside(p, ob(c.id))), `old: line ${x.id} runs through ${c.id}`)
// chain order above a fact without a loop: fact → thought → feeling reads bottom to top
const chain: C[] = [{ id: 'f', text: 'it happened', kind: 'A', from: 0 }, { id: 'feel', text: 'hurt', kind: 'C', from: 1 }, { id: 'th', text: 'they hate me', kind: 'B', from: 2 }]
const cs = spine(chain, [e('x', 'f', 'th'), e('y', 'th', 'feel')], size)
assert.ok(cs.pos.feel.y < cs.pos.th.y && cs.pos.th.y < cs.pos.f.y && cs.side.th === 'up' && cs.side.feel === 'up')

// --- story time ---
const said = story.map(({ at: _at, ...c }) => c)
assert.deepEqual(storyOrder(said.filter((c) => c.kind === 'A')).map((c) => c.id), ['talk', 'mar', 'anna', 'replay', 'baby', 'asks'])
assert.deepEqual(storyOrder([{ id: 'x', text: 'x', kind: 'A' }, { id: 'y', text: 'y', kind: 'A' }]).map((c) => c.id), ['x', 'y'])
// a fact without `at` (added by hand later) goes last; one added beside a fact goes right after that fact
const mixed = [...story.filter((c) => c.kind === 'A'), { id: 'late', text: 'late', kind: 'A' as const, from: 9 }, { id: 'side', text: 'He didn’t say about what', kind: 'A' as const, beside: 'talk' }]
assert.deepEqual(storyOrder(mixed).map((c) => c.id), ['mar', 'baby', 'asks', 'anna', 'talk', 'side', 'replay', 'late'])
// no facts at all: still a place for everyone, in one row
const none = spine([{ id: 'x', text: 'hurt', kind: 'C' }, { id: 'y', text: 'they hate me', kind: 'B' }], [], size)
assert.ok(none.pos.x && none.pos.y && none.pos.x.x < none.pos.y.x)
// --- untangle (the looks): no line runs along or across another, away from the cards they meet at; still through no card ---
const touching = (rs: { pts: Pt[] }[]) => {
  const fill = (pts: Pt[]) => pts.flatMap((p, i) => {
    if (!i) return [p]
    const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p.x - q.x, p.y - q.y) / 4))
    return Array.from({ length: n }, (_, k) => ({ x: q.x + ((p.x - q.x) * (k + 1)) / n, y: q.y + ((p.y - q.y) * (k + 1)) / n }))
  })
  const dense = rs.map((x) => fill(x.pts))
  let n = 0
  for (let i = 0; i < dense.length; i++)
    for (let j = 0; j < dense.length; j++) {
      if (i === j) continue
      const [a, b] = [dense[i], dense[j]]
      const ends = [a[0], a[a.length - 1], b[0], b[b.length - 1]]
      if (a.some((p) => !ends.some((e) => Math.hypot(p.x - e.x, p.y - e.y) < 26) && b.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 5))) n++
    }
  return n / 2
}
const all = (x: typeof r) => [...new Set([...Object.values(x.lines), ...x.spine])]
const ru = routes(rc, sl, { anchor: ss.anchor, untangle: true })
assert.equal(touching(all(ru)), 0, 'untangled lines keep off each other')
for (const x of sl) for (const c of story) if (c.id !== x.from && c.id !== x.to && c.id !== ss.anchor[x.to]) assert.ok(ru.lines[x.id].pts.every((p) => !inside(p, box(c.id))), `untangled: line ${x.id} runs through ${c.id}`)
// the base look keeps its old lines, which do touch here (the long rails along the spine cross the thoughts' stems)
assert.ok(touching(all(r)) > 0, 'base lines unchanged')

// curve: from the bottom of the upper card to the top of the lower one
const d = curve({ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 200, w: 100, h: 50 })
assert.ok(d.startsWith('M 50 50 ') && d.endsWith(' 50 200'), d)
console.log('spine ok')
