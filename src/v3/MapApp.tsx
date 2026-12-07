// Thought map v2 (/map): chat (separate what happened / what you told yourself / what you felt, name the feeling, see it another way)
// → cards laid out on a canvas → connect them yourself → a summary built from your own cards. Greyscale on purpose.
// The AI calls go through brain.ts (checked there). If there is no key or no answer passes, the stubs below stand in.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isCrisis } from '../triggers.ts'
import { keepLook, LOOK } from './look.ts'
import { SHORT_FONT, shortOf, zoomLevel } from './zoomtext.ts'
import { copyId, isCopy, oneFact, origId } from './onefact.ts'
import { GlassDefs, glassStyle } from './Glass.tsx'
import { CHROMIUM } from './glass.ts'
import { DevPanel } from './dev.tsx'
import { loops } from './graph.ts'
import { afterNaming, demoBreak, demoComment, DEMO_CUSTOM, DEMO_OUTCOME, demoNewKind, demoSide, demoState, demoLines, demoMade, demoNotes, demoPair, MORE, NEW as DEMO_NEW, norm, SCRIPT } from './demo.ts'
import { ExplainPanel } from './ExplainPanel.tsx'
import { ask, askClose, askOther, askVia, askWhere, candidates, insertNew, otherKind, rewire, sayCircle, stages, through, walkPlan, walkWhy, type Hint, type Plan, type Why } from './walk.ts'
import { arrange, lay, makeCards } from './build.ts'
const laySpine = arrange // MapApp has its own `arrange` (the loose cards)
import { sizeOf } from './size.ts'
import { CardShape, sizeClass } from './Shape.tsx'
import { curve, routes, spine, type Box } from './spine.ts'
import { sideSpot as placeSide } from './sidespot.ts'
import { grid, heads, nextTo, ringRoom, snap } from './grid.ts'
import { answerCard, checkFor, DAY, dueSteps, icsFor, markAsked, snooze, type Check } from './checkin.ts'
import { cleanCustom, draftCard, keepCard, MAX_ABOUT, MAX_NAME, OLD, PERSONAS, PROFILE_CARD, PROFILES, personaName, profileImg, sideLabel, type Comment, type Custom, type Persona, type SideMeta } from './side.ts'
import { ai, getKey, hasServer, NEED_KEY, setDemo, setKey } from './link.ts'
import { describe, feels, fitView, freeSpot, freeSpotLinked, guessKind, LABEL, optionsFor, segments, summaryOf, tidyPiles, zoomAt, layered, type Kind, type Piles, type View } from './place.ts'
import { getConsent, newSid, saveConsent, upload, type Consent } from './cloud.ts'
import { file as fileMap, open as openOld, readHistory, writeHistory } from './history.ts'
import { ConsentModal, HistoryPanel, SharePanel } from './Study.tsx'
import './map.css'
import './looks.css'

type Src = 'you' | 'ai' | 'side' // 'ai' only exists in older saved maps; 'side' = a side comment the person invited (Part 2), never their own words
type Step = { when: string; will: string } // a Next step card: "When {when}, I will {will}."
export type Card = { id: string; text: string; src: Src; x: number; y: number; stack: string[]; kind?: Kind; names?: string[]; from?: number; at?: number; step?: Step; t?: number; pile?: Kind; beside?: string; side?: SideMeta; check?: Check; ring?: { x: number; y: number } } // ring = look=v3: where its copy sits on the loop's circle (onefact.ts), set by the layout; check = a next step's three-day check-in (Part 3); side = a side comment from an AI persona (draft until kept); pile = the pile it still lies in; from = index into msgs of the message it came from; at = story-time rank of a fact (1 = earliest, from the AI or the script); t = last edited; beside = the walk's card it was added beside (on a level with it)
export type Edge = { id: string; from: string; to: string; label?: string; by?: 'ai'; t?: number; cut?: boolean; loop?: boolean } // cut: the line the person chose to break the circle at; loop: on the circle when the map was laid out; by: drawn by "Lay it out for me" until the person keeps it; label: older maps only
// notes: the AI's private understanding after this reply (what material is there, the core, how they're stuck). Never shown in the chat.
export type Notes = { have: Record<string, boolean>; named?: boolean; deAsked?: number; core: string; stuck: string; help: string; ready: boolean; heard?: { kind: string; text: string }[]; asked_because?: string } // heard / asked_because: for the AI report (/v3/report); older saves lack them
export type Msg = { role: 'you' | 'ai'; text: string; propose?: boolean; declined?: boolean; notes?: Notes; options?: string[]; naming?: boolean; why?: Why } // why: the demo presenter's popup for this reply; propose: the AI offers a map; options: two words offered for the feeling; naming: the person's chosen words
type Phase = 'chat' | 'layout' | 'map'
// inviting a side comment: choose a persona (or describe one: step 'custom'), then pick a thought/feeling card (on) and a fact (fact) on the map
export type Commenting = { step: 'persona' | 'custom' | 'pick' | 'thinking' | 'error'; persona?: Persona; custom?: Custom; on?: string; fact?: string }
// risk: something they wrote sounded like hopelessness or self-harm → no map, no summary; support numbers instead
// log: every AI decision on this map, for the back office (/map/admin). Stays in this browser like the map.
export type Made = { id: string; text: string; kind: string; from: number; at?: number; why: string }
export type Log =
  | { t: 'cards'; at: number; notes?: Notes; made: Made[]; skipped: { text: string; why: string }[]; fallback?: boolean; since?: number }
  | { t: 'arrange'; at: number; groups: { name: string; ids: string[] }[]; lines: { id: string; from: string; to: string; label: string }[] }
  | { t: 'label'; at: number; edge: string; from: string; to: string; label: string } // older maps only
  | { t: 'stack'; at: number; pairs: { a: string; b: string }[] }
  | { t: 'loop'; at: number; edges: string[]; note: string; breakEdge: string } // older maps only
  | { t: 'break'; at: number; edge: string; question: string; example: string; card: string; what: string; when: string; where: string }
  | { t: 'summary'; at: number; restate: string; stuck: string; step: string }
  | { t: 'risk'; at: number; where: string; text: string }
  | { t: 'comment'; at: number; persona: string; on: string; fact: string; text?: string; trap?: string; failed?: string[] } // a side comment asked for; failed = why none came (for the AI report)
  | { t: 'close'; at: number; level: Hint; how: 'tap' | 'new' | 'offered' | 'none'; from: string; to: string; guess: string } // how the circle was closed: at which hint level, and whether it matches the program's guess
// spreadAt: how many messages had been sent when the cards were made; areas: column titles; mode: how the person chose to arrange
// demo: the scripted story (/map?demo), demoStep: the next script line; piles: where the piles lie (manual layout); view: pan and zoom
// walk: the guided map is running (step = its stage, see walk.ts); pick = where the person chose to break the circle; hint = how much help closing the circle has taken so far; added = they already wrote "somewhere new" once (one is the limit, so this step always ends); via = a card they added beside another and then tapped: the open line now starts from it
export type State = { sid?: string; phase: Phase; msgs: Msg[]; cards: Card[]; edges: Edge[]; ended: boolean; mode?: 'auto' | 'manual'; risk?: boolean; log?: Log[]; spreadAt?: number; areas?: { name: string; x: number; y: number }[]; demo?: boolean; demoStep?: number; piles?: Piles; view?: View; walk?: { step: number; pick?: 'DE' | 'NEXT'; hint?: Hint; added?: boolean; via?: string } }
export const KEY = 'thought-map-v3'
type Set = (f: (s: State) => State) => void
type Entry = Log extends infer L ? (L extends Log ? Omit<L, 'at'> : never) : never
const logIt = (set: Set, e: Entry) => set((p) => ({ ...p, log: [...(p.log ?? []), { ...e, at: Date.now() } as Log] }))

// a card's width follows its text (size.ts); its height is measured once drawn
const wOf = (c: { text: string; kind?: Kind; side?: unknown }) => sizeOf(c).w
// the guided walk's question box: docked on the right only when the board is at least this wide; the picking box's height when docked at the bottom
const WIDE = 1100
const PICK_H = 300
// the short kind tag on a card (the design system's tags); LABEL stays the long name in menus and row labels
const TAG: Record<Kind, string> = { A: 'What happened', B: 'Thought', C: 'Felt', DE: 'Another way', NEXT: 'Next step' }
const uid = () => Math.random().toString(36).slice(2, 9)
const fresh = (): State => ({ sid: newSid(), phase: 'chat', msgs: [], cards: [], edges: [], ended: false }) // sid: this map's id in the study cloud and the history
// /map?demo opens the scripted story, fresh; the address is tidied after the first render so a reload keeps going from the saved state
const ENTER_DEMO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')
const load = (): State => {
  if (ENTER_DEMO) return { ...fresh(), demo: true, demoStep: 0 }
  try {
    const st: State = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    return { ...st, sid: st.sid ?? newSid(), cards: dated(st.cards) }
  } catch {
    return fresh()
  }
}

const plain = (cards: Card[]) => cards.map(({ id, text, kind }) => ({ id, text, kind }))
export const lastNotes = (msgs: Msg[]) => msgs.findLast((m) => m.notes)?.notes
const nextCard = (when: string, will: string, x: number, y: number): Card => {
  const [w, i] = [when, will].map((t) => t.trim().replace(/[.,;]+$/, ''))
  return { id: uid(), text: `When ${w}, I will ${i}.`, src: 'you', kind: 'NEXT', step: { when: w, will: i }, x, y, stack: [], t: Date.now() }
}

// every next step carries its check-in date (three days after it was made); older saved maps get one on load
const undated = (cards: Card[]) => cards.some((c) => c.kind === 'NEXT' && !c.check)
const dated = (cards: Card[]) => (undated(cards) ? cards.map((c) => (c.kind === 'NEXT' && !c.check ? { ...c, check: checkFor(c.t ?? Date.now()) } : c)) : cards)

// "Add to calendar": a one-event .ics for the check-in day at 7 pm; the note says which day for two seconds
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
function CalButton({ card }: { card: Card }) {
  const [note, setNote] = useState('')
  const due = card.check?.due ?? (card.t ?? Date.now()) + 3 * DAY
  const save = () => {
    const url = location.origin + import.meta.env.BASE_URL + 'v3'
    const blob = new Blob([icsFor(card.text, due, url)], { type: 'text/calendar' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'did-it-happen.ics' })
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    setNote(`Reminder saved for ${WEEKDAY[new Date(due).getDay()]} 7 pm`)
    setTimeout(() => setNote(''), 2000)
  }
  return (
    <span className="tm3-cal">
      <button onClick={save} title="A reminder in your own calendar, three days from when you made this step">
        Add to calendar
      </button>
      {note && <span className="tm3-calnote">{note}</span>}
    </span>
  )
}

// --- stubs: used when the AI is unavailable ---------------------------------------------------
// the AI's invitations to see it another way, in order: evidence, logic, a new belief (up to three; the person says every answer themselves)
const INVITE = /doesn.t quite fit|actually look like|want them to tell themselves/
const stubReply = (msgs: Msg[]): Msg => {
  const mine = msgs.filter((m) => m.role === 'you' && !m.naming)
  const kinds = new Set(mine.flatMap((m) => m.text.split(/(?<=[.!?])\s+/).map(guessKind)))
  const offered = msgs.filter((m) => m.options?.length).length
  const asked = msgs.filter((m) => m.role === 'ai' && INVITE.test(m.text)).length
  if (msgs.at(-1)?.naming) return { role: 'ai', text: 'Thank you for putting a word to it. Is there anything about this that doesn’t quite fit that thought?' }
  // a feeling in the latest message that has no name yet → two different words to choose from
  if (feels(mine.at(-1)?.text ?? '') && offered < 2) return { role: 'ai', text: 'That sounds like the feeling underneath all this. If you put a word to it, which is closer?', options: offered ? ['afraid', 'ashamed'] : ['dread', 'overwhelmed'] }
  const lastAi = msgs.findLast((m) => m.role === 'ai')?.text ?? ''
  if (asked && INVITE.test(lastAi)) {
    if (asked === 1) return { role: 'ai', text: 'That is something that does not fit the thought, and it came from you. When you imagine it going wrong, what would that actually look like?' }
    if (asked === 2) return { role: 'ai', text: 'So that is how it would really look. If a friend had this thought, what would you want them to tell themselves?' }
    return { role: 'ai', text: 'That is a kinder way to hold it, and it is yours. I think we have enough to lay this out.', propose: true }
  }
  if (asked) return { role: 'ai', text: 'Thanks for adding that. I think we have enough to lay this out.', propose: true }
  if (kinds.has('A') && kinds.has('B') && kinds.has('C')) return { role: 'ai', text: 'There are quite a few threads here now, and they are all yours. I think we have enough to lay this out.', propose: true }
  if (!kinds.has('B')) return { role: 'ai', text: 'That is what is coming up for you. When it comes back, what goes through your mind?' }
  if (!kinds.has('C')) return { role: 'ai', text: 'So there is a thought that keeps returning. How does that leave you feeling?' }
  return { role: 'ai', text: 'Thank you. What happened right before it started?' }
}
// one card per sentence, whole sentences only (delete-only by construction); the message right after one of the AI's invitations is the person's own D/E
const stubCards = (msgs: Msg[]) => {
  let n = 0
  let de = false
  const out: { text: string; kind: Kind; from: number; why: string }[] = []
  for (const m of msgs) {
    if (m.role === 'ai') de = INVITE.test(m.text)
    else if (!m.naming) {
      n++
      for (const t of m.text.split(/(?<=[.!?。！？])\s*/).map((x) => x.trim()).filter(Boolean)) out.push({ text: t, kind: de ? 'DE' : guessKind(t), from: n, why: 'fallback: the AI was unavailable, sentences split by the program' })
      de = false
    }
  }
  return out.slice(0, 10)
}
// each A to the next B, each B to the next C, a DE to the B before it (message order)
const stubArrange = (cards: { id: string; kind?: Kind }[]) =>
  cards.flatMap((c, i) => {
    const to = (k: Kind) => cards.slice(i + 1).find((x) => x.kind === k)
    const t = c.kind === 'A' ? to('B') : c.kind === 'B' ? to('C') : undefined
    const b = c.kind === 'DE' ? cards.slice(0, i).findLast((x) => x.kind === 'B') : undefined
    return t ? [{ from: c.id, to: t.id }] : b ? [{ from: b.id, to: c.id }] : []
  })
// "Arrange for me" on the map: cards that have a line stay where the person put them; the rest are laid out in rows (A, B, C, DE, Next),
// to the right of the connected cards (or alone, when nothing is connected yet)
export function arrangeLoose(st: State, size: { w: number; h: number }): State | null {
  const linked = new Set(st.edges.flatMap((e) => [e.from, e.to]))
  const loose = st.cards.filter((c) => !linked.has(c.id))
  if (!loose.length) return null
  const fixed = st.cards.filter((c) => linked.has(c.id))
  const r = layered(loose.map((c) => ({ id: c.id, text: c.text, kind: c.kind })), [])
  const LBL = 170 // room for the row labels
  const ox = fixed.length ? Math.max(...fixed.map((c) => c.x + wOf(c))) + 120 + LBL : LBL
  const oy = fixed.length ? Math.min(...fixed.map((c) => c.y)) : 0
  const pos = Object.fromEntries(loose.map((c) => [c.id, { x: r.pos[c.id].x + ox, y: r.pos[c.id].y + oy }]))
  const cards = st.cards.map((c) => (pos[c.id] ? { ...c, ...pos[c.id], pile: undefined } : c))
  const rows = new Map<string, number>()
  for (const c of loose) rows.set(c.kind ?? 'A', Math.min(rows.get(c.kind ?? 'A') ?? Infinity, pos[c.id].y))
  const areas = [...(fixed.length ? (st.areas ?? []) : []), ...[...rows].map(([k, y]) => ({ name: LABEL[k as Kind], x: ox - LBL + 16, y }))]
  const boxes = [...cards.map((c) => ({ x: c.x, y: c.y, ...sizeOf(c) })), ...areas.map((a) => ({ x: a.x, y: a.y, w: 0, h: 0 }))]
  return { ...st, cards, areas, piles: cards.some((c) => c.pile) ? st.piles : undefined, view: { ...fitView(boxes, size.w, size.h), n: Date.now() } }
}

const SAFE = 'Something you wrote sounds really heavy. The map can wait. Please talk to someone now: the numbers are under “Get support”.'

