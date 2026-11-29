// The AI report (/v3/report): a saved v3 map turned into rounds, for the researcher.
// A round = the person's message(s) since the last AI reply + that reply, with the AI's private notes (what it heard, why it asked).
import type { Log, Msg, Notes, State } from './MapApp.tsx'

export type Round = { n: number; you: Msg[]; ai: Msg; notes?: Notes; offered: boolean; declined: boolean }
type Saved = Pick<State, 'msgs' | 'log'>

export function rounds(s: Saved): Round[] {
  const out: Round[] = []
  let you: Msg[] = []
  for (const m of s.msgs ?? []) {
    if (m.role === 'you') you.push(m)
    else {
      out.push({ n: out.length + 1, you, ai: m, notes: m.notes, offered: !!m.propose, declined: !!m.declined })
      you = []
    }
  }
  return out
}
// the first round where the AI offered to spread it out as a map
export const offeredAt = (r: Round[]) => r.find((x) => x.offered)
// how the chat became cards: the latest cards entry
export const cardsLog = (s: Saved) => (s.log ?? []).findLast((l): l is Extract<Log, { t: 'cards' }> => l.t === 'cards')
