// The three-day check-in (after Mezame's "Did it happen?"): a next step made today is asked about three days later,
// the answer becomes a new fact at the end of the spine, and the map keeps growing. No server: the map lives in this browser.
import { t } from './lang.ts'
export const DAY = 86_400_000
export const WAIT_DAYS = 3

export type Check = { due: number; asked?: number; answer?: 'yes' | 'partly' | 'not-yet'; note?: string; done?: number }
export type CC = { id: string; text: string; kind?: string; t?: number; at?: number; check?: Check }

export const checkFor = (made: number): Check => ({ due: made + WAIT_DAYS * DAY })

// next steps whose day has come, not answered yet, and not already asked about in the last day
export function dueSteps<T extends CC>(cards: T[], now: number): T[] {
  return cards.filter((c) => c.kind === 'NEXT' && c.check && !c.check.done && c.check.due <= now && (c.check.asked === undefined || now - c.check.asked >= DAY))
}
export const markAsked = <T extends CC>(c: T, now: number): T => ({ ...c, check: { ...(c.check ?? checkFor(now)), asked: now } })
export const snooze = <T extends CC>(c: T, now: number): T => ({ ...c, check: { due: now + WAIT_DAYS * DAY, answer: 'not-yet' } })

const uid = () => Math.random().toString(36).slice(2, 9)
// the answer, in their own words, as a new fact after the last one on the spine
export function answerCard(step: CC, answer: 'yes' | 'partly', note: string, facts: CC[], now: number) {
  const ranks = facts.filter((f) => f.kind === 'A').map((f) => f.at ?? 0)
  const at = (ranks.length ? Math.max(...ranks, ranks.length) : 0) + 1
  const text = note.trim() || t(`Did it: “${step.text}” — ${answer}`, `做了：「${step.text}」——${answer === 'yes' ? '有' : '做了一部分'}`)
  return { id: uid(), text, kind: 'A' as const, at, t: now, src: 'you' as const, from: undefined, stack: [] as string[], x: 0, y: 0 }
}

const pad = (n: number) => String(n).padStart(2, '0')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
// iCalendar lines are at most 75 octets: longer ones continue on the next line after a space (never inside a character)
const fold = (line: string) => {
  const out: string[] = []
  let cur = ''
  let n = 0
  for (const ch of line) {
    const b = new TextEncoder().encode(ch).length
    if (n + b > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
      n = 0
    }
    cur += ch
    n += b
  }
  return [...out, cur].join('\r\n ')
}
// One event at 19:00 local time (floating, so the person's own calendar keeps it at 7 pm wherever they are) on the due day.
export function icsFor(step: string, due: number, url: string): string {
  const d = new Date(due)
  const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const title = t(`Did it happen? — ${step.length > 60 ? step.slice(0, 59) + '…' : step}`, `做到了嗎？——${step.length > 40 ? step.slice(0, 39) + '…' : step}`)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thought map//v3//EN',
    'BEGIN:VEVENT',
    `UID:${uid()}-${day}@thought-map`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T190000`,
    `DTEND:${day}T191500`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(t(`Three days ago you planned: ${step}\nOpen your map to say how it went: ${url}`, `三天前你計畫：${step}\n打開你的地圖，說說進行得如何：${url}`))}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(fold)
    .join('\r\n')
}