export default function MapApp() {
  const [s, setS] = useState<State>(load)
  setDemo(!!s.demo) // before any child asks the AI: in demo mode nothing ever does
  const set = (f: (s: State) => State) => setS((p) => tidyPiles(f(p)))
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(s))
  }, [s])
  // the study: consent on first visit; with it, the map is uploaded about 2 s after each change (never the demo)
  const [consent, setConsent] = useState<Consent | null>(getConsent)
  const keepConsent = (c: Consent) => (saveConsent(c), setConsent(c))
  const [sharePop, setSharePop] = useState(false)
  const [hist, setHist] = useState(false)
  useEffect(() => {
    if (!consent?.share || s.demo || !s.sid || !s.msgs.length) return
    const sid = s.sid
    const t = setTimeout(() => void upload(sid, consent.name, s).then((ok) => ok && !consent.sids.includes(sid) && keepConsent({ ...consent, sids: [...consent.sids, sid] })), 2000)
    return () => clearTimeout(t)
  }, [s, consent])
  // a next step made anywhere (the chat's cards, the walk, a loop line, a kept side comment) gets its check-in date
  if (undated(s.cards)) setS((p) => ({ ...p, cards: dated(p.cards) })) // adjusting state while rendering, before anything is drawn
  useEffect(() => {
    if (ENTER_DEMO) history.replaceState(null, '', location.pathname + keepLook(location.search))
  }, [])
  const [toast, setToast] = useState('')
  const [crisis, setCrisis] = useState(false)
  const [summary, setSummary] = useState(false)
  const [fitAll, setFitAll] = useState(0) // bumped to fit every card in view (MapCanvas) as the summary opens
  const [talk, setTalk] = useState(() => s.phase !== 'map') // the conversation pane; shut once the map is laid out
  const [help, setHelp] = useState(false)
  const [focus, setFocus] = useState<{ msg: number; text: string } | null>(null) // the message a clicked card came from, and the card's words
  const [keyOpen, setKeyOpen] = useState(false)
  const [needKey, setNeedKey] = useState(false)
  const [demoMenu, setDemoMenu] = useState(false)
  const [comment, setComment] = useState<Commenting | null>(null)
  // the three-day check-in: one next step whose day has come, asked once a day (Part 3)
  const [checkin, setCheckin] = useState<null | { id: string; step: 'ask' | 'note' | 'notyet'; answer?: 'yes' | 'partly' }>(null)
  useEffect(() => {
    if (s.phase !== 'map' || s.risk || s.walk) return
    const now = Date.now()
    const due = dueSteps(s.cards.filter((c) => !c.side?.draft), now)[0]
    if (!due) return
    setS((st) => ({ ...st, cards: st.cards.map((c) => (c.id === due.id ? markAsked(c, now) : c)) })) // asked today: not again until tomorrow
    setCheckin({ id: due.id, step: 'ask' })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // their answer, in their own words, becomes the newest fact on the spine; the step points to it
  const answer = (id: string, ans: 'yes' | 'partly', note: string) => {
    if (risky(note, 'check-in')) return setCheckin(null)
    const now = Date.now()
    setS((st) => {
      const step = st.cards.find((c) => c.id === id)
      if (!step) return st
      const card: Card = answerCard(step, ans, note, st.cards, now)
      // lay the spine with the cards' real heights (a fact row is centred on them, and its arrows only join cards on one line):
      // the cards on the canvas are measured, the new one through an invisible copy with the same text and width
      const layer = document.querySelector('.tm-layer')
      const probe = Object.assign(document.createElement('div'), { className: 'tm-card tm3-card is-A' })
      Object.assign(probe.style, { visibility: 'hidden', width: `${wOf(card)}px`, ...(LOOK === 'v2' ? { height: `${sizeOf(card).h}px` } : {}), left: '-9999px', top: '0' })
      probe.innerHTML = `<span class="tm-text"></span><button class="tm-kind">${TAG.A}</button>`
      probe.firstElementChild!.textContent = card.text
      layer?.append(probe)
      const newH = layer ? probe.offsetHeight : undefined
      probe.remove()
      const real = (cid: string) => (cid === card.id ? newH : document.querySelector<HTMLElement>(`[data-card="${cid}"]`)?.offsetHeight) || sizeOf(st.cards.find((c) => c.id === cid) ?? card).h
      const next = laySpine({ ...st, cards: [...st.cards.map((c) => (c.id === id ? { ...c, check: { ...c.check!, answer: ans, note: note.trim(), done: now } } : c)), card], edges: [...st.edges, { id: uid(), from: id, to: card.id }] }, real)
      const boxes = next.cards.map((c) => ({ x: c.x, y: c.y, w: wOf(c), h: real(c.id) }))
      const board = document.querySelector<HTMLElement>('.tm-board') // the canvas as it is now (the conversation pane and the demo panel take room)
      return { ...next, view: { ...fitView(boxes, board?.clientWidth ?? innerWidth - (talk ? paneW : 0), board?.clientHeight ?? innerHeight - 60, 60, 1), n: now } }
    })
    setCheckin(null)
  }
  // demo: every next step comes due now, and the first one is asked about
  const pretend = () => {
    const now = Date.now()
    const first = s.cards.find((c) => c.kind === 'NEXT' && !c.side?.draft)
    if (!first) return
    setS((st) => ({ ...st, cards: st.cards.map((c) => (c.kind !== 'NEXT' || c.side?.draft ? c : c.id === first.id ? markAsked({ ...c, check: { due: now - 1 } }, now) : { ...c, check: { due: now - 1 } })) }))
    setSummary(false)
    setComment(null)
    setDemoMenu(false)
    setCheckin({ id: first.id, step: 'ask' })
  }
  const later = (id: string, letGo: boolean) => {
    const now = Date.now()
    setS((st) => ({ ...st, cards: st.cards.map((c) => (c.id !== id ? c : letGo ? { ...c, check: { ...c.check!, answer: 'not-yet' as const, done: now } } : snooze(c, now))) }))
    setCheckin(null)
  }
  // demo presenter's explanations: an always-visible panel on the right that follows the current step (see ExplainPanel); remembered
  const [explain, setExplainRaw] = useState(() => localStorage.getItem('tm-explain') === '1')
  const setExplain = (on: boolean) => (setExplainRaw(on), localStorage.setItem('tm-explain', on ? '1' : '0'))
  const plan = s.walk ? walkPlan(s.cards, s.edges) : null
  const panel = s.demo && explain && !summary // the panel and the summary sheet would overlap
  const current = ((): { key: string; why: Why } | null => {
    if (!panel) return null
    if (s.phase === 'chat') {
      const i = s.msgs.length - 1
      const m = s.msgs[i]
      return m?.role === 'ai' && m.why ? { key: `m${i}`, why: m.why } : null
    }
    if (checkin) return { key: `ci${checkin.id}${checkin.step}`, why: { what: 'Three days later, the map asks how the step went.', mech: 'Did it happen? The answer becomes a new fact, so the story continues on the same line.', ai: 'Asked one question. Did not judge the outcome or add advice.' } }
    const draft = s.cards.findLast((c) => c.side?.draft)
    if (draft?.side) return { key: `side${draft.id}`, why: { what: draft.side.persona === 'custom' ? `They described a voice of their own (“${personaName('custom', draft.side.custom)}”) and invited its side comment.` : `They invited a side comment from ${personaName(draft.side.persona).replace(/^(?!A )/, 'the ').toLowerCase()}.`, mech: 'A second voice, clearly marked. The trap is named in plain words, never as a label.', ai: 'Wrote one card in that voice. It stays a draft until they keep it.' } }
    const w = plan && s.walk && walkWhy(plan, s.walk.step, s.cards, s.walk.hint)
    return w ? { key: `w${s.walk!.step}h${s.walk!.hint ?? 0}`, why: w } : null
  })()
  // labels light up as collected: from the replies in the chat, and on the map from the kinds of the cards the walk has brought out
  const collected = new Set<Kind>(s.msgs.flatMap((m) => m.why?.got ?? []))
  if (s.phase === 'map') {
    const st = plan && s.walk ? stages(plan) : null
    const upto = plan && s.walk ? new Set(plan.path.slice(0, s.walk.step + 1)) : null
    for (const c of s.cards) {
      if (!c.kind) continue
      const k = c.kind as Kind
      const reached = !plan || !s.walk || !st || !upto ? true : upto.has(c.id) || (!!s.walk.pick && k === s.walk.pick && s.walk.step >= st.placed) || (!!s.walk.pick && k === otherKind(s.walk.pick) && s.walk.step >= st.rest)
      if (reached) collected.add(k)
    }
  }
  const [asking, setAsking] = useState(false) // "Before you go, is there one small thing…"
  const [undo, setUndo] = useState<State | null>(null) // the map as it was before "Arrange for me"
  // the conversation pane's width, dragged by its edge and remembered
  const [paneW, setPaneW] = useState(() => {
    try {
      return Number(localStorage.getItem('tm-pane-w')) || 380
    } catch {
      return 380
    }
  })
  const resize = (e: React.PointerEvent) => {
    e.preventDefault()
    const x0 = e.clientX
    const w0 = paneW
    let w = w0
    const move = (ev: PointerEvent) => setPaneW((w = Math.min(Math.max(280, w0 + ev.clientX - x0), innerWidth - 360)))
    const up = () => (removeEventListener('pointermove', move), removeEventListener('pointerup', up), localStorage.setItem('tm-pane-w', String(Math.round(w))))
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
  }
  const arrange = () => {
    const next = arrangeLoose(s, { w: innerWidth - (talk ? paneW : 0), h: innerHeight })
    if (!next) return say('Every card already has a line, so there is nothing to arrange.')
    setUndo(s)
    setS(next)
    logIt(set, { t: 'arrange', groups: [], lines: [] })
  }
  const noKeyNag = useRef(false) // "Not now" keeps the notice away until a key is saved
  useEffect(() => {
    const on = () => !noKeyNag.current && setNeedKey(true) // never fires in demo mode (ai() is silent there)
    addEventListener(NEED_KEY, on)
    return () => removeEventListener(NEED_KEY, on)
  }, [])
  const say = (t: string) => (setToast(t), setTimeout(() => setToast(''), 2200))
  const reset = () => (setComment(null), setSummary(false), setFocus(null), setTalk(true), setAsking(false), setUndo(null), setHist(false))
  // "New map": the current map goes into the history (bottom left) first
  const restart = () => {
    if (!s.demo) writeHistory(fileMap(readHistory(), s, Date.now()))
    reset()
    setS(s.demo ? demoState('chat') : fresh())
  }
  const openEarlier = (sid: string) => {
    const o = openOld(readHistory(), sid, s, Date.now())
    if (!o) return
    writeHistory(o.list)
    reset()
    setS(o.state)
  }
  // any text the person writes
  const risky = (t: string, where = 'chat') => isCrisis(t) && (set((p) => ({ ...p, risk: true })), logIt(set, { t: 'risk', where: `${where} (risk words)`, text: t }), setCrisis(true), true)
  const openSource = (c: Card) => {
    if (c.from === undefined || !s.msgs[c.from]) return
    setFocus({ msg: c.from, text: c.text })
    setTalk(true)
  }
  // end the map: log what the summary shows (for the back office), then show it
  const end = (cards: Card[] = s.cards) => {
    const sum = summaryOf(cards.filter((c) => !c.side), s.edges) // side comments are not the person's words: not in their summary
    set((p) => ({ ...p, ended: true, cards, walk: undefined }))
    logIt(set, { t: 'summary', restate: s.risk ? 'risk state: support text shown instead of a summary' : describe(sum), stuck: '', step: sum.next.join(' / ') })
    setAsking(false)
    if (s.risk) setSummary(true)
    else openSummary()
  }
  // the summary: the whole map is fitted in view, then the sheet opens
  const openSummary = () => {
    if (s.phase === 'map') setFitAll((n) => n + 1)
    setSummary(true)
  }
  // missing-key notice: in the chat it sits just above the input box, on the map at the top centre
  const notice = needKey && !keyOpen && (
    <div className="tm-needkey" role="status">
      The AI needs an Anthropic API key to answer.
      <button className="solid" onClick={() => setKeyOpen(true)}>
        Add your key
      </button>
      <button onClick={() => ((noKeyNag.current = true), setNeedKey(false))}>Not now</button>
    </div>
  )
  // the demo menu (any build): jump to a screen of the story
  const jump = (to: 'chat' | 'laid' | 'summary') => {
    setS(demoState(to))
    setSummary(to === 'summary')
    setTalk(to === 'chat')
    setFocus(null)
    setAsking(false)
    setDemoMenu(false)
    setComment(null)
  }
  // the demo is remembered with the map; this is the way out: an empty map with the real AI
  const leaveDemo = () => {
    setS(fresh())
    setSummary(false)
    setTalk(true)
    setFocus(null)
    setAsking(false)
    setUndo(null)
    setComment(null)
    setCheckin(null)
    setDemoMenu(false)
    if (!getKey()) void hasServer().then((on) => on || setKeyOpen(true)) // no key and no local server: ask for a key right away
  }
  // the cards on the map right now: during the guided walk only the ones it has brought out (facts come first, so a side
  // comment can be invited once a thought or feeling is out too)
  const onMap = plan && s.walk ? s.cards.filter((c) => c.side || plan.path.slice(0, s.walk!.step + 1).includes(c.id)) : s.cards
  const finish = () => (s.risk || s.cards.some((c) => c.kind === 'NEXT' && !c.side) ? end() : setAsking(true))
  return (
    <div className={`tm${LOOK === 'base' ? '' : ` look-${LOOK}`}${s.phase === 'map' ? (talk ? ' talk-open' : '') : ' solo'}${panel ? ' has-panel' : ''}`}>
      <aside className={`tm-left${talk || s.phase !== 'map' ? '' : ' shut'}`} aria-label="Conversation" style={s.phase === 'map' ? { width: paneW } : undefined}>
        <Chat s={s} set={set} risky={risky} onRisk={() => setCrisis(true)} say={say} ro={s.phase !== 'chat'} focus={focus} notice={s.phase === 'chat' && notice} />
        {s.phase === 'map' && <div className="tm-resize" role="separator" aria-orientation="vertical" aria-label="Drag to resize the conversation" onPointerDown={resize} />}
      </aside>
      <div className="tm-right">
        <div className="tm-top">
          {s.phase === 'map' ? (
          <button className="tm-conv" aria-pressed={talk} onClick={() => setTalk(!talk)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
            </svg>
            Conversation
          </button>
          ) : (
            <span />
          )}
          <span className="tm-actions">
            {s.risk && (
              <button className="solid" onClick={() => setCrisis(true)}>
                Get support
              </button>
            )}
            {s.phase === 'map' && !s.ended && undo && (
              <button onClick={() => (setS(undo), setUndo(null))} title="Put the cards back where they were">
                Undo arrange
              </button>
            )}
            {s.phase === 'map' && !s.ended && !s.risk && !s.walk && (
              <button onClick={arrange} title="Cards you have connected stay put; the others are laid out for you">
                Arrange for me
              </button>
            )}
            {s.phase === 'map' && !s.ended && (
              <button className="solid" onClick={finish}>
                That’s enough for now
              </button>
            )}
            {s.phase === 'map' && !s.risk && !comment && onMap.some((c) => c.kind === 'A') && onMap.some((c) => !c.side && (c.kind === 'B' || c.kind === 'C')) && (
              <button onClick={() => setComment({ step: 'persona' })} title="Invite an AI persona to comment on one thought and one thing that happened">
                Side comment
              </button>
            )}
            {s.phase === 'map' && s.ended && <button onClick={openSummary}>Summary</button>}
            {(s.ended || s.phase !== 'chat' || s.msgs.length > 0) && <button onClick={restart}>New map</button>}
            <button className="tm-keybtn" onClick={() => setKeyOpen(true)} title="Your Anthropic API key">
              AI key
            </button>
          </span>
        </div>
        {s.phase === 'layout' && <Layout s={s} set={set} done={() => setTalk(false)} />}
        {s.phase === 'map' && <MapCanvas key={JSON.stringify(s.view)} s={s} set={set} risky={risky} onOpen={openSource} onPick={(c) => talk && openSource(c)} plan={plan} onFinish={(cards) => (s.risk || cards.some((c) => c.kind === 'NEXT' && !c.side) ? end(cards) : setAsking(true))} fitAll={fitAll} comment={comment} setComment={setComment} />}
        {s.phase === 'map' && s.ended && !summary && (
          <button className="tm-pinned" onClick={openSummary} title="Open the summary">
            <span className="tm-tag">Tonight’s summary</span>
            {s.risk ? '…' : summaryOf(s.cards.filter((c) => !c.side), s.edges).names.join(' · ') || 'Open'}
          </button>
        )}
        {s.phase === 'map' && (
          <button className="tm-q" aria-label="Help" aria-pressed={help} onClick={() => setHelp(!help)}>
            ?
          </button>
        )}
        {help && s.phase === 'map' && (
          <p className="tm-help">
            Drag a card to move it · drag a dot on its edge to another card to connect · drop a card onto another to stack · select a card, then the eye shows where it came from · double-click a card to edit, the canvas to add · click a line to keep or remove it · drag the canvas or scroll to pan, pinch or ⌘/Ctrl + scroll to zoom
          </p>
        )}
      </div>
      {keyOpen && <KeyPanel close={() => (setKeyOpen(false), setNeedKey(false), getKey() && (noKeyNag.current = false))} />}
      {s.phase !== 'chat' && notice}
      {asking && (
        <NextAsk
          risky={risky}
          add={(when, will) => {
            const low = s.cards.reduce((m, c) => (c.y > m.y ? c : m), s.cards[0] ?? { x: 60, y: 0 })
            const at = freeSpot(s.cards.map((c) => ({ x: c.x, y: c.y, h: 110 })), low.x, low.y)
            end([...s.cards, nextCard(when, will, at.x, at.y)])
          }}
          skip={() => end()}
        />
      )}
      {summary && <Summary s={s} close={() => setSummary(false)} />}
      {checkin && s.cards.some((c) => c.id === checkin.id) && <CheckIn s={s} at={checkin} set={setCheckin} answer={answer} later={later} />}
      {crisis && <Referral close={() => setCrisis(false)} />}
      <div className="tm-corner">
        <button className="tm-histbtn" aria-label="Earlier maps" title="Earlier maps" aria-expanded={hist} onClick={() => (setHist(!hist), setSharePop(false))}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l3 2" />
          </svg>
        </button>
        {!s.demo && consent && (
          <button className={`tm-share${consent.share ? ' on' : ''}`} aria-expanded={sharePop} onClick={() => (setSharePop(!sharePop), setHist(false))}>
            {consent.share ? `Sharing as ${consent.name}` : 'Not shared'}
          </button>
        )}
      {s.demo && (
        <div className="tm-demo">
          {demoMenu && (
            <div className="tm-demomenu" role="menu">
              <button role="menuitemcheckbox" aria-checked={explain} className={explain ? 'solid' : ''} onClick={() => (setExplain(!explain), setDemoMenu(false))}>
                Explanations: {explain ? 'on' : 'off'}
              </button>
              {(['chat', 'laid', 'summary'] as const).map((to) => (
                <button key={to} role="menuitem" onClick={() => jump(to)}>
                  {{ chat: 'Start chat', laid: 'Map — guided walk', summary: 'Summary' }[to]}
                </button>
              ))}
              <button role="menuitem" disabled={s.phase !== 'map' || !!s.walk || !s.cards.some((c) => c.kind === 'NEXT' && !c.side?.draft)} onClick={pretend}>
                Pretend 3 days passed
              </button>
              <button role="menuitem" onClick={() => (setDemoMenu(false), setCrisis(true))}>
                Show crisis card
              </button>
              <a role="menuitem" className="tm-menulink" href={`${import.meta.env.BASE_URL}v3/report`} target="_blank" rel="noopener" onClick={() => setDemoMenu(false)}>
                AI report ↗
              </a>
              <button role="menuitem" onClick={leaveDemo} title="Start an empty map that talks to the real AI (your key, or this computer's server)">
                Leave demo
              </button>
            </div>
          )}
          <button className="tm-demotag" aria-expanded={demoMenu} onClick={() => setDemoMenu(!demoMenu)}>
            Demo
          </button>
        </div>
      )}
      </div>
      {hist && <HistoryPanel list={readHistory()} pick={openEarlier} close={() => setHist(false)} />}
      {sharePop && consent && <SharePanel c={consent} set={keepConsent} close={() => setSharePop(false)} />}
      {!s.demo && !consent && <ConsentModal done={keepConsent} />}
      {panel && <ExplainPanel collected={collected} current={current} />}
      {toast && <div className="tm-toast">{toast}</div>}
      {import.meta.env.DEV && !s.demo && <DevPanel s={s} setS={setS} openSummary={setSummary} crisis={() => setCrisis(true)} pane={setTalk} />}
    </div>
  )
}

// --- 1 · chat (left pane) ----------------------------------------------------------------------
function Chat({ s, set, risky, onRisk, say, ro, focus, notice }: { s: State; set: Set; risky: (t: string, where?: string) => boolean; onRisk: () => void; say: (t: string) => void; ro: boolean; focus: { msg: number; text: string } | null; notice?: React.ReactNode }) {
  // demo mode: the box is pre-filled with the script's next line (editable); anything else the person writes gets the program stubs
  const cur = s.demo ? (s.demoStep ?? 0) : -1
  const step = SCRIPT[cur]
  const [edited, setEdited] = useState<{ at: number; text: string } | null>(null)
  const draft = edited && edited.at === cur ? edited.text : (step?.p ?? '')
  const setDraft = (text: string) => setEdited({ at: cur, text })
  const [typing, setTyping] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [s.msgs.length, typing])
  useEffect(() => {
    if (focus) document.getElementById(`tm-m-${focus.msg}`)?.scrollIntoView({ block: 'center' })
  }, [focus])
  const last = s.msgs.at(-1)
  const declines = s.msgs.filter((m) => m.declined).length
  const propose = !ro && !s.risk && !typing && last?.role === 'ai' && last.propose && !last.declined && declines < 2 // the AI offers; at most twice declined
  const chips = !ro && !s.risk && !typing && last?.role === 'ai' && last.options?.length ? last.options : null
  // ask the AI for its next reply to this chat
  const reply = async (msgs: Msg[], risk: boolean, text: string, scripted?: { msg: Msg; next: number }) => {
    setTyping(true)
    const r = s.demo ? await new Promise<null>((done) => setTimeout(() => done(null), 700)) : await ai<{ reply: string; options: string[]; propose: boolean; risk: boolean; notes?: Notes }>('reply', { msgs: msgs.map(({ role, text, declined, naming }) => ({ role, text, declined, naming })), risk })
    setTyping(false)
    if (r?.risk && !s.risk) {
      set((p) => ({ ...p, risk: true })) // the AI heard it even without the words
      logIt(set, { t: 'risk', where: 'chat (AI judged it, no risk words)', text })
      onRisk()
    }
    const out: Msg = r ? { role: 'ai', text: r.reply, propose: r.propose && !r.risk, notes: r.notes, options: r.options?.length && !r.risk ? r.options : undefined } : risk ? { role: 'ai', text: SAFE } : (scripted?.msg ?? stubReply(msgs))
    set((p) => ({ ...p, msgs: [...p.msgs, out], ...(scripted && !risk ? { demoStep: scripted.next } : {}) }))
  }
  const send = async () => {
    const text = draft.trim()
    if (!text || typing) return
    setDraft('')
    const risk = risky(text) || !!s.risk
    const msgs: Msg[] = [...s.msgs, { role: 'you', text }]
    set((p) => ({ ...p, msgs }))
    const hit = step && norm(text) === norm(step.p) ? step : undefined // the scripted line was sent as it is
    await reply(msgs, risk, text, hit && { msg: { role: 'ai', text: hit.ai, options: hit.options, propose: hit.propose, why: hit.why, notes: demoNotes(cur) }, next: cur + 1 })
  }
  // the person chose a word (or two) for the feeling: it goes in as their message, and the AI answers without any typed text
  const name = (words: string[]) => {
    if (words.some((w) => risky(w, 'naming the feeling'))) return
    const msgs: Msg[] = [...s.msgs, { role: 'you', text: words.join(', '), naming: true }]
    set((p) => ({ ...p, msgs }))
    const an = s.demo ? afterNaming(last?.text ?? '', words) : null
    void reply(msgs, !!s.risk, words.join(', '), an ? { msg: { role: 'ai', text: an.text, why: an.why, notes: an.notes }, next: an.next } : undefined)
  }
  // "Talk a bit more" (in the demo the AI answers from the script)
  const decline = () => {
    set((p) => ({ ...p, msgs: [...p.msgs.map((m, i) => (i === p.msgs.length - 1 ? { ...m, declined: true } : m)), ...(s.demo ? [{ role: 'ai' as const, text: MORE }] : [])] }))
  }
  const go = () => set((p) => ({ ...p, mode: 'auto', phase: 'layout' })) // one way in: the guided map
  return (
    <main className="tm-chat">
      <div className="tm-msgs">
        {!s.msgs.length && (
          <div className="tm-empty tm-intro">
            <p>Is something going round and round in your head? Tell me about it, and we’ll pull it apart together.</p>
            <details>
              <summary>What is this for?</summary>
              <p>For one specific thing that keeps coming back: something happened, and a thought about it won’t let go.</p>
              <p>Not for emergencies, and not a replacement for a therapist. If you are in danger, please call someone now.</p>
              <p>Your map stays on this device.</p>
            </details>
          </div>
        )}
        {s.msgs.map((m, i) =>
          m.naming ? (
            <p key={i} className="tm-pill">
              {m.text}
            </p>
          ) : (
            <p key={i} id={`tm-m-${i}`} className={`tm-msg ${m.role}${focus?.msg === i ? ' lit' : ''}`}>
              {focus?.msg === i ? segments(m.text, focus.text).map((x, k) => <span key={k} className={x.keep ? '' : 'tm-faded'}>{x.s}</span>) : m.text}
            </p>
          ),
        )}
        {typing && <p className="tm-msg ai tm-typing">…</p>}
        {chips && <NamingChips key={s.msgs.length} options={chips} confirm={name} />}
        {propose && (
          <div className="tm-propose">
            Want to see it as a map?
            <span className="tm-actions">
              <button className="solid" onClick={go}>
                Yes
              </button>
              <button onClick={decline}>Talk a bit more</button>
            </span>
          </div>
        )}
        <div ref={end} />
      </div>
      {!ro && (
        <>
          {notice}
          <div className="tm-input">
            <textarea
              id="tm-draft"
              value={draft}
              placeholder="Type…"
              rows={2}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), send())}
            />
            <div className="tm-inrow">
              <button className="tm-mic" aria-label="Voice input" onClick={() => say('Voice input is coming soon')}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
              <button className="tm-send solid" aria-label="Send" onClick={send} disabled={!draft.trim()}>
                {draft.trim() ? (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2" />
                  </svg>
                )}
              </button>
            </div>
          </div>
          {!s.risk && s.msgs.some((m) => m.role === 'you' && !m.naming) && !propose && (
            <button className="tm-early" onClick={go}>
              Spread it out now
            </button>
          )}
        </>
      )}
    </main>
  )
}

