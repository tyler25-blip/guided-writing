// How big a card is: the border, radius and padding are fixed; the width follows the text up to a max per kind, the height follows the wrapped lines.
// look=v2 (shaped cards) instead puts every card on 252px cells, like the old /map: one cell, two wide when the text does not fit, a next step 2×2.
import { LOOK, type Look } from './look.ts'
import type { Kind } from './place.ts'

export type Size = { w: number; h: number }
export const PAD = 24 // inner padding, px
export const TAG = 36 // room for the pill tag at the bottom
export const LINE = 22 // line height
export const CH = 7.6 // average character width at the card font size
export const MIN_W = 168
export const MAX_W: Record<Kind, number> = { A: 340, B: 260, C: 260, DE: 260, NEXT: 240 }
export const CELL = 252

// how many lines a sentence takes in a text area `per` characters wide (whole words) — as src/map/place.ts
const linesOf = (text: string, per: number) => {
  let [n, at] = [1, 0]
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const l = Math.min(w.length, per)
    if (at && at + 1 + l > per) {
      n++
      at = l
    } else at += (at ? 1 : 0) + l
  }
  return n
}

function shapeSize(text: string, kind: Kind): Size {
  if (kind === 'NEXT') return { w: 2 * CELL, h: 2 * CELL }
  const wide = linesOf(text, 22) > (kind === 'C' ? 5 : 7) // a one-cell card holds about 22 characters × 7 lines (Felt: 5)
  return { w: wide ? 2 * CELL : CELL, h: CELL }
}

export function cardSize(text: string, kind: Kind = 'A', look: Look = LOOK): Size {
  if (look === 'v2') return shapeSize(text, kind)
  const oneLine = Math.ceil(text.length * CH) + PAD * 2
  const w = Math.max(MIN_W, Math.min(MAX_W[kind], oneLine))
  const perLine = Math.max(1, Math.floor((w - PAD * 2) / CH))
  const lines = Math.max(1, Math.ceil(text.length / perLine))
  return { w, h: PAD * 2 + TAG + lines * LINE }
}
