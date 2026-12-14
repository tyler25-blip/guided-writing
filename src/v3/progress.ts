// How far the chat has come towards the map (Nicole 2026-12-13): one small ring and one short line at the bottom right of the input.
// Read from the AI's private notes after each reply; it never asks the AI for anything new.
// Full means one thing only: the AI has offered the map. Everything before that stops short of full, so the ring and the AI never disagree.
import type { Notes } from './MapApp.tsx'

export const EVENTS = 3 // the same numbers as brain.ts (progress.check.ts compares them)
export const MIN_TURNS = 8
export const FROM = 6 // only talking before this: the line and "Spread it out now" come with the reply to this message of theirs (Nicole 2026-12-14)
const ALMOST = 0.95 // everything is in, but the AI has not offered the map yet
const MATERIAL = 0.8 // the rest moves with every message, so the ring does not stand still while they simply talk

type Line = { role: 'you' | 'ai'; naming?: boolean; propose?: boolean; options?: string[]; notes?: Notes }
// each part 0–1
export type Parts = { events: number; thought: number; feeling: number; view: number; step: number }
// what the soft line invites them to tell: whatever the AI's last reply asks for, never how far they are (Nicole 2026-12-13)
// the values are those of notes.asks (brain.ts); none = the AI offered the map, or asked nothing and nothing is missing
const ASKS = ['A', 'B', 'C', 'evidence', 'DE', 'NEXT', 'meaning', 'word', 'none'] as const
export type Cue = (typeof ASKS)[number]
export type Progress = { parts: Parts; told: number; pct: number; cue: Cue; late: boolean } // late: from the reply to message FROM on

export function progressOf(msgs: Line[]): Progress {
  const p: Parts = { events: 0, thought: 0, feeling: 0, view: 0, step: 0 }
  let told = 0
  // the best of all notes so far: the AI may count lower later, the ring never goes back
  for (const { notes: n } of msgs) {
    if (!n) continue
    told = Math.max(told, n.events ?? (n.have.A ? 1 : 0))
    if (n.have.B) p.thought = 1
    p.feeling = Math.max(p.feeling, n.have.C ? (n.named ? 1 : 0.5) : 0) // half until they put a word to it
    p.view = Math.max(p.view, n.have.DE ? 1 : 0)
    if (n.heard?.some((h) => h.kind === 'NEXT')) p.step = 1
  }
  p.events = Math.min(1, told / EVENTS)
  const turns = msgs.filter((m) => m.role === 'you' && !m.naming).length // counted as brain.ts does
  const material = (p.events + p.thought + p.feeling + p.view + p.step) / 5
  const ready = msgs.some((m) => m.propose)
  const pct = ready ? 1 : Math.min(ALMOST, MATERIAL * material + (1 - MATERIAL) * Math.min(1, turns / MIN_TURNS))
  // the line says the same as the AI's last reply. Only when that reply asks nothing does it name what is still missing
  const at = msgs.findLastIndex((m) => m.role === 'ai')
  const last = msgs[at]
  const late = msgs.slice(0, at + 1).filter((m) => m.role === 'you' && !m.naming).length >= FROM
  const missing: Cue = p.events < 1 ? 'A' : !p.thought ? 'B' : !p.feeling ? 'C' : 'none'
  const asked = ASKS.find((a) => a === last?.notes?.asks) ?? 'none'
  const cue: Cue = last?.propose ? 'none' : last?.options?.length ? 'word' : asked === 'none' ? missing : asked
  return { parts: p, told, pct, cue, late }
}