// two words for the feeling + "my own word"; several can be chosen; confirming sends them as the person's message
function NamingChips({ options, confirm }: { options: string[]; confirm: (w: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([])
  const [own, setOwn] = useState<string[]>([])
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  const toggle = (w: string) => setSel((l) => (l.includes(w) ? l.filter((x) => x !== w) : [...l, w]))
  const addOwn = () => {
    const w = v.replace(/,/g, ' ').trim().toLowerCase()
    if (w && ![...options, ...own].includes(w)) {
      setOwn((l) => [...l, w])
      setSel((l) => [...l, w])
    }
    setV('')
    setOpen(false)
  }
  return (
    <div className="tm-naming">
      <div className="tm-chips">
        {[...options, ...own].map((w) => (
          <button key={w} className={`tm-chip${sel.includes(w) ? ' on' : ''}`} aria-pressed={sel.includes(w)} onClick={() => toggle(w)}>
            {w}
          </button>
        ))}
        <button className="tm-chip" onClick={() => setOpen(true)}>
          + my own word
        </button>
      </div>
      {open && (
        <span className="tm-ownrow">
          <input id="tm-own-word" autoFocus value={v} maxLength={30} placeholder="your word" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addOwn()} />
          <button onClick={addOwn} disabled={!v.trim()}>
            Add
          </button>
        </span>
      )}
      <button className="solid" disabled={!sel.length} onClick={() => confirm(sel)}>
        That’s it
      </button>
    </div>
  )
}

// --- 2 · layout: the person's own sentences become cards (delete-only), then piles on the right or a connected layout ----
function Layout({ s, set, done }: { s: State; set: Set; done: () => void }) {
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current) return
    asked.current = true
    void (async () => {
      const msgs = s.msgs.map(({ role, text, naming }) => ({ role, text, naming }))
      const scripted = s.demo ? demoMade(s.msgs) : []
      const useScript = scripted.length >= 3 // the demo story, as far as the presenter followed it
      const r = s.demo ? null : await ai<{ you: Omit<Made, 'id'>[]; skipped: { text: string; why: string }[]; risk?: boolean }>('cards', { msgs, notes: lastNotes(s.msgs) })
      if (r?.risk) return set((p) => ({ ...p, phase: 'chat', risk: true }))
      const got: { text: string; kind: string; from: number; at?: number; why: string }[] = useScript ? scripted : (r?.you ?? stubCards(s.msgs))
      const cards = makeCards(s.msgs, got)
      const made: Made[] = cards.map((c, i) => ({ id: c.id, text: c.text, kind: c.kind ?? '', from: got[i].from, at: c.at, why: got[i].why }))
      const entry: Log = { t: 'cards', at: Date.now(), notes: lastNotes(s.msgs), made, skipped: r?.skipped ?? [], fallback: !r && !useScript }
      let lines: { from: string; to: string }[] | null = null
      if (s.mode === 'auto') {
        const a = s.demo ? null : await ai<{ lines: { from: string; to: string }[]; risk?: boolean }>('arrange', { cards: plain(cards) })
        if (a?.risk) return set((p) => ({ ...p, phase: 'chat', risk: true }))
        lines = a?.lines ?? (useScript ? demoLines(cards) : stubArrange(cards))
      }
      const laid = lay(cards, lines, { w: innerWidth, h: innerHeight })
      const arrangeLog: Log[] = lines ? [{ t: 'arrange', at: Date.now(), groups: [], lines: laid.edges.map((l) => ({ id: l.id, from: l.from, to: l.to, label: '' })) }] : []
      set((p) => ({ ...p, phase: 'map', ...laid, log: [...(p.log ?? []), entry, ...arrangeLog], spreadAt: p.msgs.length, walk: lines ? { step: 0 } : undefined }))
      done()
    })()
  })
  return <p className="tm-empty tm-wait tm-hold">{s.mode === 'auto' ? 'Laying out your map…' : 'Sorting your words into piles…'}</p>
}

// --- 3 · map -----------------------------------------------------------------------------------
type Drag = { kind: 'move'; id: string; dx: number; dy: number } | { kind: 'link'; from: string; x: number; y: number }
type Pan = { sx: number; sy: number; vx: number; vy: number }
const PICKABLE: Kind[] = ['A', 'B', 'C', 'DE']

