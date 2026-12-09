// Earlier maps in this browser (the history icon, bottom left). "New map" and opening an old one file the current map here.
// Stored as localStorage thought-map-v3-history: [{ at, state }], newest first; empty maps and the demo are not kept.
import { t as tr } from './lang.ts'
import type { State } from './MapApp.tsx'

export type Entry = { at: number; state: State }
export const HISTORY = 'thought-map-v3-history'
export const MAX_KEPT = 30
const keep = (s: State) => !s.demo && s.msgs.some((m) => m.role === 'you')

export function file(list: Entry[], cur: State, at: number): Entry[] {
  if (!keep(cur)) return list
  return [{ at, state: cur }, ...list.filter((e) => !cur.sid || e.state.sid !== cur.sid)].slice(0, MAX_KEPT)
}
// open an earlier map: it leaves the list and the current one goes in
export function open(list: Entry[], sid: string, cur: State, at: number): { state: State; list: Entry[] } | null {
  const hit = list.find((e) => e.state.sid === sid)
  return hit ? { state: hit.state, list: file(list.filter((e) => e !== hit), cur, at) } : null
}
export function titleOf(s: State) {
  const t = s.msgs.find((m) => m.role === 'you' && !m.naming)?.text.replace(/\s+/g, ' ').trim() ?? ''
  if (!t) return tr('Empty map', '空白地圖')
  return t.length <= 60 ? t : `${t.slice(0, 60).replace(/\s+\S*$/, '')}…`
}
export const readHistory = (): Entry[] => {
  try {
    const v = JSON.parse(localStorage.getItem(HISTORY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
export const writeHistory = (list: Entry[]) => {
  try {
    localStorage.setItem(HISTORY, JSON.stringify(list))
  } catch {
    // full storage: keep the newest half
    localStorage.setItem(HISTORY, JSON.stringify(list.slice(0, Math.ceil(list.length / 2))))
  }
}
