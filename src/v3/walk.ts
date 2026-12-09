// The guided map (v3): the facts come out first, in story time along the spine, then the thoughts and feelings one at a time;
// the person confirms each line, sees the circle close,
// and picks where to break it. Plain code: the order, the questions and the options all come from the cards and lines.
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import { storyOrder } from './spine.ts'

// what the presenter's popup says: what just happened, which mechanism it is, what the AI did and did not do; got = the labels collected by now
export type Why = { what: string; mech: string; ai: string; got?: Kind[] }

type C = { id: string; text: string; kind?: Kind; names?: string[]; from?: number; at?: number; beside?: string }
type E = { id: string; from: string; to: string }
import { t } from './lang.ts'
export type Option = { edge: string; kind: 'DE' | 'NEXT'; label: string }
// The walk brings out every fact first, along the spine in story time, then the thoughts and feelings (each on the line it came from),
// then the rest of the circle, so the person can close it.
//   path: the cards in the order they appear (a fact on the circle can come back once: the step that confirms the line into it);
//   links[i]: the line into path[i] that step confirms ('' = none); also[i]: other lines that step confirms (both cards now out);
//   facts: how many of the first steps are facts; circle / ring: the circle as it is told (the way in, then the ring from index `ring`);
//   close: the line that closes the circle
export type Plan = { path: string[]; links: string[]; also: string[][]; facts: number; circle: string[]; ring: number; close?: string; options: Option[] }

export function walkPlan(cards: C[], edges: E[]): Plan {
  const c = circlePlan(cards, edges)
  const walkable = cards.filter((x) => x.kind !== 'DE' && x.kind !== 'NEXT' && (!x.beside || c.path.includes(x.id))) // a card added beside another comes out with it
  const facts = storyOrder(walkable.filter((x) => x.kind === 'A'))
  const path: string[] = []
  const links: string[] = []
  const placed = new Set<string>()
  const used = new Set<string>()
  const put = (id: string, link = edges.find((e) => e.to === id && placed.has(e.from))?.id ?? '') => {
    path.push(id)
    links.push(link)
    placed.add(id)
    if (link) used.add(link)
  }
  for (const f of facts) put(f.id)
  // thoughts and feelings off the circle: under the fact they hang from, left to right
  const factAt = (id: string) => Math.min(...edges.filter((e) => e.to === id && placed.has(e.from)).map((e) => path.indexOf(e.from)), Infinity)
  const off = walkable.filter((x) => x.kind !== 'A' && !c.path.includes(x.id))
  for (const x of off.map((x, i) => ({ x, i, k: factAt(x.id) })).sort((a, b) => a.k - b.k || a.i - b.i)) put(x.x.id)
  // the circle as it is told; a fact already out comes back once, for the line into it
  c.path.forEach((id, i) => {
    const link = c.links[i]
    const from = edges.find((e) => e.id === link)?.from
    if (!placed.has(id)) put(id, link && from && placed.has(from) ? link : undefined)
    else if (link && !used.has(link) && from && placed.has(from)) put(id, link)
  })
  for (const x of walkable) if (!placed.has(x.id)) put(x.id) // anything else left over
  // the other lines between cards that are out: confirmed on the step that brings out their second card
  const linked = new Set(links.filter(Boolean))
  const done = new Set<string>()
  const also = path.map((id, i) => {
    const out = new Set(path.slice(0, i + 1))
    const ids = edges.filter((e) => (e.from === id || e.to === id) && out.has(e.from) && out.has(e.to) && !linked.has(e.id) && e.id !== c.close && !done.has(e.id)).map((e) => e.id)
    ids.forEach((x) => done.add(x))
    return ids
  })
  return { path, links, also, facts: facts.length, circle: c.path, ring: c.ring, close: c.close, options: c.options }
}