// The canvas is a board with an inner layer that is panned and zoomed (transform); everything inside the layer is in canvas coordinates.
// onPick: a card was clicked (the app jumps the open conversation to where it came from)
function MapCanvas({ s, set, risky, onOpen, onPick, plan, onFinish, fitAll, comment, setComment }: { s: State; set: Set; risky: (t: string, where?: string) => boolean; onOpen: (c: Card) => void; onPick: (c: Card) => void; plan: Plan | null; onFinish: (cards: Card[]) => void; fitAll: number; comment: Commenting | null; setComment: (c: Commenting | null) => void }) {
  const board = useRef<HTMLDivElement>(null)
  const refs = useRef(new Map<string, HTMLDivElement>())
  const [h, setH] = useState<Record<string, number>>({})
  const [view, setView] = useState<View>(() => s.view ?? { x: 0, y: 0, z: 1 })
  // look=v3: zoomed out, each card shows a shorter version of its sentence; see zoomtext.ts
  const layer = useRef<HTMLDivElement>(null)
  const zl = LOOK === 'v3' ? zoomLevel(view.z) : 'near'
  useLayoutEffect(() => {
    if (zl !== 'far' || !layer.current) return
    // aim for the level's on-screen size, then shrink until the words fit inside the card (no word is ever broken)
    const els = [...layer.current.querySelectorAll<HTMLElement>('.tm-zt')]
    let least = Infinity
    for (const el of els) {
      let fs = SHORT_FONT / view.z
      el.style.fontSize = `${fs}px`
      for (let i = 0; i < 40 && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1); i++) {
        fs *= 0.92
        el.style.fontSize = `${fs}px`
      }
      least = Math.min(least, fs)
    }
    // the short versions all share one size: the largest that fits every card (Nicole 2026-12-07)
    for (const el of els) el.style.fontSize = `${least}px`
    // the tags stay, enlarged to a bit under the text's size and sitting on the card's top edge so the text keeps its room (Nicole 2026-12-07);
    // every tag shares one size, small enough that the widest tag still fits on its card
    let tag = (least * 0.8) / 11 // a tag's font is 11px
    for (const t of layer.current.querySelectorAll<HTMLElement>('.tm-card > .tm-kind')) {
      const room = (t.parentElement?.offsetWidth ?? 0) - 28
      if (t.offsetWidth > 0) tag = Math.min(tag, room / t.offsetWidth)
    }
    layer.current.style.setProperty('--zt-tag', String(Math.max(1, tag)))
  }, [zl, view.z, s.cards])
  const [pan, setPan] = useState<Pan | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [sel, setSel] = useState<string | null>(null)
  const [editCard, setEditCard] = useState<string | null>(null)
  const [openStack, setOpenStack] = useState<string | null>(null)
  const [openLoop, setOpenLoop] = useState<number | null>(null)
  const [over, setOver] = useState<string | null>(null) // the card under the pointer while they choose where the open line leads
  const [hov, setHov] = useState<string | null>(null) // look=v2: the card under the pointer (its other way / its thought light up)
  const [beside, setBeside] = useState<{ id: string; side: 'l' | 'r' } | null>(null) // adding a card beside this one, on that side (during the guided walk)
  const [relaid, setRelaid] = useState(0) // the map was just laid out again: the cards glide to their places and the view follows
  const [breaking, setBreaking] = useState<string | null>(null) // the loop line the person clicked to write a step for
  const [lineMenu, setLineMenu] = useState<string | null>(null)
  const [kindMenu, setKindMenu] = useState<string | null>(null)
  const [naming, setNaming] = useState<string | null>(null) // the unnamed feeling card being named
  const [guide, setGuide] = useState<{ id: string; x: number; y: number } | null>(null) // a new card judged to be a thought: the "another way to see it" guide
  const [gapOff, setGapOff] = useState<string[]>([])
  const [pairs, setPairs] = useState<{ a: string; b: string }[]>([]) // AI (or the demo script): these two say the same thing
  const moved = useRef(false)
  const start = useRef({ x: 0, y: 0 })
  const added = useRef(new Set<string>()) // cards just created on the canvas, still to be sorted into a kind
  const ro = s.ended && !!s.risk // the map stays editable after the summary (Tyler, 2026-11-29); only a risk map stays locked

  // the guided walk: only the cards reached so far are on the map; the line into the newest card is dashed until the person confirms it
  const walk = !ro && plan && s.walk ? { ...s.walk, plan, st: stages(plan) } : null
  const other = walk && otherKind(walk.pick)
  // ending without a break (no circle, "Not quite" on the closing line, or "I'm not sure yet"): the ways out from the chat come out anyway
  const noPick = !!walk && !walk.pick && walk.step >= plan!.path.length && (!plan!.close || walk.step > walk.st.pick)
  const shownIds = walk ? new Set([...plan!.path.slice(0, walk.step + 1), ...s.cards.filter((c) => (walk.pick && c.kind === walk.pick) || (other && walk.step >= walk.st.rest && c.kind === other) || (noPick && (c.kind === 'DE' || c.kind === 'NEXT') && !c.side)).map((c) => c.id)]) : null
  if (shownIds)
    for (let grew = true; grew; ) {
      grew = false
      for (const c of s.cards)
        if (c.beside && shownIds.has(c.beside) && !shownIds.has(c.id)) {
          shownIds.add(c.id) // a card they added beside a card that is on the map
          grew = true
        }
    }
  if (shownIds) for (const c of s.cards) if (c.side) shownIds.add(c.id) // side comments stay on the map while the walk runs (the walk itself skips them)
  const shown = shownIds ? s.cards.filter((c) => shownIds.has(c.id)) : s.cards
  // look=v3: one fact line per thought / feeling, and a copy of it on the loop's circle (onefact.ts). The copies are drawn where the layout put
  // them (card.ring); a line is drawn as the view has it: a hidden fact line not at all, a loop line to the copy when that copy is on the map
  const V = LOOK === 'v3' ? oneFact(s.cards, s.edges) : null
  const twins: Card[] = V ? shown.filter((c) => c.ring && V.copies.has(c.id)).map((c) => ({ ...c, id: copyId(c.id), x: c.ring!.x, y: c.ring!.y })) : []
  const vEdge = new Map((V?.edges ?? []).map((e) => [e.id, e]))
  const viewEdge = (e: Edge): Edge[] => {
    if (!V) return [e]
    if (V.hidden.has(e.id)) return []
    const v = vEdge.get(e.id)
    const there = (id: string) => !isCopy(id) || twins.some((t) => t.id === id)
    return [v && there(v.from) && there(v.to) ? { ...e, from: v.from, to: v.to } : e]
  }
  const [twinLit, setTwinLit] = useState<string | null>(null) // look=v3: the card (or its copy) under the pointer; both light up
  const visible = (e: Edge) => {
    if (!walk || !shownIds) return true
    if (!shownIds.has(e.from) || !shownIds.has(e.to)) return false
    const i = walk.plan.links.indexOf(e.id)
    return i > 0 ? i <= walk.step : e.id === walk.plan.close ? walk.step > walk.st.close || (walk.step === walk.st.close && walk.hint === 2 && !walk.via) : true // the guess stays hidden until it is offered (hint 2) or the person made the line
  }
  const walkTo = (w: State['walk'], f: (st: State) => State = (x) => x) => set((st) => f({ ...st, walk: w }))
  // the room the docked question box leaves for the cards: beside it on the right when picking where to break (wide boards only),
  // otherwise above it (the picking box is taller: one row per option)
  const room = (b: HTMLElement, pick: boolean) => (pick && b.clientWidth >= WIDE ? { w: b.clientWidth - 380, h: b.clientHeight } : { w: b.clientWidth, h: b.clientHeight - (pick ? PICK_H + 32 : 240) })
  // the line into the card turns solid, and so do the other lines this step brought out (walk.ts `also`)
  const confirm = (edge?: string) => {
    const also = walk!.step < walk!.plan.path.length ? walk!.plan.also[walk!.step] : []
    walkTo({ step: walk!.step + 1, pick: walk!.pick }, (st) => ({ ...st, edges: st.edges.map((e) => (e.id === edge || also.includes(e.id) ? { ...e, by: undefined } : e)) }))
  }
  const breakAt = (edge: string, pick: 'DE' | 'NEXT') => {
    // the line they chose is cut; the ways out keep their places on the spine
    walkTo({ step: walk!.st.placed, pick }, (st) => arrange({ ...st, edges: st.edges.map((e) => (e.id === edge ? { ...e, by: undefined, cut: true } : st.cards.find((c) => c.id === e.to)?.kind === pick ? { ...e, by: undefined } : e)) }, hLay))
    if (pick === 'NEXT' && !s.cards.some((c) => c.kind === 'NEXT' && !c.side)) setBreaking(edge) // no step from the chat yet: write one now
  }
  const leave = () => walkTo(undefined) // the free map: every card, every tool
  // the summary right after the walk: only the cards the walk brought out stay on the map
  const finishWalk = () => {
    const keep = s.cards.filter((c) => shownIds!.has(c.id))
    set((st) => ({ ...st, walk: undefined, cards: keep, edges: st.edges.filter((e) => shownIds!.has(e.from) && shownIds!.has(e.to)) }))
    onFinish(keep)
  }
  // "Not quite" on a card: they put it in their own words, then the line turns solid and the walk goes on
  const fixCard = (id: string, text: string, edge?: string) => {
    if (risky(text, 'card')) return
    set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id ? { ...c, text, t: Date.now() } : c)) }))
    confirm(edge)
  }
  const confirmOther = () => walkTo({ step: walk!.st.done, pick: walk!.pick }, (st) => ({ ...st, edges: st.edges.map((e) => (st.cards.find((c) => c.id === e.to)?.kind === other ? { ...e, by: undefined } : e)) }))
  // "Not quite" on the line that closes the circle: no circle, the line goes
  const dropClose = () => {
    if (guess) logIt(set, { t: 'close', level: 2, how: 'none', from: guess.from, to: '', guess: guess.to })
    walkTo({ step: walk!.step }, (st) => ({ ...st, edges: st.edges.filter((e) => e.id !== walk!.plan.close) }))
  }
  // closing the circle (the hint ladder, see walk.ts): guess = the line the program expects; tail = the card with the open line
  const guess = walk && walk.step === walk.st.close ? s.edges.find((e) => e.id === walk.plan.close) : undefined
  const hint: Hint = walk?.hint ?? 0
  const choosing = !!guess && hint < 2 // the person can tap a card
  // via: a card they added beside another, and then tapped: the open line starts from it now (their line to it is drawn, nothing is added for them)
  const via = guess && walk!.via && s.cards.some((c) => c.id === walk!.via) ? walk!.via : undefined
  const tailId = via ?? guess?.from // the card the open line starts from
  const moreHelp = () => walkTo({ step: walk!.step, hint: 2, added: walk!.added, via })
  const closedAt = (how: 'tap' | 'new' | 'offered', to: string) => guess && logIt(set, { t: 'close', level: hint, how, from: guess.from, to, guess: guess.to })
  // heights for laying out: the real one once a card has been drawn, a guess before
  const hLay = (id: string) => h[id] ?? (find(id) ? sizeOf(find(id)!).h : 90)
  // the circle is closed: the map is laid out again on the spine, and the walk goes on to where to break it
  const closed = (st: State): State => {
    const next = arrange(st, hLay)
    return { ...next, walk: { step: stages(walkPlan(next.cards, next.edges)).pick } }
  }
  const keepGuess = () => (set((st) => closed({ ...st, edges: st.edges.map((e) => (e.id === guess!.id ? { ...e, by: undefined } : e)) })), setRelaid((n) => n + 1))
  // they tapped a card: the guess → that line turns solid; another card → their line replaces the guess
  // the card on the walk's path that this card is on a level with (itself, or the card it was added beside)
  const levelOf = (id: string) => {
    const seen = new Set<string>()
    for (let at: string | undefined = id; at && !seen.has(at); at = find(at)?.beside) seen.add(at)
    return walk?.plan.path.find((x) => seen.has(x))
  }
  // on a level with `via`: the path card it was added beside, and the card that one leads on to (the program's guess for where via leads)
  const viaMain = via ? levelOf(via) : undefined
  const viaAfter = viaMain && walk!.plan.circle.includes(viaMain) ? walk!.plan.circle[walk!.plan.circle.indexOf(viaMain) + 1] : undefined
  // two cards glow at level 0: the guess and where it started (from a side card: where its neighbour leads, and the neighbour)
  const lit = !guess || hint === 2 ? [] : via ? [viaAfter, viaMain].filter((x): x is string => !!x) : candidates(walk!.plan, s.edges)
  const canTap = (id: string) => !!guess && id !== tailId && (via ? id !== guess.from && walk!.plan.path.includes(id) : levelOf(id) !== guess.from)
  const linkTo = (to: string) => {
    if (!guess || !canTap(to)) return
    if (via) {
      // from the side card on to a card of the path: both lines are theirs, and they close the circle
      closedAt('tap', to)
      set((st) => closed({ ...st, edges: through(st.edges, walk!.plan, via, to, [uid(), uid()]) as Edge[] }))
      return setRelaid((n) => n + 1)
    }
    // a card they added beside another: no circle yet. The open line moves to that card and they say where it leads on
    if (levelOf(to) !== to) return walkTo({ step: walk!.step, hint: 0, added: walk!.added, via: to })
    closedAt('tap', to)
    if (to === guess.to) return keepGuess()
    set((st) => closed({ ...st, edges: rewire(st.edges, walk!.plan, to, uid()) as Edge[] }))
    setRelaid((n) => n + 1)
  }
  // the guess for a side card ("it leads on to where its neighbour leads") was offered and they said yes
  const takeVia = () => {
    if (!via || !viaAfter) return
    closedAt('offered', viaAfter)
    set((st) => closed({ ...st, edges: through(st.edges, walk!.plan, via, viaAfter, [uid(), uid()]) as Edge[] }))
    setRelaid((n) => n + 1)
  }
  // they offered the guess and the person said yes
  const takeGuess = () => (closedAt('offered', guess!.to), keepGuess())
  // they wrote somewhere new: a new card after the last one, and the open line now starts from it
  const addNew = async (text: string) => {
    if (!guess || risky(text, 'card')) return
    const kind = (s.demo ? demoNewKind(text) : (await ai<{ kind: Kind }>('kind', { text }))?.kind) ?? guessKind(text)
    closedAt('new', text)
    set((st) => {
      const id = uid()
      const cards = [...st.cards, { id, text, src: 'you' as const, kind, x: 0, y: 0, stack: [], t: Date.now() }]
      const next = arrange({ ...st, cards, edges: insertNew(st.edges, walk!.plan, id, [uid(), uid()]) as Edge[] }, hLay)
      return { ...next, walk: { step: walkPlan(next.cards, next.edges).path.length, hint: 0, added: true } } // one new card is the limit: after it the box no longer offers "somewhere new", then the guess is offered
    })
    setRelaid((n) => n + 1)
  }
  // they added a card beside the one being placed: the same kind, the same level, following from the same card
  // (the spine decides where it lies, so which side they tapped no longer matters)
  const addSide = (id: string, _side: 'l' | 'r', text: string) => {
    const of = find(id)
    if (!of || risky(text, 'card')) return
    set((st) => {
      const nid = uid()
      const cards = [...st.cards, { id: nid, text, src: 'you' as const, kind: of.kind, x: of.x, y: of.y, stack: [], t: Date.now(), beside: id }]
      const edges = [...st.edges, ...st.edges.filter((e) => e.to === id && e.id !== walk?.plan.close).map((e) => ({ id: uid(), from: e.from, to: nid }))]
      return arrange({ ...st, cards, edges }, hLay)
    })
    setBeside(null)
    setRelaid((n) => n + 1)
  }
  useEffect(() => {
    if (!relaid) return
    const b = board.current!
    const r = room(b, walk?.step === walk?.st.pick)
    setView(fitView(shown.map((c) => ({ x: c.x, y: c.y, w: wOf(c), h: h[c.id] ?? 110 })), r.w, r.h, 60, 1)) // room for the docked question box; never closer than life-size
    const t = setTimeout(() => setRelaid(0), 700)
    return () => clearTimeout(t)
  }, [relaid]) // eslint-disable-line react-hooks/exhaustive-deps
  // the view follows the walk: close on the circle while it is built, wider once their card goes in
  const walkStep = walk?.step
  useEffect(() => {
    if (walkStep === undefined || (walkStep !== 0 && walkStep !== walk!.st.close && walkStep !== walk!.st.placed && walkStep !== walk!.st.rest)) return
    const b = board.current!
    const ids = walkStep === 0 ? walk!.plan.path : [...shownIds!]
    const boxes = s.cards.filter((c) => ids.includes(c.id)).map((c) => ({ x: c.x, y: c.y, w: wOf(c), h: h[c.id] ?? 110 }))
    const r = room(b, false)
    setView(fitView(boxes, r.w, r.h, 60, 1)) // room for the question box under the cards; never closer than life-size
  }, [walkStep]) // eslint-disable-line react-hooks/exhaustive-deps

  // once per visit: ask which cards repeat each other; the person stacks them by hand (or not)
  const askedStack = useRef(false)
  useEffect(() => {
    if (ro || askedStack.current || s.cards.length < 2) return
    askedStack.current = true
    const got = s.demo ? Promise.resolve({ pairs: demoPair(s.cards) }) : ai<{ pairs: { a: string; b: string }[] }>('stack', { cards: plain(s.cards) })
    got.then((r) => {
      if (!r) return
      setPairs(r.pairs)
      logIt(set, { t: 'stack', pairs: r.pairs })
    })
  })
  // while a card is held, its duplicate partner (if the AI or the demo script named one) lights up: dropping the card there stacks them
  const holding = drag?.kind === 'move' ? drag.id : null
  const pairOf = (id: string | null) => {
    const x = id ? pairs.find((p) => p.a === id || p.b === id) : undefined
    const other = x && (x.a === id ? x.b : x.a)
    return other && s.cards.some((c) => c.id === other) ? other : null
  }
  const partner = pairOf(holding)
  const hOf = (id: string) => hLay(origId(id)) // a copy is as tall as its card
  // look=v2: the square round the circle; cards added or dropped later keep clear of it
  const ringKeep = LOOK === 'v2' ? ringRoom(grid(s.cards, s.edges, sizeOf).ring) : []
  // card heights for edge geometry
  useLayoutEffect(() => {
    const next: Record<string, number> = {}
    refs.current.forEach((el, id) => (next[id] = el.offsetHeight))
    if (JSON.stringify(next) !== JSON.stringify(h)) setH(next)
  })

  // two-finger scroll pans; pinch (ctrl + wheel) or ⌘/Ctrl + wheel zooms around the cursor
  useEffect(() => {
    const el = board.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      const [cx, cy] = [e.clientX - r.left, e.clientY - r.top]
      if (e.ctrlKey || e.metaKey) setView((v) => zoomAt(v, v.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), cx, cy))
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const zoomBy = (f: number) => setView((v) => zoomAt(v, v.z * f, board.current!.clientWidth / 2, board.current!.clientHeight / 2))
  const fit = () => {
    const b = board.current!
    const boxes = shown.map(boxOf)
    // during the guided walk, fit the way the walk does: leave room for the question box (beside the circle when picking, else under the cards), never closer than life-size
    const pick = walk?.step === walk?.st.pick
    const r = room(b, pick)
    setView(walk ? fitView(boxes, r.w, r.h, 60, 1) : fitView(boxes, b.clientWidth, b.clientHeight, 60, 1))
  }

  // pointer → canvas coordinates
  const pt = (e: { clientX: number; clientY: number }) => {
    const r = board.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left - view.x) / view.z, y: (e.clientY - r.top - view.y) / view.z }
  }
  const find = (id: string) => s.cards.find((c) => c.id === id) ?? twins.find((c) => c.id === id)
  const card = (id: string) => find(id)!
  const center = (c: Card) => ({ x: c.x + wOf(c) / 2, y: c.y + hOf(c.id) / 2 })
  const cardsAt = (cx: number, cy: number, except: string) =>
    document
      .elementsFromPoint(cx, cy)
      .map((el) => (el as HTMLElement).closest<HTMLElement>('[data-card]')?.dataset.card)
      .filter((id, i, all): id is string => !!id && id !== except && all.indexOf(id) === i)
  const edit = (id: string, f: (c: Card) => Card) => set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id ? { ...f(c), t: Date.now() } : c)) }))

  // merge `from` into `into`; edges follow the surviving card
  const stack = (from: string, into: string) =>
    set((st) => {
      const a = st.cards.find((c) => c.id === from)!
      return {
        ...st,
        cards: st.cards.filter((c) => c.id !== from).map((c) => (c.id === into ? { ...c, stack: [...c.stack, a.text, ...a.stack], t: Date.now() } : c)),
        edges: st.edges
          .map((x) => ({ ...x, from: x.from === from ? into : x.from, to: x.to === from ? into : x.to }))
          .filter((x, i, all) => x.from !== x.to && all.findIndex((y) => y.from === x.from && y.to === x.to) === i),
      }
    })
  // moving a card (once per animation frame); its lines are drawn from where the cards lie, so they follow
  const raf = useRef(0)
  const latest = useRef({ x: 0, y: 0 })
  const moveTo = (id: string, x: number, y: number) => set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id ? { ...c, x, y, t: Date.now(), pile: undefined } : c)) })) // leaving a pile: the rest of it tidies up
  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const p = pt(e)
      if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 4) moved.current = true
      if (drag.kind === 'move') {
        if (!moved.current) return
        latest.current = { x: p.x - drag.dx, y: p.y - drag.dy }
        raf.current ||= requestAnimationFrame(() => ((raf.current = 0), moveTo(drag.id, latest.current.x, latest.current.y)))
      } else setDrag({ ...drag, x: p.x, y: p.y })
    }
    const up = (e: PointerEvent) => {
      cancelAnimationFrame(raf.current)
      raf.current = 0
      const under = cardsAt(e.clientX, e.clientY, drag.kind === 'move' ? drag.id : drag.from)
      if (drag.kind === 'link' && under[0] && !s.edges.some((x) => x.from === drag.from && x.to === under[0])) {
        const edge: Edge = { id: uid(), from: drag.from, to: under[0], t: Date.now() }
        set((st) => ({ ...st, edges: [...st.edges, edge] }))
      }
      if (drag.kind === 'move' && moved.current) {
        const p = pt(e)
        const to = LOOK === 'v2' ? snap(s.cards.filter((c) => c.id !== drag.id).map(boxOf), p.x - drag.dx, p.y - drag.dy, sizeOf(card(drag.id)), ringKeep) : { x: p.x - drag.dx, y: p.y - drag.dy }
        moveTo(drag.id, to.x, to.y)
        if (partner && under.includes(partner)) stack(drag.id, partner) // only the lit partner takes a stack
      }
      setDrag(null)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
    }
  })
  // drag on empty canvas = pan (a drag under 4 px is just a click)
  useEffect(() => {
    if (!pan) return
    const move = (e: PointerEvent) => setView((v) => ({ ...v, x: pan.vx + e.clientX - pan.sx, y: pan.vy + e.clientY - pan.sy }))
    const up = () => setPan(null)
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
    }
  })

  const unstack = (id: string, i: number) =>
    set((st) => {
      const c = st.cards.find((x) => x.id === id)!
      return { ...st, cards: [...st.cards.map((x) => (x.id === id ? { ...x, stack: x.stack.filter((_, j) => j !== i) } : x)), { id: uid(), text: c.stack[i], src: c.src, kind: c.kind, x: c.x + 30, y: c.y + 120, stack: [], t: Date.now() }] }
    })
  const remove = (id: string) => set((st) => ({ ...st, cards: st.cards.filter((c) => c.id !== id), edges: st.edges.filter((x) => x.from !== id && x.to !== id) }))

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (ro || !sel || (e.key !== 'Delete' && e.key !== 'Backspace') || (e.target as HTMLElement).closest('input,textarea')) return
      remove(sel)
      setSel(null)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })

  // the arrowhead's outer point, in canvas units (markerUnits userSpaceOnUse: every head the same size, whatever the line): the chevron M 0 1 L 7 4 L 0 7
  // stroked 1.5 wide with a mitred join reaches 0.75 / sin(atan(3/7)) past its vertex (7, 4). That point sits on the line's end, so the tip lands on the card's edge
  const ARROW_TIP = 7 + (0.75 * Math.sqrt(58)) / 3
  const ARROW_K = LOOK === 'v2' ? 4.5 : 1 // look=v2 draws thick white lines: a bigger head, same tip-on-the-edge maths (refX is in the marker's own units)
  // look=v2's head is the Figma rounded triangle (Polygon 17, 30×27 on the 2× canvas), drawn 6 × 5.4 marker units (15 × 13.5 px at ARROW_K 2.5), tip at x 7.
  // refX sits 1.4 units behind the tip: the thick line stops 3.5 px short, so it never pokes out of the rounded point, and the point still touches the card
  const V2_HEAD = 'M12.5308 1.5C13.6855 -0.499998 16.5722 -0.500001 17.7269 1.5L29.8513 22.5C31.006 24.5 29.5626 27 27.2532 27H3.00448C0.695077 27 -0.748302 24.5 0.406399 22.5L12.5308 1.5Z'
  // every line is a soft curve between the two cards as they lie now (spine.ts `curve`), worked out at each render
  const boxOf = (c: Card): Box => ({ x: c.x, y: c.y, w: wOf(c), h: hOf(c.id) })
  const live = s.edges.filter((x) => find(x.from) && find(x.to) && visible(x)).flatMap(viewEdge)
  // how the lines run (spine.ts `routes`): straight arrows along the spine, the loop as arcs of its circle (known from every line, even one
  // the walk has not shown yet), every other line around the cards; recomputed from where the cards lie now
  const shownSet = new Set([...shown, ...twins].map((c) => c.id))
  const rCards = [...shown, ...twins].map((c) => ({ ...c, ...boxOf(c) }))
  const rOpt = { ringEdges: s.edges.flatMap(viewEdge).filter((e) => shownSet.has(e.from) && shownSet.has(e.to)), anchor: spine(V ? V.cards : s.cards, V ? V.edges : s.edges, sizeOf).anchor, noBranch: LOOK === 'v3' }
  const R = routes(rCards, live, rOpt)
  const pathOf = (x: Edge) => R.lines[x.id]?.d ?? curve(boxOf(card(x.from)), boxOf(card(x.to)))
  // the middle of a line, for the popovers and hints that sit on it
  const mid = (x: Edge) => {
    if (R.lines[x.id]) return R.lines[x.id].mid
    const n = pathOf(x).match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number)
    return { x: (n[0] + 3 * n[2] + 3 * n[4] + n[6]) / 8, y: (n[1] + 3 * n[3] + 3 * n[5] + n[7]) / 8 }
  }
  // the open line of the closing step: a dashed line that waits; over a card that can be tapped, it reaches for that card
  const openLines = ((): { key: string; d: string }[] => {
    if (!guess || !tailId || !find(tailId)) return []
    const t = find(tailId)!
    const to = choosing && over && canTap(over) ? find(over) : undefined
    const after = via && hint === 2 && viaAfter ? find(viaAfter) : undefined // the guess for a side card, offered
    const out = via ? [{ key: 'via', d: curve(boxOf(find(guess.from)!), boxOf(t)) }] : []
    if (to) out.push({ key: 'open', d: curve(boxOf(t), boxOf(to)) })
    else if (after) out.push({ key: 'open', d: curve(boxOf(t), boxOf(after)) })
    else if (choosing) {
      const [x, y] = [t.x + wOf(t) / 2, t.y + hOf(t.id)]
      out.push({ key: 'open', d: `M ${x} ${y} L ${x} ${y + 70}` })
    }
    return out
  })()
  // the summary opens: fit every card in view
  const fit0 = useRef(fitAll) // the canvas can remount (new view) while `fitAll` already counts earlier opens: only a later bump fits
  useEffect(() => {
    if (!fitAll || fitAll === fit0.current) return
    const b = board.current
    if (b && shown.length) setView(fitView(shown.map(boxOf), b.clientWidth, b.clientHeight, 60, 1))
  }, [fitAll]) // eslint-disable-line react-hooks/exhaustive-deps
  // a new card on the map fades in (never a pop); the cards already there when the canvas opened stay as they are (unless the guided walk has only just begun)
  const known = useRef<Record<string, true> | null>(null)
  useEffect(() => {
    const cards = [...refs.current.entries()]
    const first = !known.current
    known.current ??= {}
    const k = known.current
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || (first && !(s.walk && s.walk.step === 0))
    for (const [id, el] of cards) if (!k[id] && !calm) el.animate([{ opacity: 0, transform: 'translateY(10px) scale(0.96)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: 'ease-out', fill: 'backwards' })
    known.current = Object.fromEntries(cards.map(([id]) => [id, true]))
  })

  const groups = loops(live)
  const inLoop = new Set(groups.flat())
  const loopOf = (edge: string) => groups.find((g) => g.includes(edge)) ?? []
  const keepLine = (id: string) => set((st) => ({ ...st, edges: st.edges.map((x) => (x.id === id ? { ...x, by: undefined } : x)) }))
  const dropLine = (id: string) => set((st) => ({ ...st, edges: st.edges.filter((x) => x.id !== id) }))
  // the visible part of the canvas, in canvas coordinates; a popover that would run off it flips above its card
  const guideAt = (c: Card, ch: number) => {
    const b = board.current
    const [x0, y0] = [-view.x / view.z, -view.y / view.z]
    const [x1, y1] = [x0 + (b?.clientWidth ?? 900) / view.z, y0 + (b?.clientHeight ?? 600) / view.z]
    const [gw, gh] = [260, 200]
    return { x: Math.max(x0, Math.min(c.x, x1 - gw)), y: c.y + ch + 10 + gh > y1 ? Math.max(y0, c.y - gh - 10) : c.y + ch + 10 }
  }
  const boxes = () => s.cards.map((c) => ({ x: c.x, y: c.y, h: h[c.id] ?? 90 })) // measured heights
  // a new card that will be joined to a card by a line: clear of every card, and the line crosses no card and no line (a tall new card gets a generous height)
  const spotFor = (sx: number, sy: number, sh: number, text: string) =>
    freeSpotLinked(
      boxes(),
      live.map((x): [number, number][] => [center(card(x.from)), center(card(x.to))].map((p) => [p.x, p.y])),
      { x: sx, y: sy, h: sh },
      wOf({ text }),
      22 * Math.ceil(text.length / 24) + 60,
    )
  // "When ___, I will ___" from a loop line → a Next step card at a free spot, joined from the line's first card
  const addStep = (edge: Edge, when: string, will: string, g: { question: string; when_example: string; will_example: string }) => {
    if ([when, will].some((t) => risky(t, 'next step'))) return setBreaking(null)
    const m = mid(edge)
    const c = nextCard(when, will, 0, 0)
    const src = find(edge.from) ?? { x: m.x, y: m.y, id: '' }
    const at = LOOK === 'v2' && find(edge.from) ? nextTo(shown.map(boxOf), boxOf(find(edge.from)!), sizeOf(c), 'NEXT', ringKeep) : spotFor(src.x, src.y, h[edge.from] ?? 90, c.text)
    c.x = at.x
    c.y = at.y
    logIt(set, { t: 'break', edge: edge.id, question: g.question, example: `${g.when_example} / ${g.will_example}`, card: c.id, what: c.step!.will, when: c.step!.when, where: '' })
    const link: Edge = { id: uid(), from: edge.from, to: c.id }
    set((st) => ({ ...st, cards: [...st.cards, c], edges: [...st.edges, link] }))
    setBreaking(null)
    setOpenLoop(null)
  }
  // a card the person added: the AI (or a keyword guess) says what kind it is; a thought gets the "another way to see it" guide
  const sort = async (id: string, text: string) => {
    const r = s.demo ? null : await ai<{ kind: Kind }>('kind', { text })
    const kind = r?.kind ?? guessKind(text)
    edit(id, (c) => ({ ...c, kind }))
    const card = find(id)
    if (kind === 'B' && card) setGuide({ id, ...guideAt(card, h[id] ?? 60) })
  }
  const addDE = (b: Card, fit: string, other: string) => {
    if ([fit, other].some((t) => risky(t, 'another way to see it'))) return setGuide(null)
    const text = [fit.trim().replace(/[.]+$/, ''), other.trim()].filter(Boolean).join('. ')
    const id = uid()
    const at = LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(b), sizeOf({ text, kind: 'DE' }), 'DE', ringKeep) : spotFor(b.x, b.y, h[b.id] ?? 90, text)
    const lid = uid()
    set((st) => ({ ...st, cards: [...st.cards, { id, text, src: 'you', kind: 'DE', x: at.x, y: at.y, stack: [], t: Date.now() }], edges: [...st.edges, { id: lid, from: b.id, to: id, t: Date.now() }] }))
    setGuide(null)
  }
  const nameIt = (id: string, names: string[]) => {
    if (names.some((w) => risky(w, 'naming the feeling'))) return setNaming(null)
    edit(id, (c) => ({ ...c, names }))
    setNaming(null)
  }

  // --- side comments (Part 2): pick a thought/feeling and a fact, the persona answers with one draft card next to the thought
  const picking = !!comment && comment.step !== 'persona' && comment.step !== 'custom' // the map is in picking mode: cards are chosen, not moved or edited
  const canPick = (c: Card) => !c.side && (c.kind === 'A' || c.kind === 'B' || c.kind === 'C')
  const pickCard = (c: Card) => {
    if ((comment?.step !== 'pick' && comment?.step !== 'error') || !canPick(c)) return
    setComment(c.kind === 'A' ? { ...comment, fact: comment.fact === c.id ? undefined : c.id } : { ...comment, on: comment.on === c.id ? undefined : c.id })
  }
  // as the panel opens, the cards are fitted into the room above it (the panel never covers a card)
  const panelStep = comment?.step === 'persona' || comment?.step === 'custom' || comment?.step === 'pick' ? comment.step : null
  useEffect(() => {
    const b = board.current
    if (!panelStep || !b || !shown.length) return
    const ph = b.querySelector<HTMLElement>('.tm3-sidepanel')?.offsetHeight ?? 260
    setView(fitView(shown.map(boxOf), b.clientWidth, b.clientHeight - ph - 32, 60, 1))
  }, [panelStep]) // eslint-disable-line react-hooks/exhaustive-deps
  // a free spot for the draft near the thought it answers (sidespot.ts): clear of every card, and neither its line nor any other line crosses a card or a line
  const sideSpot = (on: Card, w: number, dh: number, kind: 'DE' | 'NEXT') => placeSide({ ...on, ...boxOf(on) }, { w, h: dh }, rCards, live, rOpt, kind)
  const asking = useRef(0)
  useEffect(() => {
    if (!comment) asking.current++ // the panel was closed
  }, [comment])
  const runComment = async () => {
    const on = comment?.on ? find(comment.on) : undefined
    const fact = comment?.fact ? find(comment.fact) : undefined
    if (!comment?.persona || !on || !fact) return
    const persona = comment.persona
    const custom = persona === 'custom' ? cleanCustom(comment.custom) : null
    if (persona === 'custom' && !custom) return setComment({ ...comment, step: 'custom' })
    const ticket = ++asking.current // a panel closed (or a new request) while the AI thinks: its answer is dropped
    setComment({ ...comment, step: 'thinking' })
    const r = s.demo ? demoComment(persona) : await ai<Comment | { failed: string[]; text?: string; trap?: string }>('comment', { persona, custom: custom ?? undefined, thought: { text: on.text, kind: on.kind }, fact: { text: fact.text }, cards: s.cards.filter((x) => !x.side?.draft).map((x) => ({ text: x.text, kind: x.kind })) })
    if (ticket !== asking.current) return
    const failed = !r ? ['no answer (no AI key, no connection, or the AI service failed)'] : 'failed' in r ? r.failed : null
    logIt(set, { t: 'comment', persona: custom ? `own voice: ${custom.name}` : persona, on: on.text, fact: fact.text, text: r?.text, trap: r?.trap, failed: failed ?? undefined })
    if (failed) return setComment({ ...comment, step: 'error' })
    const c = r as Comment
    const sz = sizeOf({ text: c.text, kind: c.kind, side: true })
    const w = sz.w
    const dh = LOOK === 'v2' ? sz.h : sz.h + 70 // the tag, the "Noticed" line and Keep / Discard (look=v2: they sit inside the fixed shape)
    const d = draftCard(c, { persona, ...(custom && { custom }), on: on.id, fact: fact.id }, LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(on), sz, c.kind, ringKeep) : sideSpot(on, w, dh, c.kind))
    set((st) => ({ ...st, cards: [...st.cards, d], edges: [...st.edges, { id: uid(), from: on.id, to: d.id, by: 'ai' }] }))
    setComment(null)
    setSel(d.id)
    // the view stays put while the draft is already in sight; otherwise it fits the map with the draft
    const b = board.current
    if (!b) return
    const [x0, y0] = [-view.x / view.z, -view.y / view.z]
    const [x1, y1] = [x0 + b.clientWidth / view.z, y0 + b.clientHeight / view.z]
    if (d.x < x0 || d.y < y0 || d.x + w > x1 || d.y + dh > y1) setView(fitView([...shown.map(boxOf), { x: d.x, y: d.y, w, h: dh }], b.clientWidth, b.clientHeight, 60, 1))
  }
  const keepSide = (id: string) => set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id ? { ...keepCard(c), t: Date.now(), check: c.kind === 'NEXT' ? checkFor(Date.now()) : undefined } : c)), edges: st.edges.map((e) => (e.to === id ? { ...e, by: undefined } : e)) }))

  // one gap hint at a time, from the program: a feeling nothing leads into; a line straight from what happened to a feeling
  // the hint about the newest card or line comes first; a card that lies in a pile gets its hint to the left of the pile, clear of the pile label
  const gaps = (ro || s.risk || walk || picking ? [] : [
    ...shown.filter((c) => c.kind === 'C' && !s.edges.some((e) => e.to === c.id)).map((c) => ({ key: `c${c.id}`, text: 'What happened before this?', x: c.pile ? c.x - 12 : c.x, y: c.pile ? c.y + 10 : c.y - 34, left: !!c.pile, t: c.t ?? 0 })),
    ...live.filter((e) => card(e.from).kind === 'A' && card(e.to).kind === 'C').map((e) => ({ key: `e${e.id}`, text: 'What did you tell yourself in between?', x: mid(e).x - 110, y: mid(e).y - 44, left: false, t: e.t ?? 0 })),
  ])
    .filter((g) => !gapOff.includes(g.key))
    .sort((a, b) => b.t - a.t)
  const gap = gaps[0]
  const open = openLoop !== null ? groups[openLoop] : undefined
  // look=v2: a head between every two touching joined cards (no lines but the loop's)
  // (the loop's lines: on a loop now, or marked as on the circle when the map was laid out — during the walk the circle is not closed yet)
  const v2Loop = new Set([...inLoop, ...s.edges.filter((e) => e.loop).map((e) => e.id)])
  // look=v2: another way lies below the spine, away from the thought it answers; pointing at (or selecting) one lights up the other (Tyler 2026-12-06)
  const v2Pair = (() => {
    const f = LOOK === 'v2' ? find(hov ?? sel ?? '') : undefined
    if (!f || f.side || !f.kind || !['B', 'C', 'DE'].includes(f.kind)) return new Set<string>()
    const ok = (k?: Kind) => (f.kind === 'DE' ? k === 'B' || k === 'C' : k === 'DE')
    const joined = s.edges.flatMap((e) => (e.from === f.id ? [e.to] : e.to === f.id ? [e.from] : []))
    return new Set<string>(joined.filter((id) => {
      const x = find(id)
      return !!x && !x.side && ok(x.kind)
    }))
  })()
  const v2Heads = LOOK === 'v2' ? heads(shown.map((c) => ({ ...c, ...sizeOf(c) })), live, v2Loop) : []

  return (
    <main
      className={`tm-board${ro ? ' ro' : ''}${pan ? ' panning' : ''}`}
      ref={board}
      // the board clips its overflow; focusing a card off-screen would still scroll it and shift the whole map (the looks only, base unchanged)
      onScroll={LOOK !== 'base' ? (e) => ((e.currentTarget.scrollLeft = 0), (e.currentTarget.scrollTop = 0)) : undefined}
      onPointerDown={(e) => {
        if (e.target !== board.current) return
        setSel(null)
        setOpenLoop(null)
        setLineMenu(null)
        setKindMenu(null)
        if (e.button === 0) setPan({ sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y })
      }}
      onDoubleClick={(e) => {
        if (ro || picking || e.target !== board.current) return
        const p = pt(e)
        const id = uid()
        added.current.add(id)
        const at = LOOK === 'v2' ? snap(s.cards.map(boxOf), p.x - wOf({ text: '' }) / 2, p.y - 20, sizeOf({ text: '' }), ringKeep) : { x: p.x - wOf({ text: '' }) / 2, y: p.y - 20 }
        set((st) => ({ ...st, cards: [...st.cards, { id, text: '', src: 'you', x: at.x, y: at.y, stack: [], t: Date.now() }] }))
        setEditCard(id)
      }}
    >
      {LOOK === 'v3' && CHROMIUM && <GlassDefs sizes={shown.filter((c) => c.kind !== 'A').map((c) => ({ w: wOf(c), h: hOf(c.id) }))} />}
      <div ref={layer} className={`tm-layer${relaid ? ' relaid' : ''}${zl === 'far' ? ' zt-far' : ''}`} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg className="tm3-lines" width="6000" height="6000" viewBox="-2000 -2000 6000 6000">
          <defs>
            {(['', '-loop'] as const).map((k) => (
              <marker key={k} id={`tm3-arrow${k}`} className={`tm3-arrow${k}`} viewBox="0 0 8 8" refX={LOOK === 'v2' ? 5.6 : ARROW_TIP} refY="4" markerWidth={8 * ARROW_K} markerHeight={8 * ARROW_K} color={LOOK === 'v2' ? '#FFFFFF' : undefined} markerUnits="userSpaceOnUse" orient="auto" overflow="visible">
                {LOOK === 'v2' ? <path d={V2_HEAD} transform="translate(7 0.97) rotate(90) scale(0.2)" fill="currentColor" /> : <path d="M 0 1 L 7 4 L 0 7" fill="none" strokeWidth="1.5" strokeLinejoin="miter" />}
              </marker>
            ))}
          </defs>
          {live.map((x) => {
            if (LOOK === 'v2' && !v2Loop.has(x.id) && !x.cut) return null // look=v2: no lines but the loop's (the rest are heads)
            const loop = inLoop.has(x.id)
            const cut = walk && walk.step === walk.st.pick ? walk.plan.options.find((o) => o.edge === x.id) : undefined // the walk asks where to break it: a line of the circle can be clicked
            const click = cut ? () => breakAt(cut.edge, cut.kind) : !ro && !walk ? () => (loop && !s.risk ? (setOpenLoop(null), setLineMenu(null), setBreaking(x.id)) : (setBreaking(null), setLineMenu(lineMenu === x.id ? null : x.id))) : undefined
            const d = pathOf(x)
            return (
              <g key={x.id} className={`tm3-edge${click ? ' can-click' : ''}`} onClick={click}>
                <path className={'tm3-line' + (loop ? ' is-loop' : '') + (x.by === 'ai' ? ' is-waiting' : '') + (x.cut ? ' is-cut' : '')} d={d} pathLength={x.cut && LOOK === 'v3' ? 100 : undefined} markerEnd={`url(#tm3-arrow${loop ? '-loop' : ''})`} />
                {click && (
                  <path className="tm3-hit" d={d}>
                    <title>{cut ? cut.label : loop ? 'Write one thing you could do here' : x.by === 'ai' ? 'Drawn for you. Click to keep or remove it' : 'Click to remove this line'}</title>
                  </path>
                )}
              </g>
            )
          })}
          {R.spine
            .filter((x) => !x.edge && LOOK !== 'v2')
            .map((x) => (
              <path key={x.id} className="tm3-line is-spine" d={x.d} markerEnd="url(#tm3-arrow)" />
            ))}
          {v2Heads.map((hd) => (
            <path key={hd.id} className={`tm3-head${hd.edge && s.edges.find((e) => e.id === hd.edge)?.by === 'ai' ? ' is-waiting' : ''}`} d={V2_HEAD} transform={`translate(${hd.x} ${hd.y}) rotate(${hd.angle + 90}) scale(0.9) translate(-15.13 -13.5)`} />
          ))}
          {openLines.map((o) => (
            <path key={o.key} className="tm3-line is-open" d={o.d} markerEnd={o.key === 'via' ? 'url(#tm3-arrow)' : undefined} />
          ))}
          {drag?.kind === 'link' && (() => {
            const a = center(card(drag.from))
            return <line x1={a.x} y1={a.y} x2={drag.x} y2={drag.y} className="tm3-temp" />
          })()}
        </svg>

        {!ro &&
          lineMenu &&
          live
            .filter((x) => x.id === lineMenu)
            .map((x) => (
              <span key={x.id} className="tm-linepop" style={{ left: mid(x).x, top: mid(x).y }}>
                {x.by === 'ai' && <button onClick={() => (keepLine(x.id), setLineMenu(null))}>Keep</button>}
                <button onClick={() => (dropLine(x.id), setLineMenu(null))}>Remove</button>
                <button aria-label="Close" onClick={() => setLineMenu(null)}>
                  ×
                </button>
              </span>
            ))}

        {(s.areas ?? []).map((a, i) => (
          <span key={i} className="tm-area" style={{ left: a.x, top: a.y }}>
            {a.name}
          </span>
        ))}
        {(Object.entries(s.piles ?? {}) as [Kind, { x: number; y: number }][]).map(([k, o]) => {
          const n = s.cards.filter((c) => c.pile === k).length
          return n ? (
            <span key={k} className="tm-area" style={{ left: o.x, top: o.y - 26 }}>
              {LABEL[k]} · {n}
            </span>
          ) : null
        })}

        {groups.map((g, i) => {
          if (walk || g.some((id) => s.edges.find((x) => x.id === id)?.cut)) return null // no chip while walking, or once the person broke the circle
          const ms = g.map((id) => mid(s.edges.find((x) => x.id === id)!))
          const c = { x: ms.reduce((t, m) => t + m.x, 0) / ms.length, y: ms.reduce((t, m) => t + m.y, 0) / ms.length }
          return (
            <button key={g.join()} className="tm-loop" style={{ left: c.x, top: c.y }} onClick={() => (setBreaking(null), setOpenLoop(openLoop === i ? null : i))}>
              loop
            </button>
          )
        })}

        {gap && (
          <span className={`tm-gap${gap.left ? ' left' : ''}`} style={{ left: gap.x, top: gap.y }}>
            {gap.text}
            <button aria-label="Dismiss" onClick={() => setGapOff((l) => [...l, gap.key])}>
              ×
            </button>
          </span>
        )}
        {partner && find(partner) && (
          <span className="tm-droplabel" style={{ left: find(partner)!.x, top: find(partner)!.y - 28 }}>
            Drop here to stack
          </span>
        )}

        {walk && !comment && walk.step < walk.plan.path.length && find(walk.plan.path[walk.step]) &&
          (['l', 'r'] as const).map((side) => {
            // the card being placed: its left and right points glow, there may be more on this level
            const c = find(walk.plan.path[walk.step])!
            return <button key={side} className={`tm-side ${side}`} style={{ left: c.x + (side === 'r' ? wOf(c) : 0), top: c.y + hOf(c.id) / 2 }} aria-label="Add a card beside this one" title="Add a card beside this one" onClick={() => setBeside({ id: c.id, side })} />
          })}
        {shown.map((c) => {
          const ghost = !!walk && ((walk.step < walk.plan.path.length && c.id === walk.plan.path[walk.step]) || (walk.step === walk.st.rest && c.kind === other))
          const box = { w: wOf(c), h: LOOK === 'v2' ? sizeOf(c).h : hOf(c.id) }
          return (
          <div
            key={c.id}
            data-card={c.id}
            ref={(el) => void (el ? refs.current.set(c.id, el) : refs.current.delete(c.id))}
            className={`tm-card tm3-card is-${c.kind ?? 'none'}${ghost ? ' ghost' : ''}${choosing && canTap(c.id) ? ' pickable' : ''}${choosing && c.id === tailId ? ' tail' : ''}${lit.includes(c.id) ? ' cand' : ''}${sel === c.id ? ' sel' : ''}${partner === c.id ? ' lit' : ''}${c.stack.length ? ' stacked' : ''}${drag?.kind === 'move' && drag.id === c.id ? ' dragging' : ''}${c.side ? ' is-side' : ''}${c.side?.draft ? ' is-draft' : ''}${picking ? (canPick(c) && (comment!.step === 'pick' || comment!.step === 'error') ? ' is-pickable' : ' is-unpickable') : ''}${picking && (comment!.on === c.id || comment!.fact === c.id) ? ' is-picked' : ''}${LOOK === 'v2' ? ' ' + sizeClass(box.w, box.h) : ''}${v2Pair.has(c.id) ? ' is-pair' : ''}${twinLit === c.id ? ' is-twin' : ''}`}
            style={{ left: c.x, top: c.y, width: box.w, ...(LOOK === 'v2' ? { height: box.h } : {}), ...(LOOK === 'v3' && CHROMIUM && c.kind !== 'A' && !ghost ? glassStyle(box.w, box.h) : {}) }}
            onPointerDown={(e) => {
              if (editCard === c.id || (e.target as HTMLElement).closest('button,input')) return
              if (picking) return pickCard(c)
              setSel(c.id)
              onPick(c)
              if (ro || c.kind === 'A') return // what happened stays on the spine: a fact card is never dragged
              const p = pt(e)
              moved.current = false
              start.current = { x: e.clientX, y: e.clientY }
              setKindMenu(null)
              setDrag({ kind: 'move', id: c.id, dx: p.x - c.x, dy: p.y - c.y })
            }}
            onPointerEnter={() => {
              if (choosing) setOver(c.id)
              if (LOOK === 'v2') setHov(c.id)
              if (V?.copies.has(c.id)) setTwinLit(c.id)
            }}
            onPointerLeave={() => {
              setOver((o) => (o === c.id ? null : o))
              if (LOOK === 'v2') setHov((o) => (o === c.id ? null : o))
              setTwinLit((o) => (o === c.id ? null : o))
            }}
            onClick={() => !picking && choosing && !moved.current && (setOver(null), linkTo(c.id))}
            onDoubleClick={() => !ro && !choosing && !picking && !c.side && setEditCard(c.id)}
          >
            {LOOK === 'v2' && <CardShape kind={c.kind} w={box.w} h={box.h} ghost={ghost} />}
            {editCard === c.id ? (
              <textarea
                autoFocus
                defaultValue={c.text}
                onBlur={(e) => {
                  const t = e.target.value.trim()
                  risky(t, 'card')
                  if (t) {
                    edit(c.id, (x) => ({ ...x, text: t }))
                    if (added.current.delete(c.id)) void sort(c.id, t)
                  } else remove(c.id) // an empty new card disappears
                  setEditCard(null)
                }}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), e.currentTarget.blur())}
              />
            ) : (
              <span className="tm-text">{c.text}</span>
            )}
            {LOOK === 'v3' && editCard !== c.id && (
              <span className="tm-zt" aria-hidden="true">
                {shortOf(c.text, c.kind)}
              </span>
            )}
            {c.side && (
              <>
                <span className="tm3-sidetag">{sideLabel(c.side.persona, c.side.custom)}</span>
                <span className="tm3-trap">Noticed: {c.side.trap}</span>
                {c.side.draft && (
                  <span className="tm3-draftbar">
                    <button className="solid" onClick={() => keepSide(c.id)}>
                      Keep
                    </button>
                    <button onClick={() => (remove(c.id), setSel(null))}>Discard</button>
                  </span>
                )}
              </>
            )}
            {sel === c.id && c.kind === 'NEXT' && !c.side?.draft && !c.check?.done && editCard !== c.id && <CalButton card={c} />}
            {c.kind === 'C' && (
              <span className="tm-names">
                {(c.names ?? []).map((n) => (
                  <span key={n} className="tm-name">
                    {n}
                  </span>
                ))}
                {!c.names?.length && !ro && (
                  <button className="tm-nameit" onClick={() => setNaming(naming === c.id ? null : c.id)}>
                    + name it
                  </button>
                )}
              </span>
            )}
            {naming === c.id && <NameIt options={optionsFor(s.msgs, c.from ?? -1)} save={(w) => nameIt(c.id, w)} />}
            <button className="tm-kind" disabled={ro || c.kind === 'NEXT' || !!c.side} onClick={() => setKindMenu(kindMenu === c.id ? null : c.id)} title={c.kind === 'NEXT' ? undefined : 'Change what kind of card this is'}>
              {c.kind ? TAG[c.kind] : 'Pick a kind'}
            </button>
            {kindMenu === c.id && (
              <div className="tm-kindmenu">
                {PICKABLE.map((k) => (
                  <button key={k} className={k === c.kind ? 'solid' : ''} onClick={() => (edit(c.id, (x) => ({ ...x, kind: k, pile: undefined, names: k === 'C' ? x.names : undefined })), setKindMenu(null))}>
                    {LABEL[k]}
                  </button>
                ))}
              </div>
            )}
            {sel === c.id && c.from !== undefined && editCard !== c.id && s.msgs[c.from] && (
              <button className="tm-eye" aria-label="Show where this came from" title="Show where this came from" onClick={() => onOpen(c)}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            )}
            {c.stack.length > 0 && (
              <button className="tm-badge" onClick={() => setOpenStack(openStack === c.id ? null : c.id)}>
                ×{c.stack.length + 1}
              </button>
            )}
            {openStack === c.id && (
              <div className="tm-stacklist">
                {c.stack.map((t, i) => (
                  <div key={i}>
                    <span>{t}</span>
                    {!ro && <button onClick={() => unstack(c.id, i)}>pull out</button>}
                  </div>
                ))}
              </div>
            )}
            {!ro &&
              !picking &&
              (['t', 'r', 'b', 'l'] as const).map((side) => (
                <span
                  key={side}
                  className={`tm-handle ${side}`}
                  title="Drag to another card to connect"
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    moved.current = true
                    const p = pt(e)
                    setDrag({ kind: 'link', from: c.id, x: p.x, y: p.y })
                  }}
                />
              ))}
          </div>
          )})}
        {twins.map((t) => {
          // look=v3: the copy of a card on the loop's circle — the same card shown a second time (onefact.ts); tapping it is tapping the card
          const o = card(origId(t.id))
          return (
            <div
              key={t.id}
              data-copy={o.id}
              className={`tm-card tm3-card is-${o.kind ?? 'none'} is-copy${twinLit === o.id ? ' is-twin' : ''}${sel === o.id ? ' sel' : ''}`}
              style={{ left: t.x, top: t.y, width: wOf(o) }}
              onPointerEnter={() => setTwinLit(o.id)}
              onPointerLeave={() => setTwinLit((x) => (x === o.id ? null : x))}
              onPointerDown={() => (picking ? pickCard(o) : (setSel(o.id), onPick(o)))}
            >
              <span className="tm-text">{o.text}</span>
              <span className="tm-zt" aria-hidden="true">
                {shortOf(o.text, o.kind)}
              </span>
              {o.kind === 'C' && !!o.names?.length && (
                <span className="tm-names">
                  {o.names.map((n) => (
                    <span key={n} className="tm-name">
                      {n}
                    </span>
                  ))}
                </span>
              )}
              <span className="tm-kind">{o.kind ? TAG[o.kind] : ''}</span>
            </div>
          )
        })}

        {guide && find(guide.id) && !ro && <Guide at={guide} add={(a, b) => addDE(find(guide.id)!, a, b)} cancel={() => setGuide(null)} />}
      </div>

      {open && (
        <div className="tm-pop">
          <p>This kind of circle is very common. Which of these links do you have the most power to cut? Tap that line.</p>
          <span className="tm-actions">
            <button onClick={() => setOpenLoop(null)}>Close</button>
          </span>
        </div>
      )}
      {breaking && live.some((x) => x.id === breaking) && (
        <Breaker
          key={breaking}
          s={s}
          edge={s.edges.find((x) => x.id === breaking)!}
          loop={loopOf(breaking)}
          done={addStep}
          cancel={() => setBreaking(null)}
          keep={() => (keepLine(breaking), setBreaking(null))}
          drop={() => (dropLine(breaking), setBreaking(null))}
        />
      )}
      {walk &&
        !comment && // the walk's question box waits while a side comment is being invited
        (() => {
          // the question box never covers a card: it is docked at the bottom of the canvas (beside it on the right when choosing where to break
          // the circle), and the view fits the cards into the room left above it / beside it (the walk's fit, `fit` and the relaid effect reserve that room)
          const picking = walk.step === walk.st.pick && !!walk.plan.close
          // at the bottom it stays clear of both corners (Demo / summary on the left, the zoom bar on the right: about 232 px each)
          const bw = board.current?.clientWidth ?? 1200
          const at: React.CSSProperties =
            picking && bw >= WIDE ? { right: 16, top: '50%', transform: 'translateY(-50%)', width: 340, maxHeight: 'calc(100% - 32px)' } : { left: '50%', bottom: 16, transform: 'translateX(-50%)', width: Math.max(300, Math.min(460, bw - 2 * 232)), maxHeight: picking ? PICK_H : undefined }
          return <WalkStep key={`${walk.step}-${hint}-${via ?? ''}`} s={s} walk={walk} at={at} hint={hint} viaAfter={viaAfter} takeVia={takeVia} moreHelp={moreHelp} takeGuess={takeGuess} addNew={addNew} beside={beside} setBeside={setBeside} addSide={addSide} confirm={confirm} confirmOther={confirmOther} fixCard={fixCard} dropClose={dropClose} breakAt={breakAt} leave={leave} finish={finishWalk} />
        })()}
      {comment && <SidePanel comment={comment} s={s} set={setComment} run={runComment} at={{ left: '50%', bottom: 16, transform: 'translateX(-50%)', width: Math.max(300, Math.min(460, (board.current?.clientWidth ?? 1200) - 2 * 232)) }} />}
      {!s.cards.length && <p className="tm-empty board">Double-click anywhere to add a card.</p>}
      <div className="tm-zoom" role="group" aria-label="Zoom">
        <button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.25)}>
          −
        </button>
        <button className="pct" aria-label="Reset zoom to 100%" onClick={() => setView((v) => zoomAt(v, 1, board.current!.clientWidth / 2, board.current!.clientHeight / 2))}>
          {Math.round(view.z * 100)}%
        </button>
        <button aria-label="Zoom in" onClick={() => zoomBy(1.25)}>
          +
        </button>
        <button onClick={fit}>Fit</button>
      </div>
    </main>
  )
}

