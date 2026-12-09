// What the person did and when (the study, Nicole 2026-12-09): a short event list saved with the map, so the back office can show a
// timeline and how long each part took. Only actions and a few details, never their words (those are in the map already).
export type Act = { at: number; e: string; d?: string }
let sink: ((a: Act) => void) | null = null
// MapApp points this at its state on every render
export const onAct = (f: (a: Act) => void) => {
  sink = f
}
export const act = (e: string, d?: string) => sink?.({ at: Date.now(), e, ...(d ? { d } : {}) })

// the time each part took, from the phase events (minutes, rounded); a part still going runs to the last event
export function partsOf(acts: Act[]): { part: string; min: number }[] {
  const marks = acts.filter((a) => ['chat-start', 'map', 'walk-end', 'ended'].includes(a.e))
  const end = acts.at(-1)?.at ?? 0
  return marks.map((m, i) => ({ part: m.e, min: Math.round(((marks[i + 1]?.at ?? end) - m.at) / 6000) / 10 }))
}
