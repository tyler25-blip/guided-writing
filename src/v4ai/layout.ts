// Where the cards sit on the /v4/ai map: a cause chain (spec 5.1).
// Events go left to right in the order they were added; thoughts and feelings stack above the card they come from,
// other views and next steps below it. A card with no link starts its own column on the right.
import type { Card } from '../../sandbox/brain-v4.ts'

export const W = 220
// which way a line runs: from the lower rank to the higher one (event → thought → feeling), whoever was added first
export const RANK = { event: 0, thought: 1, feeling: 2, other_view: 3, next_step: 4 } as const
const COL = 300
const GAP = 64
export const estH = (c: Card) => 58 + 21 * Math.ceil([...c.text].length / 14) + (c.focus ? 24 : 0)

export type Placed = Card & { x: number; y: number; h: number }

export function layout(cards: Card[]): Placed[] {
  const at = new Map<string, Placed>()
  const top = new Map<number, number>() // column x → highest y used
  const bottom = new Map<number, number>() // column x → lowest y used
  let cols = 0
  const newCol = () => cols++ * COL
  const put = (c: Card, x: number, y: number) => {
    const p = { ...c, x, y, h: estH(c) }
    at.set(c.id, p)
    top.set(x, Math.min(top.get(x) ?? y, y))
    bottom.set(x, Math.max(bottom.get(x) ?? y + p.h, y + p.h))
  }
  for (const c of cards.filter((c) => c.kind === 'event')) put(c, newCol(), 0)
  // the rest in the order they were added, each after the cards it links to
  let left = cards.filter((c) => c.kind !== 'event')
  for (let pass = 0; left.length && pass < 20; pass++) {
    const later: Card[] = []
    for (const c of left) {
      // linked either way: a card added later can point back at this one (an event found after its thought)
      const near = [...c.links_to, ...cards.filter((d) => d.links_to.includes(c.id)).map((d) => d.id)]
      const anchors = (near.map((id) => at.get(id)).filter(Boolean) as Placed[]).sort((a, b) => RANK[a.kind] - RANK[b.kind])
      const waiting = c.links_to.some((id) => !at.has(id) && cards.some((k) => k.id === id))
      if (waiting && pass < 19) {
        later.push(c)
        continue
      }
      const h = estH(c)
      if (!anchors.length) {
        put(c, newCol(), c.kind === 'other_view' || c.kind === 'next_step' ? 200 : -h - GAP)
        continue
      }
      const x = anchors[0].x
      if (c.kind === 'other_view' || c.kind === 'next_step') put(c, x, (bottom.get(x) ?? 0) + GAP)
      else put(c, x, (top.get(x) ?? 0) - GAP - h)
    }
    left = later
  }
  return cards.map((c) => at.get(c.id)!).filter(Boolean)
}

export const boxes = (cards: Card[]) => layout(cards).map((c) => ({ x: c.x, y: c.y, w: W, h: c.h }))