// the circle and its way in (the order the circle is told in, and where it could break)
function circlePlan(cards: C[], edges: E[]): { path: string[]; links: string[]; ring: number; close?: string; options: Option[] } {
  const by = new Map(cards.map((c) => [c.id, c]))
  const kind = (id: string) => by.get(id)?.kind
  const cyc = loops(edges)[0]
  if (!cyc) {
    // no circle: follow the lines from the first A (A → B → C …) as far as they go
    const start = storyOrder(cards.filter((c) => c.kind === 'A'))[0] ?? cards[0]
    if (!start) return { path: [], links: [], ring: 0, options: [] }
    const path = [start.id]
    const links = ['']
    const chain = (x: E) => ['A', 'B', 'C'].includes(kind(x.to) ?? '') // the walk only follows the circle's kinds, never into DE / Next step
    for (let e = edges.find((x) => x.from === start.id && chain(x)); e && !path.includes(e.to); e = edges.find((x) => x.from === path.at(-1) && chain(x))) path.push(e.to), links.push(e.id)
    return { path, links, ring: 0, options: [] }
  }
  const ring = edges.filter((e) => cyc.includes(e.id))
  const onRing = new Set(ring.map((e) => e.from))
  // the way in: a line from outside the circle, from what happened if there is one
  const ins = edges.filter((e) => onRing.has(e.to) && !onRing.has(e.from))
  const entry = ins.find((e) => kind(e.from) === 'A') ?? ins[0]
  const first = entry?.to ?? ring.find((e) => kind(e.from) === 'A')?.from ?? ring[0].from
  // the way in can be longer than one card (when the person closed the circle further along than the first thought): walk it back
  const lead: string[] = entry ? [entry.from] : []
  const leadLinks: string[] = entry ? [entry.id] : []
  for (let e = entry && edges.find((x) => x.to === lead[0] && !onRing.has(x.from) && ['A', 'B', 'C'].includes(kind(x.from) ?? '')); e && !lead.includes(e.from); e = edges.find((x) => x.to === lead[0] && !onRing.has(x.from) && !lead.includes(x.from) && ['A', 'B', 'C'].includes(kind(x.from) ?? ''))) {
    lead.unshift(e.from)
    leadLinks.unshift(e.id)
  }
  const path = [...lead, first]
  const links = ['', ...leadLinks]
  let close: string | undefined
  for (let at = first; ; ) {
    const e = ring.find((x) => x.from === at)!
    if (e.to === first || path.includes(e.to)) {
      close = e.id
      break
    }
    path.push(e.to)
    links.push(e.id)
    at = e.to
  }
  // where the circle could stop: a line into a thought → see it another way; a line at something they did → a next step
  const options: Option[] = []
  const used = new Set<string>()
  for (const e of [...links.slice(lead.length + 1), close!].map((id) => ring.find((x) => x.id === id)!)) {
    const [a, b] = [by.get(e.from)!, by.get(e.to)!]
    if (b.kind === 'B' && !used.has(b.id)) options.push({ edge: e.id, kind: 'DE', label: t(`See “${b.text}” another way`, `換個方式看「${b.text}」`) }), used.add(b.id)
    const what = b.kind === 'A' ? b : a.kind === 'A' ? a : null
    const act = what && what.id !== path[0] ? what : null // the event it all started with happened to them: nothing to do differently there
    if (act && !used.has(act.id)) options.push({ edge: e.id, kind: 'NEXT', label: t(`Do something other than “${act.text}”`, `做「${act.text}」以外的事`) }), used.add(act.id)
  }
  return { path, links, ring: lead.length, close, options: options.sort((x, y) => (x.kind === y.kind ? 0 : x.kind === 'DE' ? -1 : 1)) }
}

// the stages after the cards: the person closes the circle (the hint ladder below), picks where to start, sees the card go in,
// confirms the other kind (the step after another way, or another way after the step), then it is done
export const stages = (p: Plan) => ({ close: p.path.length, pick: p.path.length + 1, placed: p.path.length + 2, rest: p.path.length + 3, done: p.path.length + 4, last: p.close ? p.path.length + 2 : p.path.length })

