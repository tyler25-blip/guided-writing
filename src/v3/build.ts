// Turning the person's words into cards and putting them on the canvas (plain code, no AI). Shared by the layout step and the demo's jump buttons.
import type { Card, Edge, Msg, State } from './MapApp.tsx'
import { fitView, namesFor, personIdx, pilesLayout, type Kind } from './place.ts'
import { grid } from './grid.ts'
import { LOOK, type Look } from './look.ts'
import { sizeOf } from './size.ts'
import { spine } from './spine.ts'
import { copyId, oneFact, origId } from './onefact.ts'

const uid = () => Math.random().toString(36).slice(2, 9)

// from = the person's message number (1 = first ordinary message); a feeling card gets the names the person chose after that message
// at = a fact's place in story time (1 = earliest); anything else, or no sensible number, is left out and the spine falls back to the order said
export function makeCards(msgs: Msg[], got: { text: string; kind: string; from: number; at?: number }[]): Card[] {
  const pi = personIdx(msgs)
  const now = Date.now()
  return got.map((c) => {
    const from = pi[c.from - 1]
    const names = c.kind === 'C' && from !== undefined ? namesFor(msgs, from) : []
    const at = c.kind === 'A' && typeof c.at === 'number' && Number.isFinite(c.at) && c.at > 0 ? c.at : undefined
    return { id: uid(), text: c.text, src: 'you', kind: c.kind as Kind, from, at, names: names.length ? names : undefined, x: 0, y: 0, stack: [], t: now }
  })
}

type Laid = Pick<State, 'cards' | 'edges' | 'areas' | 'piles' | 'view'>
// Put the cards on the fact spine (spine.ts). The lines are drawn at render time from the cards' boxes (spine.ts `curve`); a line on the circle is marked.
// hOf: the cards' real heights once they have been drawn.
// look=v2: the grid (grid.ts) instead; every card's size is fixed by its cells, so hOf is not used.
export function arrange<T extends Pick<State, 'cards' | 'edges'>>(st: T, hOf?: (id: string) => number, look: Look = LOOK): T {
  const size = (c: { id: string; text: string; kind?: Kind; side?: unknown }) => {
    const s = sizeOf(c, look)
    return hOf && look !== 'v2' ? { w: s.w, h: hOf(origId(c.id)) } : s
  }
  // look=v3: lay out the view of onefact.ts (one fact line per thought / feeling, a copy on the loop's circle); the copy's place is kept on its card
  const v = look === 'v3' ? oneFact(st.cards, st.edges) : null
  const sp = look === 'v2' ? grid(st.cards, st.edges, size) : v ? spine(v.cards, v.edges, size, { deUp: true }) : spine(st.cards, st.edges, size)
  const cards = st.cards.map((c) => ({ ...c, ...sp.pos[c.id], ring: v?.copies.has(c.id) ? sp.pos[copyId(c.id)] : undefined, pile: undefined }))
  const edges = st.edges.map((e) => ({ ...e, loop: sp.loop.has(e.id) || undefined }))
  return { ...st, cards, edges }
}
// lines null = "I'll arrange it myself" (piles on the right); otherwise the map is laid out on the spine with the AI's lines
export function lay(cards: Card[], lines: { from: string; to: string }[] | null, size: { w: number; h: number }): Laid {
  if (!lines) {
    const p = pilesLayout(cards, size.w, size.h)
    return { cards: cards.map((c) => ({ ...c, pile: c.kind ?? 'A' })), edges: [], areas: [], piles: p.piles, view: { ...p.view, n: Date.now() } }
  }
  const edges: Edge[] = lines.map((l) => ({ id: uid(), from: l.from, to: l.to, by: 'ai' as const }))
  const st = arrange({ cards, edges })
  const boxes = st.cards.map((c) => ({ x: c.x, y: c.y, ...sizeOf(c) }))
  return { ...st, areas: [], piles: undefined, view: { ...fitView(boxes, size.w, size.h), n: Date.now() } }
}