// the voice the person last described, offered again next time (the demo always offers its scripted one and saves nothing)
const VOICE = 'thought-map-v3-voice'
const lastVoice = (): Custom | null => {
  try {
    return cleanCustom(JSON.parse(localStorage.getItem(VOICE) ?? 'null'))
  } catch {
    return null
  }
}

// the three tag rows on a profile card (Figma 506:339): suits you (shield + tick), not for you (shield + cross), where it comes from (an open book)
function TagIcon({ kind }: { kind: 'good' | 'bad' | 'school' }) {
  return (
    <svg className="tm3-tagicon" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {kind === 'school' ? (
        <path d="M12 6.5C10.2 5.2 7.6 4.8 4.5 5v12.5c3.1-.2 5.7.2 7.5 1.5 1.8-1.3 4.4-1.7 7.5-1.5V5c-3.1-.2-5.7.2-7.5 1.5zM12 6.5V19" />
      ) : (
        <>
          <path d="M12 3l7 3v5.5c0 4.3-2.9 8-7 9.5-4.1-1.5-7-5.2-7-9.5V6l7-3z" />
          {kind === 'good' ? <path d="M9 12l2.2 2.2L15.5 10" /> : <path d="M9.8 9.8l4.4 4.4M14.2 9.8l-4.4 4.4" />}
        </>
      )}
    </svg>
  )
}

