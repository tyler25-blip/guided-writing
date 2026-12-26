// What the user test uploads: one map with its talk (pack), picked field by field.
// Never in it: the AI key, the 整理 AI's record of the person (memory.ts), its drafts and hints, and unsent text.
import type { Act } from '../v3/acts.ts'
import { LANG, type Lang } from '../v3/lang.ts'
import type { Card, CardKind, Loop } from '../../sandbox/brain-v4.ts'

// one message, as the report reads it (App.tsx keeps a little more)
export type SavedMsg = {
  id: string
  at?: number
  who: 'ai' | 'you'
  text: string
  card?: { kind: CardKind; text: string; state: 'open' | 'yes' | 'no' | 'skip'; focus?: boolean; placed?: string }
  loop?: { text: string; state: 'open' | 'yes' | 'no' }
  suggest?: string
  note?: string
  about?: { kind: CardKind; text: string }
  dbg?: { model?: string; ms?: number; cost?: number; thinking?: string; refusal?: string | null; error?: string }
}
// msgs = the talk with the main AI (the name the backend expects) · chats = the talks with the characters
export type Saved = { v: 4; lang: Lang; msgs: SavedMsg[]; chats: Record<string, SavedMsg[]>; cards: Card[]; loops: Loop[]; friends: string[]; crisis: boolean; back: boolean; acts: Act[]; cost: number }

type Full = Omit<Saved, 'v' | 'lang' | 'msgs'> & { main: SavedMsg[]; began: number }
const msg = ({ id, at, who, text, card, loop, suggest, note, about, dbg }: SavedMsg): SavedMsg => ({
  id, at, who, text, suggest, note, about,
  card: card && { kind: card.kind, text: card.text, state: card.state, focus: card.focus, placed: card.placed },
  loop: loop && { text: loop.text, state: loop.state },
  dbg: dbg && { model: dbg.model, ms: dbg.ms, cost: dbg.cost, thinking: dbg.thinking, refusal: dbg.refusal, error: dbg.error },
})
// the chats with characters go on from map to map: each map takes only what was said while it was the open one
export const pack = (s: Full): Saved => ({
  v: 4, lang: LANG, msgs: s.main.map(msg), chats: Object.fromEntries(Object.entries(s.chats).map(([k, v]) => [k, v.filter((m) => (m.at ?? 0) >= s.began).map(msg)])),
  cards: s.cards, loops: s.loops, friends: s.friends, crisis: s.crisis, back: s.back, acts: s.acts, cost: s.cost,
})