// the line on the card that has just appeared: said, not asked (the buttons do the checking), in their own words.
// A thought "came" rather than "you told yourself": it turned up, nobody is blamed for it.
// With the facts first (p given): the first fact opens the story line, the others follow it; a fact that comes back is where a line leads.
export function ask(card: C, i: number, p?: Pick<Plan, 'path' | 'facts'>): string {
  const q = t(`“${card.text}”`, `「${card.text}」`)
  if (p?.facts) {
    if (i === 0) return t(`First, what happened, in order: ${q}`, `先照順序看發生了什麼：${q}`)
    if (i < p.facts) return t(`Then: ${q}`, `接著：${q}`)
    if (p.path.indexOf(card.id) < i) return t(`And that leads to: ${q}`, `然後帶到：${q}`)
  }
  if (i === 0) return t(`It started here: ${q}`, `從這裡開始：${q}`)
  if (card.kind === 'B') return t(`Then a thought came: ${q}`, `接著冒出一個念頭：${q}`)
  if (card.kind === 'C') return card.names?.length ? t(`And it left you feeling ${card.names.join(' and ')}.`, `它讓你感到${card.names.join('、')}。`) : t(`And it left you feeling: ${q}`, `它讓你感到：${q}`)
  return t(`And then: ${q}`, `然後：${q}`)
}
// Closing the circle is the person's move. The program has a guess (the closing line the AI drew), but it stays hidden
// and the help comes in two steps:
//   0  an open question on the last card; two cards glow (the guess and where it started), any card can be tapped, or they write somewhere new (once)
//   2  the guess is shown as a dashed line and offered, not stated
// (1 was a separate "two cards light up" step; it is level 0 now. Older saved maps may still hold it: it reads as 0.)
export type Hint = 0 | 1 | 2
export const askWhere = (tail: C) => t(`After “${tail.text}”, where does it take you?`, `「${tail.text}」之後，它把你帶到哪裡？`)
export const askClose = (from: C, to: C) => t(`For some people, “${from.text}” makes “${to.text}” feel even truer. Is it like that for you?`, `有些人會因為「${from.text}」，更覺得「${to.text}」是真的。你也是這樣嗎？`)
// what the box says once the circle is closed (no question: they just made the line themselves)
export const sayCircle = (back: C) => t(`Do you see your circle? From “${back.text}” it goes round and comes back here.`, `你有看到你的思維循環了嗎？從「${back.text}」出發，繞了一圈又回到這裡。`)
// they tapped a card they had added beside another: the open line now starts from that card, and where it leads on is theirs to say too
export const askVia = (via: C, after: C) => t(`For some people, “${via.text}” leads on to “${after.text}” too. Is it like that for you?`, `有些人的「${via.text}」也會接著帶到「${after.text}」。你也是這樣嗎？`)
// level 1: the guess and where it all started (and the card after that, if those are the same one); never the card they are on
export function candidates(p: Plan, edges: E[]): string[] {
  const guess = edges.find((e) => e.id === p.close)
  if (!guess) return []
  return [...new Set([guess.to, p.circle[0], p.circle[1]])].filter((id) => id && id !== guess.from).slice(0, 2)
}
type L = E & { by?: 'ai' }
// they tapped another card than the guess: their line replaces it
export const rewire = <T extends L>(edges: T[], p: Plan, to: string, id: string): L[] => {
  const guess = edges.find((e) => e.id === p.close)!
  return [...edges.filter((e) => e.id !== p.close), { id, from: guess.from, to }]
}
// the circle runs through a card they added beside another: the guess goes, their two lines come in (last card → that card → the card they tapped next)
export const through = <T extends L>(edges: T[], p: Plan, via: string, to: string, ids: [string, string]): L[] => {
  const guess = edges.find((e) => e.id === p.close)!
  return [...edges.filter((e) => e.id !== p.close), { id: ids[0], from: guess.from, to: via }, { id: ids[1], from: via, to }]
}
// they wrote somewhere new: the new card goes in after the last one (their line, solid), and the guess now starts from it
export const insertNew = <T extends L>(edges: T[], p: Plan, card: string, ids: [string, string]): L[] => {
  const guess = edges.find((e) => e.id === p.close)!
  return [...edges.filter((e) => e.id !== p.close), { id: ids[0], from: guess.from, to: card }, { id: ids[1], from: card, to: guess.to, by: 'ai' }]
}