// inviting a side comment: the persona first (or a voice they describe), then a thought or feeling and a fact on the map
function SidePanel({ comment, s, set, run, at }: { comment: Commenting; s: State; set: (c: Commenting | null) => void; run: () => void; at: React.CSSProperties }) {
  const text = (id?: string) => s.cards.find((c) => c.id === id)?.text
  const busy = comment.step === 'thinking'
  const close = (
    <button className="tm-quiet tm3-close" aria-label="Close" disabled={busy} onClick={() => set(null)}>
      ×
    </button>
  )
  // look=v3: the four profiles as big cards in the middle of the screen (Figma 506:339); no "your own voice"
  if (comment.step === 'persona' && LOOK === 'v3')
    return (
      <div className="tm3-profiles-scrim" onPointerDown={(e) => e.target === e.currentTarget && set(null)}>
        <div className="tm3-profiles" role="dialog" aria-label="Invite a side comment">
          <p className="tm3-sidehead">
            <b>Who would you like to hear from?</b>
            {close}
          </p>
          <p className="tm-tip">A second voice on your map. It is always marked, and stays a draft until you keep it.</p>
          <span className="tm3-profile-row">
            {PROFILES.map((p) => (
              <button key={p} className="tm3-profile" onClick={() => set({ step: 'pick', persona: p })}>
                <img src={profileImg(p)} alt="" draggable={false} />
                <b>{PERSONAS[p].name}</b>
                <span className="tm3-profile-line">{PERSONAS[p].blurb}</span>
                <span className="tm3-tags" aria-label="Good for">
                  <TagIcon kind="good" />
                  <span>{PROFILE_CARD[p].good.map((t) => `#${t}`).join(' ')}</span>
                </span>
                <span className="tm3-tags-two">
                  <span className="tm3-tags" aria-label="Not for">
                    <TagIcon kind="bad" />
                    <span>{PROFILE_CARD[p].bad.map((t) => `#${t}`).join(' ')}</span>
                  </span>
                  <span className="tm3-tags" aria-label="School of thought">
                    <TagIcon kind="school" />
                    <span>#{PROFILE_CARD[p].school}</span>
                  </span>
                </span>
              </button>
            ))}
          </span>
        </div>
      </div>
    )
  if (comment.step === 'persona')
    return (
      <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label="Invite a side comment">
        <p className="tm3-sidehead">
          <b>Invite a side comment</b>
          {close}
        </p>
        <p className="tm-tip">A second voice on your map. It is always marked, and stays a draft until you keep it.</p>
        <span className="tm3-personas">
          {OLD.map((p) => (
            <button key={p} className="tm3-persona" onClick={() => set({ step: 'pick', persona: p })}>
              <b>{PERSONAS[p].name}</b>
              <span>{PERSONAS[p].blurb}</span>
            </button>
          ))}
          <button className="tm3-persona is-own" onClick={() => set({ step: 'custom', persona: 'custom', custom: comment.custom ?? (s.demo ? DEMO_CUSTOM : lastVoice()) ?? { name: '', about: '' } })}>
            <b>Your own voice</b>
            <span>Someone you know, a character, anyone. You describe them.</span>
          </button>
        </span>
      </div>
    )
  if (comment.step === 'custom') {
    const c = comment.custom ?? { name: '', about: '' }
    const edit = (k: keyof Custom, v: string) => set({ ...comment, custom: { ...c, [k]: v } })
    const ok = cleanCustom(c)
    const go = () => {
      if (!ok) return
      if (!s.demo)
        try {
          localStorage.setItem(VOICE, JSON.stringify(ok))
        } catch {
          // not saved: it is only offered again next time
        }
      set({ ...comment, step: 'pick', custom: ok })
    }
    return (
      <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label="Describe your own voice">
        <p className="tm3-sidehead">
          <b>Your own voice</b>
          {close}
        </p>
        <p className="tm-tip">Who would you like to hear from? It still comments kindly, and never gives orders.</p>
        <label className="tm3-field">
          <span className="tm-tip">Name</span>
          <input value={c.name} maxLength={MAX_NAME} placeholder="e.g. My grandma" autoFocus onChange={(e) => edit('name', e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
        </label>
        <label className="tm3-field">
          <span className="tm-tip">What they are like (optional)</span>
          <textarea rows={2} value={c.about} maxLength={MAX_ABOUT} placeholder="e.g. Raised five kids, has seen worse, says it straight but kindly" onChange={(e) => edit('about', e.target.value)} />
        </label>
        <span className="tm-actions">
          <button className="solid" disabled={!ok} onClick={go}>
            Continue
          </button>
          <button className="tm-quiet" onClick={() => set({ step: 'persona', custom: c })}>
            Back
          </button>
        </span>
      </div>
    )
  }
  const name = personaName(comment.persona!, comment.custom)
  return (
    <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label={`Side comment from ${name}`}>
      <p className="tm3-sidehead">
        <b>{sideLabel(comment.persona!, comment.custom)}</b>
        {close}
      </p>
      <p className="tm-how">Tap a blue card and a fact on the map.</p>
      <span className="tm3-slots">
        <span className={`tm3-slot${comment.on ? ' full' : ''}`}>
          <span className="tm-tip">Thought or feeling</span>
          <span className="tm3-slottext">{text(comment.on) ?? '—'}</span>
        </span>
        <span className={`tm3-slot${comment.fact ? ' full' : ''}`}>
          <span className="tm-tip">What happened</span>
          <span className="tm3-slottext">{text(comment.fact) ?? '—'}</span>
        </span>
      </span>
      {comment.step === 'error' && <p className="tm-tip">Couldn’t comment right now.</p>}
      <span className="tm-actions">
        {comment.on && comment.fact && (
          <button className="solid" disabled={comment.step === 'thinking'} onClick={run}>
            {comment.step === 'thinking' ? 'Thinking…' : comment.step === 'error' ? 'Try again' : 'Comment'}
          </button>
        )}
        <button className="tm-quiet" disabled={busy} onClick={() => set(comment.persona === 'custom' ? { step: 'custom', persona: 'custom', custom: comment.custom } : { step: 'persona', custom: comment.custom })}>
          Back
        </button>
      </span>
    </div>
  )
}

// the guided walk's question box: one stage at a time (see walk.ts for the order)
type Walking = { step: number; pick?: 'DE' | 'NEXT'; added?: boolean; via?: string; plan: Plan; st: ReturnType<typeof stages> }
function WalkStep({ s, walk, at, hint, viaAfter, takeVia, moreHelp, takeGuess, addNew, beside, setBeside, addSide, confirm, confirmOther, fixCard, dropClose, breakAt, leave, finish }: { s: State; walk: Walking; at: React.CSSProperties; hint: Hint; viaAfter?: string; takeVia: () => void; moreHelp: () => void; takeGuess: () => void; addNew: (text: string) => void; beside: { id: string; side: 'l' | 'r' } | null; setBeside: (b: { id: string; side: 'l' | 'r' } | null) => void; addSide: (id: string, side: 'l' | 'r', text: string) => void; confirm: (edge?: string) => void; confirmOther: () => void; fixCard: (id: string, text: string, edge?: string) => void; dropClose: () => void; breakAt: (edge: string, pick: 'DE' | 'NEXT') => void; leave: () => void; finish: () => void }) {
  const { step, plan, st } = walk
  const card = (id?: string) => s.cards.find((c) => c.id === id)
  const back = card(s.edges.find((e) => e.id === plan.close)?.to)
  const end = (text: string) => (
    <>
      <p>{text}</p>
      <span className="tm-actions">
        <button className="solid" onClick={finish}>
          See the summary
        </button>
        <button onClick={leave}>Keep looking</button>
      </span>
    </>
  )
  // no break chosen: point to the ways out they found in the chat (now on the map); with no step yet, the summary first asks for one
  const ways = s.cards.filter((c) => (c.kind === 'DE' || c.kind === 'NEXT') && !c.side)
  const wayOut = (text: string) =>
    `${text} ${ways.some((c) => c.kind === 'DE') ? 'The other way you found in the chat is on the map too.' : ''}${ways.some((c) => c.kind === 'NEXT') ? ' So is your small step.' : ' Before the summary: one small thing you could do.'}`.replace(/\s+/g, ' ').trim()
  const [fix, setFix] = useState(false)
  const [fresh, setFresh] = useState(false) // writing "somewhere new"
  let body: React.ReactNode
  if (step < plan.path.length && beside) {
    const c = card(beside.id)!
    const pre = s.demo ? demoSide(c.text, s.cards) : ''
    const save = (t: string) => t.trim() && addSide(beside.id, beside.side, t.trim())
    body = (
      <>
        <p>What else was there, beside this? Put it in your own words.</p>
        <textarea autoFocus defaultValue={pre} rows={2} id="tm-side" onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-side') as HTMLTextAreaElement).value)}>
            Add it
          </button>
          <button className="tm-quiet" onClick={() => setBeside(null)}>
            Back
          </button>
        </span>
      </>
    )
  } else if (step < plan.path.length && fix) {
    const c = card(plan.path[step])!
    const save = (t: string) => t.trim() && fixCard(c.id, t.trim(), plan.links[step] || undefined)
    body = (
      <>
        <p>How would you put it, in your own words?</p>
        <textarea autoFocus defaultValue={c.text} rows={2} id="tm-fix" onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-fix') as HTMLTextAreaElement).value)}>
            That’s it
          </button>
          <button className="tm-quiet" onClick={() => setFix(false)}>
            Back
          </button>
        </span>
      </>
    )
  } else if (step < plan.path.length)
    body = (
      <>
        <p>{ask(card(plan.path[step])!, step, plan)}</p>
        <span className="tm-actions">
          <button className="solid" onClick={() => confirm(plan.links[step] || undefined)}>
            That’s it
          </button>
          <button onClick={() => setFix(true)}>Not quite</button>
        </span>
      </>
    )
  else if (!plan.close) body = end(wayOut('That’s the map of tonight, in your own words.'))
  else if (step === st.close && fresh) {
    const save = (t: string) => t.trim() && addNew(t.trim())
    body = (
      <>
        <p>Where does it take you? Put it in your own words.</p>
        <textarea autoFocus defaultValue={s.demo && !s.cards.some((c) => norm(c.text) === norm(DEMO_NEW.text)) ? DEMO_NEW.text : ''} rows={2} id="tm-new" onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-new') as HTMLTextAreaElement).value)}>
            Add it
          </button>
          <button className="tm-quiet" onClick={() => setFresh(false)}>
            Back
          </button>
        </span>
      </>
    )
  } else if (step === st.close && hint < 2)
    body = (
      <>
        <p>{askWhere(card(walk.via ?? s.edges.find((e) => e.id === plan.close)?.from)!)}</p>
        <p className="tm-how">Tap one of the two glowing cards, or any other card.</p>
        <span className="tm-actions">
          {!walk.added && !walk.via && (
            <button className="tm-quiet" onClick={() => setFresh(true)}>
              Somewhere new
            </button>
          )}
          <button className="tm-quiet" onClick={moreHelp}>
            I’m not sure
          </button>
        </span>
      </>
    )
  else if (step === st.close)
    body = (
      <>
        <p>{walk.via && viaAfter ? askVia(card(walk.via)!, card(viaAfter)!) : askClose(card(s.edges.find((e) => e.id === plan.close)?.from)!, back!)}</p>
        <span className="tm-actions">
          <button className="solid" onClick={walk.via ? takeVia : takeGuess}>
            Yes
          </button>
          <button onClick={dropClose}>Not quite</button>
        </span>
      </>
    )
  else if (step === st.pick)
    body = (
      <>
        <p>{sayCircle(back!)}</p>
        <p>If you wanted this circle to stop, where would you start?</p>
        <span className="tm-actions tm-options">
          {plan.options.map((o) => (
            <button key={o.edge + o.kind} onClick={() => breakAt(o.edge, o.kind)}>
              {o.label}
            </button>
          ))}
          <button className="tm-quiet" onClick={() => confirm()}>
            I’m not sure yet
          </button>
        </span>
      </>
    )
  else {
    const other = otherKind(walk.pick)
    const more = other && s.cards.find((c) => c.kind === other)
    const said = walk.pick === 'DE' ? 'Here’s the other way you found yourself. The circle is still there, but this line is broken.' : 'Here’s the small step you came up with. The circle is still there, but this line is broken.'
    if (!walk.pick) body = end(wayOut('That’s okay. Seeing the circle is already a step.'))
    else if (step === st.placed && more)
      body = (
        <>
          <p>{said}</p>
          <span className="tm-actions">
            <button className="solid" onClick={() => confirm()}>
              Continue
            </button>
          </span>
        </>
      )
    else if (step === st.rest && more)
      body = (
        <>
          <p>{askOther(other, more)}</p>
          <span className="tm-actions">
            <button className="solid" onClick={confirmOther}>
              That’s it
            </button>
            <button onClick={() => confirm()}>Not now</button>
          </span>
        </>
      )
    else body = end(step >= st.done ? 'That’s the whole map: what happened, what you told yourself, how it felt, where the circle breaks, and what you’ll do.' : said)
  }
  return (
    <div className="tm-ask docked" style={at} role="dialog" aria-label="Building the map together">
      {body}
    </div>
  )
}

// "+ name it" on a feeling card nobody named yet: the two words from the chat (if there were any) or an own word
function NameIt({ options, save }: { options: string[]; save: (w: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([])
  const [v, setV] = useState('')
  const all = [...options, ...sel.filter((w) => !options.includes(w))]
  const toggle = (w: string) => setSel((l) => (l.includes(w) ? l.filter((x) => x !== w) : [...l, w]))
  const addOwn = () => {
    const w = v.replace(/,/g, ' ').trim().toLowerCase()
    if (w && !sel.includes(w)) setSel((l) => [...l, w])
    setV('')
  }
  return (
    <div className="tm-nameprompt">
      <span className="tm-chips">
        {all.map((w) => (
          <button key={w} className={`tm-chip${sel.includes(w) ? ' on' : ''}`} aria-pressed={sel.includes(w)} onClick={() => toggle(w)}>
            {w}
          </button>
        ))}
      </span>
      <span className="tm-ownrow">
        <input id="tm-nameit-word" value={v} maxLength={30} placeholder="my own word" onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addOwn()} />
        <button onClick={addOwn} disabled={!v.trim()}>
          Add
        </button>
      </span>
      <button className="solid" disabled={!sel.length} onClick={() => save(sel)}>
        Save
      </button>
    </div>
  )
}

// A new card judged to be a thought: two blanks the person can fill (or not); the result is their own "another way to see it" card.
function Guide({ at, add, cancel }: { at: { x: number; y: number }; add: (fit: string, other: string) => void; cancel: () => void }) {
  const [fit, setFit] = useState('')
  const [other, setOther] = useState('')
  const first = useRef<HTMLInputElement>(null)
  useEffect(() => first.current?.focus(), [])
  return (
    <div className="tm-guide" style={{ left: at.x, top: at.y }} onPointerDown={(e) => e.stopPropagation()}>
      <label className="tm-field">
        <span>One thing that doesn’t quite fit:</span>
        <input id="tm-guide-fit" ref={first} autoFocus value={fit} onChange={(e) => setFit(e.target.value)} />
      </label>
      <label className="tm-field">
        <span>Another way to see it:</span>
        <input id="tm-guide-other" value={other} onChange={(e) => setOther(e.target.value)} />
      </label>
      <span className="tm-actions">
        <button className="solid" disabled={!fit.trim() && !other.trim()} onClick={() => add(fit, other)}>
          Add
        </button>
        <button onClick={cancel}>Not now</button>
      </span>
    </div>
  )
}

// The person's own Anthropic key: kept in this browser only, sent only to Anthropic.
function KeyPanel({ close }: { close: () => void }) {
  const [v, setV] = useState('')
  const [has, setHas] = useState(Boolean(getKey()))
  const [srv, setSrv] = useState(false)
  useEffect(() => void hasServer().then(setSrv), [])
  return (
    <>
      <div className="tm-dim" onClick={close} />
      <div className="tm-keypanel" role="dialog" aria-label="Your Anthropic API key">
        <span className="tm-tag">AI key</span>
        <p>{has ? 'Your key is saved in this browser.' : srv ? 'No key of your own: the AI runs on this computer’s server.' : 'No key yet. The AI needs your own Anthropic API key.'}</p>
        <label className="tm-field">
          <span>Anthropic API key</span>
          <input id="tm-key" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={v} onChange={(e) => setV(e.target.value)} />
        </label>
        <ul className="tm-keynotes">
          <li>The key stays in this browser and is sent only to Anthropic. Your conversation goes straight from here to Anthropic too; this site has no server.</li>
          <li>Use a key with a monthly spending limit. On a shared computer, press “Forget my key” when you are done.</li>
          <li>Get a key at console.anthropic.com → API keys.</li>
        </ul>
        <a className="tm-menulink" href={`${import.meta.env.BASE_URL}v3/report`} target="_blank" rel="noopener">
          Open the AI report ↗ <small>(for researchers: what the AI heard and why it asked, round by round)</small>
        </a>
        <span className="tm-actions">
          <button className="solid" disabled={!v.trim().startsWith('sk-')} onClick={() => (setKey(v.trim()), setHas(true), setV(''), close())}>
            Save key
          </button>
          {has && <button onClick={() => (setKey(''), setHas(false))}>Forget my key</button>}
          <button onClick={close}>Close</button>
        </span>
      </div>
    </>
  )
}

// "When ___, I will ___" fields, shared by the loop breaker and the "before you go" invitation
function WhenWill({ whenHint, willHint, go, label, no, cancel, extra }: { whenHint: string; willHint: string; go: (when: string, will: string) => void; label: string; no: string; cancel: () => void; extra?: React.ReactNode }) {
  const [when, setWhen] = useState('')
  const [will, setWill] = useState('')
  return (
    <>
      <div className="tm-row">
        <label className="tm-field">
          <span>When</span>
          <input id="tm-step-when" value={when} placeholder={whenHint} onChange={(e) => setWhen(e.target.value)} autoFocus />
        </label>
        <label className="tm-field">
          <span>I will</span>
          <input id="tm-step-will" value={will} placeholder={willHint} onChange={(e) => setWill(e.target.value)} />
        </label>
      </div>
      <span className="tm-actions">
        <button className="solid" disabled={!when.trim() || !will.trim()} onClick={() => go(when, will)}>
          {label}
        </button>
        <button onClick={cancel}>{no}</button>
        {extra}
      </span>
    </>
  )
}

// Click a line in a loop → one guiding question → "When ___ / I will ___" → a Next step card next to that line.
type Ask = { question: string; when_example: string; will_example: string }
function Breaker({ s, edge, loop, done, cancel, keep, drop }: { s: State; edge: Edge; loop: string[]; done: (e: Edge, when: string, will: string, g: Ask) => void; cancel: () => void; keep: () => void; drop: () => void }) {
  const name = (id: string) => s.cards.find((c) => c.id === id)?.text ?? ''
  const [g, setG] = useState<Ask | null>(() => (s.demo ? demoBreak(name(edge.from), name(edge.to)) : null))
  useEffect(() => {
    if (s.demo) return // the script already answered
    let on = true
    ai<Ask>('break', { cards: plain(s.cards), edge, loop: loop.map((id) => s.edges.find((x) => x.id === id)!) }).then(
      (r) => on && setG(r ?? { question: `Between “${name(edge.from)}” and “${name(edge.to)}”, what is one small thing you could do once, soon?`, when_example: '', will_example: '' }),
    )
    return () => void (on = false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tm-pop tm-break" role="dialog" aria-label="Write one thing you could do">
      <span className="tm-tag">
        {name(edge.from)} → {name(edge.to)}
      </span>
      <p>{g ? g.question : '…'}</p>
      <WhenWill
        whenHint={g?.when_example || 'the moment it starts'}
        willHint={g?.will_example || 'one small thing'}
        go={(when, will) => done(edge, when, will, g ?? { question: '', when_example: '', will_example: '' })}
        label="Put it on the map"
        no="Not now"
        cancel={cancel}
        extra={
          edge.by === 'ai' && (
            <>
              <button onClick={keep}>Keep line</button>
              <button onClick={drop}>Remove line</button>
            </>
          )
        }
      />
    </div>
  )
}

// "That's enough for now" with no Next step on the map yet: one invitation, can be skipped
function NextAsk({ risky, add, skip }: { risky: (t: string, where?: string) => boolean; add: (when: string, will: string) => void; skip: () => void }) {
  return (
    <>
      <div className="tm-dim" />
      <div className="tm-pop tm-center" role="dialog" aria-label="One small thing">
        <p>Before you go, is there one small thing you could do next?</p>
        <WhenWill whenHint="the moment it starts" willHint="one small thing" go={(w, i) => (risky(w, 'next step') || risky(i, 'next step') ? skip() : add(w, i))} label="Add it" no="Skip" cancel={skip} />
      </div>
    </>
  )
}

// --- 4 · summary: the person's own cards, put together by the program (no AI sentence) ---------
// "Tonight's map": the circle told in their words, the other way they found, their step, and one question to take with them.
// What CBT is stays folded away: only for those who want to know.
const ROLE: Record<Kind, string> = { A: 'what happened', B: 'what you told yourself', C: 'what you felt', DE: 'another way', NEXT: 'next step' }
function Summary({ s, close }: { s: State; close: () => void }) {
  const p = walkPlan(s.cards, s.edges)
  const card = (id?: string) => s.cards.find((c) => c.id === id)
  const say = (c: Card) => (c.kind === 'C' && c.names?.length ? c.names.join(' and ') : `“${c.text}”`)
  const path = p.circle.map((id) => card(id)!).filter(Boolean) // the circle as it is told: the way in, then round
  const back = card(s.edges.find((e) => e.id === p.close)?.to)
  const de = s.cards.filter((c) => c.kind === 'DE' && !c.side)
  const next = s.cards.filter((c) => c.kind === 'NEXT' && !c.side)
  const side = s.cards.filter((c) => c.side && !c.side.draft) // kept side comments: not the person's own words, so apart from theirs
  return (
    <>
      <div className="tm-dim" onClick={close} />
      <aside className="tm-summary" aria-label="Summary">
        <h2>Tonight’s map</h2>
        {s.risk ? (
          <p>{SAFE}</p>
        ) : path.length ? (
          <>
            <p className="tm-story">
              {path.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ' → '}
                  {say(c)} <span className="tm-role">({i > p.ring && c.kind === 'A' ? 'what you did' : ROLE[c.kind ?? 'A']})</span>
                </span>
              ))}
              {back ? <> → and back to “{back.text}”.</> : '.'}
            </p>
            {de.length > 0 && (
              <section className="tm-sgroup k-DE">
                <span className="tm-kind">The other way you found</span>
                {de.map((c) => (
                  <p key={c.id}>{c.text}</p>
                ))}
              </section>
            )}
            {next.length > 0 && (
              <section className="tm-sgroup k-NEXT">
                <span className="tm-kind">Your next step</span>
                {next.map((c) => (
                  <span key={c.id} className="tm3-nextrow">
                    <p>{c.text}</p>
                    {!c.check?.done && <CalButton card={c} />}
                  </span>
                ))}
              </section>
            )}
            {side.length > 0 && (
              <section className="tm-sgroup k-side">
                <span className="tm-kind">Side comments</span>
                {side.map((c) => (
                  <p key={c.id}>
                    <b>{personaName(c.side!.persona, c.side!.custom)}:</b> {c.text}
                  </p>
                ))}
              </section>
            )}
            <p className="tm-takeaway">
              Often it isn’t what happened that keeps us stuck, but the sentence we tell ourselves in between. Next time it starts going round, try asking: <b>what did I just tell myself?</b>
            </p>
            <details className="tm-method">
              <summary>What is this method?</summary>
              <p>It follows the ABC model from cognitive behavioural therapy (CBT): A, what happened; B, what you told yourself about it; C, what you felt.</p>
              <p>Then D and E: questioning that thought, and finding a more accurate one in your own words. The next step at the end is our own addition.</p>
            </details>
          </>
        ) : (
          <p className="tm-hint">Nothing was put on the map tonight, and that’s okay.</p>
        )}
        <button className="solid" onClick={close}>
          That’s it
        </button>
      </aside>
    </>
  )
}

// "Did it happen?": three days after a next step was made, on the next visit (this browser only). No AI here, no verdict on the outcome.
type Checking = { id: string; step: 'ask' | 'note' | 'notyet'; answer?: 'yes' | 'partly' }
function CheckIn({ s, at, set, answer, later }: { s: State; at: Checking; set: (c: Checking | null) => void; answer: (id: string, a: 'yes' | 'partly', note: string) => void; later: (id: string, letGo: boolean) => void }) {
  const step = s.cards.find((c) => c.id === at.id)!
  const [note, setNote] = useState(s.demo ? DEMO_OUTCOME.note : '')
  let body: React.ReactNode
  if (at.step === 'note')
    body = (
      <>
        <label className="tm3-cilabel" htmlFor="tm3-ci-note">
          What happened?
        </label>
        <textarea id="tm3-ci-note" autoFocus rows={3} value={note} placeholder="e.g. I asked him in the morning, and…" onChange={(e) => setNote(e.target.value)} />
        <span className="tm-actions">
          <button className="solid" onClick={() => answer(at.id, at.answer!, note)}>
            Add to my map
          </button>
          <button className="tm-quiet" onClick={() => set({ id: at.id, step: 'ask' })}>
            Back
          </button>
        </span>
      </>
    )
  else if (at.step === 'notyet')
    body = (
      <>
        <p className="tm3-cibig">That’s okay. Want me to ask again in three days?</p>
        <span className="tm-actions">
          <button className="solid" onClick={() => later(at.id, false)}>
            Ask again in 3 days
          </button>
          <button onClick={() => later(at.id, true)}>Let it go</button>
        </span>
      </>
    )
  else
    body = (
      <>
        <h2 className="tm3-cibig">Did it happen?</h2>
        <span className="tm-actions">
          <button className="solid" onClick={() => set({ id: at.id, step: 'note', answer: 'yes' })}>
            Yes
          </button>
          <button onClick={() => set({ id: at.id, step: 'note', answer: 'partly' })}>Partly</button>
          <button onClick={() => set({ id: at.id, step: 'notyet' })}>Not yet</button>
        </span>
      </>
    )
  return (
    <>
      <div className="tm-dim tm3-cidim" />
      <div className="tm3-checkin" role="dialog" aria-label="Did it happen?">
        <span className="tm-tag">Three days ago you planned</span>
        <p className="tm3-cistep">{step.text}</p>
        {body}
        <p className="tm3-cifoot">
          Only on this browser — your map is saved here, not online.
          <button className="tm-quiet" onClick={() => set(null)}>
            Later
          </button>
        </p>
      </div>
    </>
  )
}

function Referral({ close }: { close: () => void }) {
  return (
    <div className="tm-referral" role="alert">
      <p>
        <b>It sounds like things are really heavy right now.</b> You don’t have to carry this alone. Please reach out to someone now:
      </p>
      <ul>
        <li>Germany · TelefonSeelsorge: 0800 111 0 111 or 0800 111 0 222 (free, 24/7)</li>
        <li>Taiwan · 安心專線: 1925 (24/7)</li>
        <li>In immediate danger: 112 (EU emergency)</li>
      </ul>
      <button onClick={close}>Close</button>
    </div>
  )
}
