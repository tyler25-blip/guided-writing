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
    if (b.kind === 'B' && !used.has(b.id)) options.push({ edge: e.id, kind: 'DE', label: `See “${b.text}” another way` }), used.add(b.id)
    const what = b.kind === 'A' ? b : a.kind === 'A' ? a : null
    const act = what && what.id !== path[0] ? what : null // the event it all started with happened to them: nothing to do differently there
    if (act && !used.has(act.id)) options.push({ edge: e.id, kind: 'NEXT', label: `Do something other than “${act.text}”` }), used.add(act.id)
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
  const q = `“${card.text}”`
  if (p?.facts) {
    if (i === 0) return `First, what happened, in order: ${q}`
    if (i < p.facts) return `Then: ${q}`
    if (p.path.indexOf(card.id) < i) return `And that leads to: ${q}`
  }
  if (i === 0) return `It started here: ${q}`
  if (card.kind === 'B') return `Then a thought came: ${q}`
  if (card.kind === 'C') return card.names?.length ? `And it left you feeling ${card.names.join(' and ')}.` : `And it left you feeling: ${q}`
  return `And then: ${q}`
}
// Closing the circle is the person's move. The program has a guess (the closing line the AI drew), but it stays hidden
// and the help comes in two steps:
//   0  an open question on the last card; two cards glow (the guess and where it started), any card can be tapped, or they write somewhere new (once)
//   2  the guess is shown as a dashed line and offered, not stated
// (1 was a separate "two cards light up" step; it is level 0 now. Older saved maps may still hold it: it reads as 0.)
export type Hint = 0 | 1 | 2
export const askWhere = (tail: C) => `After “${tail.text}”, where does it take you?`
export const askClose = (from: C, to: C) => `For some people, “${from.text}” makes “${to.text}” feel even truer. Is it like that for you?`
// what the box says once the circle is closed (no question: they just made the line themselves)
export const sayCircle = (back: C) => `From “${back.text}” it went round, and came back to where it started.`
// they tapped a card they had added beside another: the open line now starts from that card, and where it leads on is theirs to say too
export const askVia = (via: C, after: C) => `For some people, “${via.text}” leads on to “${after.text}” too. Is it like that for you?`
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
  const asks = 'Asks, does not decide. “Not quite” hands the map back to them.'
  if (step === 0 && p.facts) return { what: 'The map starts with what happened, in the order it happened.', mech: 'A first: every fact on one line through the middle, ordered by when it happened, not by when it was said. Every card is cut from their words.', ai: 'Places the facts one at a time. The person only confirms.' }
  if (step === 0) return { what: 'The map starts with what happened, in their words.', mech: 'Every card is cut from what they said. The AI adds nothing.', ai: 'Places the cards one at a time. The person only confirms.' }
  if (step < p.facts) return { what: 'Another thing that happened, in its place in time.', mech: 'A · the story line: what happened, before any thought about it. Earlier on the left, later on the right.', ai: asks }
  if (step === p.facts && p.facts > 1 && card?.kind === 'B') return { what: 'All that happened is out. Now the thoughts, each on the fact it came from.', mech: 'Separating A from B: the event and the thought about it are not the same thing.', ai: asks }
  if (step < p.path.length && card?.kind === 'B') return { what: 'Confirming the line: what happened → what they told themselves.', mech: 'Separating A from B: the event and the thought about it are not the same thing.', ai: asks }
  if (step < p.path.length && card?.kind === 'C') return { what: 'Confirming the line: the thought → the feeling.', mech: 'B → C: the feeling follows the thought, not the event itself.', ai: asks }
  if (step < p.path.length) return { what: 'Confirming the line: the feeling → what they did.', mech: 'C → what they did. This is what keeps the circle turning.', ai: asks }
  if (!p.close) return null
  if (step === st.close)
    return [
      { what: 'The last card has an open line. Where it leads is theirs to say.', mech: 'Guided discovery: two cards glow (the program’s guess and where it started), but any card can be tapped.', ai: 'Asks an open question. Points at where to look, does not say which one.' },
      { what: 'The last card has an open line. Where it leads is theirs to say.', mech: 'Guided discovery: two cards glow (the program’s guess and where it started), but any card can be tapped.', ai: 'Asks an open question. Points at where to look, does not say which one.' },
      { what: 'They were not sure, so the guess is put on the map as a dashed line.', mech: 'The guess is offered as something that happens to some people.', ai: 'Offers, does not state. “Not quite” removes the line.' },
    ][hint]
  if (step === st.pick) return { what: 'The circle is closed. Where to break it is their choice.', mech: 'Cut at a thought → see it another way (DE). Cut at something they did → do something different (Next step).', ai: 'The options come only from what they said. No new advice.' }
  if (step === st.rest) return { what: 'The other half of the way out, from the chat.', mech: 'Another way to see it (DE) and one small step (Next step) together: a new thought, and something to do with it.', ai: 'Uses only what they already said. They confirm it, like every other card.' }
  if (step >= st.done) return { what: 'The map is complete: all five labels, in their words.', mech: 'The circle, where it breaks, and what they will do. The summary puts it into one paragraph.', ai: 'Nothing new. The summary is built by the program from their own cards.' }
  return { what: 'The chosen line fades and their own card goes in.', mech: 'The circle stays visible, but broken: “I know this circle, and how to step out of it.”', ai: 'Nothing new: the card was already theirs, from the chat.' }
}

// after breaking the circle: the kind not chosen yet, and the question on it
export const otherKind = (pick?: 'DE' | 'NEXT') => (pick === 'DE' ? 'NEXT' : pick === 'NEXT' ? 'DE' : undefined)
export const askOther = (k: 'DE' | 'NEXT', c: C) => (k === 'NEXT' ? `And one small step: “${c.text}”` : `The other way you found: “${c.text}”`)