// the presenter's popup for each stage of the guided map
export function walkWhy(p: Plan, step: number, cards: C[], hint: Hint = 0): Why | null {
  const st = stages(p)
  const card = cards.find((c) => c.id === p.path[step])
  const asks = t('Asks, does not decide. “Not quite” hands the map back to them.', '只問，不替人決定。按「不太對」就把地圖交還給對方。')
  if (step === 0 && p.facts) return { what: t('The map starts with what happened, in the order it happened.', '地圖從發生的事開始，照發生的順序排。'), mech: t('A first: every fact on one line through the middle, ordered by when it happened, not by when it was said. Every card is cut from their words.', '先放 A：所有事件排在中間一條線上，依發生時間排序，而不是依說出口的順序。每張卡都剪自對方的原話。'), ai: t('Places the facts one at a time. The person only confirms.', '一次放一件事，使用者只需要確認。') }
  if (step === 0) return { what: t('The map starts with what happened, in their words.', '地圖從發生的事開始，用對方自己的話。'), mech: t('Every card is cut from what they said. The AI adds nothing.', '每張卡都剪自對方說過的話，AI 不加任何東西。'), ai: t('Places the cards one at a time. The person only confirms.', '一次放一張卡，使用者只需要確認。') }
  if (step < p.facts) return { what: t('Another thing that happened, in its place in time.', '另一件發生的事，放在它的時間位置上。'), mech: t('A · the story line: what happened, before any thought about it. Earlier on the left, later on the right.', 'A · 故事線：發生了什麼，還沒有任何想法之前。早的在左，晚的在右。'), ai: asks }
  if (step === p.facts && p.facts > 1 && card?.kind === 'B') return { what: t('All that happened is out. Now the thoughts, each on the fact it came from.', '發生的事都放好了。接下來是念頭，各自接在它來自的那件事上。'), mech: t('Separating A from B: the event and the thought about it are not the same thing.', '把 A 和 B 分開：事件，和對事件的想法，不是同一件事。'), ai: asks }
  if (step < p.path.length && card?.kind === 'B') return { what: t('Confirming the line: what happened → what they told themselves.', '確認這條線：發生的事 → 對自己說的話。'), mech: t('Separating A from B: the event and the thought about it are not the same thing.', '把 A 和 B 分開：事件，和對事件的想法，不是同一件事。'), ai: asks }
  if (step < p.path.length && card?.kind === 'C') return { what: t('Confirming the line: the thought → the feeling.', '確認這條線：念頭 → 感受。'), mech: t('B → C: the feeling follows the thought, not the event itself.', 'B → C：感受跟著念頭來，而不是跟著事件本身。'), ai: asks }
  if (step < p.path.length) return { what: t('Confirming the line: the feeling → what they did.', '確認這條線：感受 → 做了什麼。'), mech: t('C → what they did. This is what keeps the circle turning.', 'C → 做了什麼。這就是讓循環一直轉下去的地方。'), ai: asks }
  if (!p.close) return null
  if (step === st.close)
    return [
      { what: t('The last card has an open line. Where it leads is theirs to say.', '最後一張卡有一條開放的線。它通往哪裡，由對方決定。'), mech: t('Guided discovery: two cards glow (the program’s guess and where it started), but any card can be tapped.', '引導式發現：兩張卡會發光（程式的猜測與起點），但任何一張卡都可以點。'), ai: t('Asks an open question. Points at where to look, does not say which one.', '問一個開放的問題。指出可以看哪裡，但不說是哪一張。') },
      { what: t('The last card has an open line. Where it leads is theirs to say.', '最後一張卡有一條開放的線。它通往哪裡，由對方決定。'), mech: t('Guided discovery: two cards glow (the program’s guess and where it started), but any card can be tapped.', '引導式發現：兩張卡會發光（程式的猜測與起點），但任何一張卡都可以點。'), ai: t('Asks an open question. Points at where to look, does not say which one.', '問一個開放的問題。指出可以看哪裡，但不說是哪一張。') },
      { what: t('They were not sure, so the guess is put on the map as a dashed line.', '對方不確定，所以把猜測以虛線放上地圖。'), mech: t('The guess is offered as something that happens to some people.', '猜測以「有些人會這樣」的方式提出。'), ai: t('Offers, does not state. “Not quite” removes the line.', '只提出，不斷定。按「不太對」就移除這條線。') },
    ][hint]
  if (step === st.pick) return { what: t('The circle is closed. Where to break it is their choice.', '循環接上了。要從哪裡打斷，由對方選。'), mech: t('Cut at a thought → see it another way (DE). Cut at something they did → do something different (Next step).', '從念頭切 → 換個方式看（另一種看法）。從做了的事切 → 做點不一樣的（下一步）。'), ai: t('The options come only from what they said. No new advice.', '選項只來自對方說過的話，不給新的建議。') }
  if (step === st.rest) return { what: t('The other half of the way out, from the chat.', '出路的另一半，來自對話。'), mech: t('Another way to see it (DE) and one small step (Next step) together: a new thought, and something to do with it.', '另一種看法和一小步放在一起：一個新的想法，以及可以拿它做的事。'), ai: t('Uses only what they already said. They confirm it, like every other card.', '只用對方已經說過的話，並像其他卡片一樣由對方確認。') }
  if (step >= st.done) return { what: t('The map is complete: all five labels, in their words.', '地圖完成了：五種標籤都有，全是對方的話。'), mech: t('The circle, where it breaks, and what they will do. The summary puts it into one paragraph.', '循環、從哪裡打斷，以及接下來要做什麼。總結把它們寫成一段話。'), ai: t('Nothing new. The summary is built by the program from their own cards.', '沒有新東西。總結由程式用對方自己的卡片組成。') }
  return { what: t('The chosen line fades and their own card goes in.', '選中的線淡去，對方自己的卡片放進來。'), mech: t('The circle stays visible, but broken: “I know this circle, and how to step out of it.”', '循環仍看得見，但已經斷開：「我認得這個循環，也知道怎麼走出來。」'), ai: t('Nothing new: the card was already theirs, from the chat.', '沒有新東西：這張卡本來就是對方在對話中說的。') }
}

