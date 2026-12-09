// How big a card is: the border, radius and padding are fixed; the width follows the text up to a max per kind, the height follows the wrapped lines.
// look=v2 (shaped cards) instead puts every card on 252px cells, like the old /map: one cell, two wide when the text does not fit, a next step 2×2.
import { LOOK, type Look } from './look.ts'
import type { Kind } from './place.ts'
import { HAN, hasHan } from './lang.ts'

export type Size = { w: number; h: number }
export const PAD = 24 // inner padding, px
export const TAG = 36 // room for the pill tag at the bottom
export const LINE = 22 // line height
export const CH = 7.6 // average character width at the card font size
export const MIN_W = 168
export const MAX_W: Record<Kind, number> = { A: 340, B: 260, C: 260, DE: 260, NEXT: 240 }
export const CELL = 252
export const SIDE_W = 260 // a voice's card (side comment or conclusion) is always this wide, whatever its kind or length (Nicole 2026-12-08); the height still follows the text

// how wide a text is in average characters: a Chinese character is about two (Nicole 2026-12-09: the map also speaks Chinese)
export const widthOf = (text: string) => text.length + (text.match(HAN) ?? []).length

// how many lines a sentence takes in a text area `per` characters wide (whole words) — as src/map/place.ts; Chinese wraps at any character
const linesOf = (text: string, per: number) => {
  if (hasHan(text)) return Math.max(1, Math.ceil(widthOf(text) / per))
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

function shapeSize(text: string, kind: Kind, side: boolean): Size {
  if (side) return { w: 2 * CELL, h: CELL } // a side comment also holds the "Noticed" line and Keep / Discard: always two cells wide (a 2×1 text column is ~50 characters × 3 lines)
  if (kind === 'NEXT') return { w: 2 * CELL, h: 2 * CELL }
  const wide = linesOf(text, 22) > (kind === 'C' ? 5 : 7) // a one-cell card holds about 22 characters × 7 lines (Felt: 5)
  return { w: wide ? 2 * CELL : CELL, h: CELL }
}

// side: the card is a side comment (card.side set); only look=v2 sizes it differently
export function cardSize(text: string, kind: Kind = 'A', look: Look = LOOK, side = false): Size {
  if (look === 'v2') return shapeSize(text, kind, side)
  if (side) {
    const perLine = Math.max(1, Math.floor((SIDE_W - PAD * 2) / CH))
    // a split conclusion puts each position and the cue on its own line (\n): each part rounds up to whole lines
    const lines = text.split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(widthOf(part) / perLine)), 0)
    return { w: SIDE_W, h: PAD * 2 + TAG + lines * LINE }
  }
  const oneLine = Math.ceil(widthOf(text) * CH) + PAD * 2
  const w = Math.max(MIN_W, Math.min(MAX_W[kind], oneLine))
  const perLine = Math.max(1, Math.floor((w - PAD * 2) / CH))
  const lines = Math.max(1, Math.ceil(widthOf(text) / perLine))
  return { w, h: PAD * 2 + TAG + lines * LINE }
}

// the size of a card object (use this rather than cardSize(c.text, c.kind) so side comments get their own shape under look=v2)
export const sizeOf = (c: { text: string; kind?: Kind; side?: unknown }, look: Look = LOOK): Size => cardSize(c.text, c.kind, look, !!c.side)
