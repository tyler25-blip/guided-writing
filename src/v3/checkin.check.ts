// node src/v3/checkin.check.ts
import assert from 'node:assert/strict'
import { answerCard, checkFor, DAY, dueSteps, icsFor, markAsked, snooze } from './checkin.ts'

const t0 = Date.UTC(2026, 10, 29, 12)
const step = { id: 'n1', text: 'ask him first thing what it’s about', kind: 'NEXT', t: t0, check: checkFor(t0) }
const facts = [
  { id: 'a1', text: 'Four people got laid off in March', kind: 'A', at: 1 },
  { id: 'a6', text: 'I keep replaying how he said it', kind: 'A', at: 6 },
]
assert.equal(step.check.due, t0 + 3 * DAY)
assert.deepEqual(dueSteps([step, ...facts], t0 + 2 * DAY), []) // not yet
assert.deepEqual(dueSteps([step], t0 + 3 * DAY).map((c) => c.id), ['n1']) // due
const asked = markAsked(step, t0 + 3 * DAY)
assert.deepEqual(dueSteps([asked], t0 + 3 * DAY + 2 * 3600_000), []) // asked today: not again
assert.deepEqual(dueSteps([asked], t0 + 4 * DAY).map((c) => c.id), ['n1']) // a day later: ask again
const later = snooze(step, t0 + 3 * DAY)
assert.equal(later.check!.due, t0 + 6 * DAY)
assert.deepEqual(dueSteps([later], t0 + 4 * DAY), [])
assert.deepEqual(dueSteps([{ ...step, check: { ...step.check, done: t0 } }], t0 + 9 * DAY), []) // answered: never again

const a = answerCard(step, 'partly', '  He wants to keep me, and he’s giving me a raise.  ', facts, t0 + 3 * DAY)
assert.equal(a.kind, 'A')
assert.equal(a.at, 7) // after the last fact on the spine
assert.equal(a.text, 'He wants to keep me, and he’s giving me a raise.')
assert.ok(answerCard(step, 'yes', '', facts, t0).text.includes('yes'))

const ics = icsFor('ask him first thing what it’s about', t0 + 3 * DAY, 'https://example.test/v3')
assert.ok(ics.startsWith('BEGIN:VCALENDAR'))
assert.ok(ics.includes('BEGIN:VEVENT') && ics.includes('END:VEVENT') && ics.trim().endsWith('END:VCALENDAR'))
assert.ok(ics.includes('SUMMARY:Did it happen? — ask him first thing'))
assert.ok(/DTSTART:\d{8}T190000/.test(ics)) // 19:00 local, floating time
assert.ok(ics.includes('https://example.test/v3'))
assert.ok(ics.includes('\r\n')) // iCalendar line endings
console.log('checkin ok')
