// Talking with a voice in a small window on the map (Nicole 2026-12-14; docs/superpowers/specs/2026-12-14-voice-chat-window.md).
// Plain rules, no AI here: what a reply and a conclusion must be like, where a conversation stands, where its window opens.
import { tokens, trimmed } from './mapchecks.ts'
import { wordCount } from './lang.ts'
import { lineProblems, personaName, POINT_WORDS, type SideMeta, type Talk } from './side.ts'

// --- one reply ---------------------------------------------------------------------------------
export const TALK_ASK = 40 // the length the prompt asks for…
const TALK_WORDS = 48 // …and the length that is sent back (the AI writes a little over whatever it is asked)
// most of its words, in the same order, were already in an earlier line of the voice
function repeats(text: string, before: string[]): boolean {
  const a = tokens(text)
  if (a.length < 6) return false
  return before.some((x) => {
    const b = tokens(x)
    // longest common subsequence
    let row = new Array<number>(b.length + 1).fill(0)
    for (const w of a) {
      const next = [0]
      for (let j = 1; j <= b.length; j++) next[j] = w === b[j - 1] ? row[j - 1] + 1 : Math.max(row[j], next[j - 1])
      row = next
    }
    return row[b.length] / a.length >= 0.75
  })
}
export function talkProblems(text: string, before: string[]): string[] {
  return [...lineProblems(text, 'reply', TALK_WORDS, 1), ...(repeats(text, before) ? ['repeats an earlier line of yours: say something new'] : [])]
}
// a problem that only asks for a rewrite: if the second try still has it, the reply is shown anyway.
// "You're right that…" grants them a point here; it is not a verdict on them
export const softTalk = (p: string) => /words|questions|repeats|sounds translated/.test(p) || /^judges the person: “(you('re| are) right|你(是)?對的|你說得對)”/i.test(p)

// --- the conclusion ----------------------------------------------------------------------------
export type SumUp = { said: string; agree: string; differ: string; kind: 'DE' | 'NEXT' }
export const SAID_WORDS = 20
const isTheirs = (said: string, mine: string[]) => mine.some((m) => !trimmed(said, m).length)
export function sumProblems(r: SumUp, mine: string[]): string[] {
  return [
    ...(!isTheirs(r.said, mine) ? ['said: not their own words from one of their lines, only shortened'] : []),
    ...(wordCount(r.said) > SAID_WORDS ? [`said: over ${SAID_WORDS} words`] : []),
    ...lineProblems(r.agree, 'agree point', POINT_WORDS, 0),
    ...(r.differ?.trim() ? lineProblems(r.differ, 'differ point', POINT_WORDS, 0) : []),
    ...(r.kind !== 'DE' && r.kind !== 'NEXT' ? ['bad kind'] : []),
  ]
}
export const softSum = (p: string) => p.startsWith('said:') || softTalk(p)

// the program's own quote, when the AI's is not theirs: the last line that says something, from its start up to a sentence or clause end
export function quoteOf(mine: string[]): string {
  const line = (mine.findLast((m) => wordCount(m) >= 3) ?? mine.at(-1) ?? '').trim()
  if (wordCount(line) <= SAID_WORDS) return line
  for (const cut of [/(?<=[.!?。！？])\s*/, /(?<=[,;，；、])\s*/]) {
    let out = ''
    for (const part of line.split(cut)) {
      const next = line.slice(0, line.indexOf(part, out.length) + part.length)
      if (wordCount(next) > SAID_WORDS) break
      out = next
    }
    if (out) return out.replace(/[,;，；、]$/, '…')
  }
  // one long clause: cut between words (between characters in Chinese)
  const bits = line.match(/\p{Script=Han}|[^\s\p{Script=Han}]+\s*|\s+/gu) ?? []
  let out = ''
  for (const b of bits) {
    if (wordCount(out + b) > SAID_WORDS) break
    out += b
  }
  return `${out.trim()}…`
}

// --- where a conversation stands ---------------------------------------------------------------
export const mineOf = (k?: Talk) => (k?.turns ?? []).filter((x) => x.who === 'you').map((x) => x.text)
// they talked, and no conclusion card stands for it yet: the voice's card carries the bubble
export const inProgress = (k?: Talk) => !!k && k.turns.length > (k.done ?? 0)
export const unanswered = (k?: Talk) => k?.turns.at(-1)?.who === 'you'
export const canSum = (k?: Talk) => inProgress(k) && !unanswered(k)

// --- two voices --------------------------------------------------------------------------------
// two voices debate only when both commented on the same card (Tyler 2026-12-10), and never a voice with itself
export function canDebate(a?: { side?: SideMeta }, b?: { side?: SideMeta }): boolean {
  const [m, n] = [a?.side, b?.side]
  return !!m && !!n && !m.synth && !n.synth && !!m.on && m.on === n.on && personaName(m.persona, m.custom) !== personaName(n.persona, n.custom)
}

// --- where the window opens (screen pixels, inside the board) ------------------------------------
export const PHONE = 520 // a board this narrow: the window is docked at the bottom, full width
export const WIN = { w: 320, h: 440, gap: 12 }
type Box = { x: number; y: number; w: number; h: number }
export function windowAt(at: { x: number; y: number }, h: number, card: Box, board: { w: number; h: number }): { x: number; y: number } {
  const g = WIN.gap
  const clamp = (p: { x: number; y: number }) => ({ x: Math.max(g, Math.min(p.x, board.w - WIN.w - g)), y: Math.max(g, Math.min(p.y, board.h - h - g)) })
  const hits = (p: { x: number; y: number }) => p.x < card.x + card.w && p.x + WIN.w > card.x && p.y < card.y + card.h && p.y + h > card.y
  const p = clamp(at)
  if (!hits(p)) return p
  // beside the card instead: the free side nearest to the spot
  const sides = [{ x: card.x + card.w + g, y: p.y }, { x: card.x - WIN.w - g, y: p.y }, { x: p.x, y: card.y + card.h + g }, { x: p.x, y: card.y - h - g }].map(clamp).filter((q) => !hits(q))
  sides.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
  return sides[0] ?? p
}
