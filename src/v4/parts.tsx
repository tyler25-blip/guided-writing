// The small pieces: icons from the design system, a person's face, a name that always fits its card.
import { PEOPLE, V4, type Person } from './people.ts'

// each drawing sits centred in a 32 px box in Figma; w and h are the drawing's own size inside that box
const ICONS = {
  chat: { src: 'chat.svg', w: 29.8, h: 26.56 },
  invite: { src: 'invite.svg', w: 27.32, h: 28 },
  summary: { src: 'summary.svg', w: 28.4, h: 24.71 },
  quote: { src: 'quote.svg', w: 28, h: 24.7 },
  arrowLeft: { src: 'arrow-left.svg', w: 20, h: 16.75 },
  arrowUp: { src: 'arrow-up.svg', w: 17, h: 21 },
}
export function Icon({ name, size, white }: { name: keyof typeof ICONS; size: number; white?: boolean }) {
  const i = ICONS[name]
  const k = size / 32
  return (
    <span className={`v4-icon${white ? ' is-white' : ''}`} style={{ width: size, height: size }}>
      <img src={`${V4}${i.src}`} width={i.w * k} height={i.h * k} alt="" draggable={false} />
    </span>
  )
}

// no drawing yet: the first letter in a dashed circle, so friends can still be told apart
export function Face({ p, size }: { p: Person; size: number }) {
  const k = size / 32
  return (
    <span className="v4-icon" style={{ width: size, height: size }}>
      {p.face ? <img src={p.face.src} width={p.face.w * k} height={p.face.h * k} alt="" draggable={false} /> : <span className="v4-noface" style={{ fontSize: size * 0.38 }}>{[...p.name][0]}</span>}
    </span>
  )
}

// 56 px as in the design at most; every name gets the size that makes the longest one fit on one line,
// so all names look the same size (a short name is not blown up to fill the width)
let pen: CanvasRenderingContext2D | null = null
function fit(text: string, max: number): number {
  pen ??= document.createElement('canvas').getContext('2d')
  if (!pen) return 56
  pen.font = "700 56px Arial, Arimo, 'PingFang TC', sans-serif"
  return Math.min(56, Math.floor((56 * max) / (pen.measureText(text).width - text.length)))
}
export const Name = ({ text, max }: { text: string; max: number }) => <h2 className="v4-name" style={{ fontSize: Math.min(...PEOPLE.map((p) => fit(p.name, max))) }}>{text}</h2>