// after breaking the circle: the kind not chosen yet, and the question on it
export const otherKind = (pick?: 'DE' | 'NEXT') => (pick === 'DE' ? 'NEXT' : pick === 'NEXT' ? 'DE' : undefined)
export const askOther = (k: 'DE' | 'NEXT', c: C) => (k === 'NEXT' ? t(`And one small step: “${c.text}”`, `還有一小步：「${c.text}」`) : t(`The other way you found: “${c.text}”`, `你找到的另一種看法：「${c.text}」`))

// The AI's lines may run A → B → … → C and stop, with no line back (Tyler 2026-12-09: then the map showed no circle and no way out).
// When there is no circle at all, add the program's guess for the closing line: from the end of the longest A → B / C chain back to
// that chain's first thought. Like the AI's own closing line it stays hidden; the person still closes the circle themselves.
type Line = { from: string; to: string }
export function closeGuess(cards: Pick<C, 'id' | 'kind'>[], lines: Line[]): Line | null {
  const kind = new Map(cards.map((c) => [c.id, c.kind]))
  const next = (id: string) => lines.filter((l) => l.from === id && (kind.get(l.to) === 'B' || kind.get(l.to) === 'C')).map((l) => l.to)
  const hasCycle = (() => {
    const state = new Map<string, number>() // 1 = on the current path, 2 = done
    const visit = (id: string): boolean => {
      if (state.get(id) === 1) return true
      if (state.get(id) === 2) return false
      state.set(id, 1)
      const hit = lines.filter((l) => l.from === id).some((l) => visit(l.to))
      state.set(id, 2)
      return hit
    }
    return cards.some((c) => visit(c.id))
  })()
  if (hasCycle) return null
  let best: string[] = []
  const walkFrom = (path: string[]) => {
    const more = next(path.at(-1)!).filter((id) => !path.includes(id))
    if (!more.length) return void (path.length > best.length && (best = path))
    for (const m of more) walkFrom([...path, m])
  }
  for (const c of cards) if (c.kind === 'A') walkFrom([c.id])
  const first = best.find((id) => kind.get(id) === 'B')
  const tail = best.at(-1)
  if (!first || !tail || tail === first) return null
  return { from: tail, to: first }
}
