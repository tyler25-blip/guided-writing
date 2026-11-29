// How big a card is: the border, radius and padding are fixed; the width follows the text up to a max per kind, the height follows the wrapped lines.
import type { Kind } from './place.ts'

export type Size = { w: number; h: number }
export const PAD = 24 // inner padding, px
export const TAG = 36 // room for the pill tag at the bottom
export const LINE = 22 // line height
export const CH = 7.6 // average character width at the card font size
export const MIN_W = 168
export const MAX_W: Record<Kind, number> = { A: 340, B: 260, C: 260, DE: 260, NEXT: 240 }

export function cardSize(text: string, kind: Kind = 'A'): Size {
  const oneLine = Math.ceil(text.length * CH) + PAD * 2
  const w = Math.max(MIN_W, Math.min(MAX_W[kind], oneLine))
  const perLine = Math.max(1, Math.floor((w - PAD * 2) / CH))
  const lines = Math.max(1, Math.ceil(text.length / perLine))
  return { w, h: PAD * 2 + TAG + lines * LINE }
}
