// Thought map v2 (/map): chat (separate what happened / what you told yourself / what you felt, name the feeling, see it another way)
// → cards laid out on a canvas → connect them yourself → a summary built from your own cards. Greyscale on purpose.
// The AI calls go through brain.ts (checked there). If there is no key or no answer passes, the stubs below stand in.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isCrisis } from '../triggers.ts'
import { keepLook, LOOK } from './look.ts'
import { setLang, t, ZH } from './lang.ts'
import { SHORT_FONT, shortOf, zoomLevel } from './zoomtext.ts'
import { copyId, isCopy, oneFact, origId } from './onefact.ts'
import { GlassDefs, glassStyle } from './Glass.tsx'
import { CHROMIUM } from './glass.ts'
import { DevPanel } from './dev.tsx'
import { loops } from './graph.ts'
import { tourDemoState } from './demo.ts'
import { afterNaming, demoBreak, demoComment, demoDebate, demoSumUp, demoTalk, DEMO_TALK, DEMO_CUSTOM, DEMO_OUTCOME, demoNewKind, demoSide, demoState, demoLines, demoMade, demoNotes, demoPair, MORE, NEW as DEMO_NEW, norm, SCRIPT } from './demo.ts'
import { ExplainPanel } from './ExplainPanel.tsx'
import { ask, askClose, askOther, askVia, askWhere, candidates, closeGuess, insertNew, otherKind, rewire, sayCircle, stages, through, walkPlan, walkWhy, type Hint, type Plan, type Why } from './walk.ts'
import { arrange, lay, makeCards } from './build.ts'
const laySpine = arrange // MapApp has its own `arrange` (the loose cards)
import { sizeOf } from './size.ts'
import { CardShape, sizeClass } from './Shape.tsx'
import { curve, routes, spine, type Box } from './spine.ts'
import { sideSpot as placeSide } from './sidespot.ts'
import { grid, heads, nextTo, ringRoom, snap } from './grid.ts'
import { answerCard, checkFor, DAY, dueSteps, icsFor, markAsked, snooze, type Check } from './checkin.ts'
import { blurbOf, cleanCustom, conclusionCard, draftCard, goodTop, keepCard, MAX_ABOUT, MAX_NAME, OLD, personaName, pickerOrder, profileImg, rankByWords, schoolOf, sideLabel, keptPoints, pointsOf, pointsText, tagOf, isSaid, type Comment, type Talk, type Custom, type DebateReply, type Persona, type Profile, type Point, type SideMeta, type Turn } from './side.ts'
import { ai, getKey, hasServer, NEED_KEY, setDemo, setKey } from './link.ts'
import { describe, feels, fitView, freeSpot, freeSpotLinked, guessKind, LABEL, optionsFor, segments, summaryOf, tidyPiles, zoomAt, layered, type Kind, type Piles, type View } from './place.ts'
import { getConsent, newSid, saveConsent, upload, type Consent } from './cloud.ts'
import { act, onAct, type Act } from './acts.ts'
import { ChatProgress } from './Progress.tsx'
import { progressOf } from './progress.ts'
import { Tour } from './Tour.tsx'
import { enterKey } from './keys.ts'
import { VoiceChat } from './VoiceChat.tsx'
import { canDebate, inProgress, mineOf, PHONE, unanswered, type SumUp } from './talk.ts'
import { seenTours, tourSteps, type TourId } from './tour.ts'
import { file as fileMap, open as openOld, readHistory, writeHistory } from './history.ts'
import { ConsentModal, HistoryPanel, SharePanel } from './Study.tsx'
import './map.css'
import './looks.css'

type Src = 'you' | 'ai' | 'side' // 'ai' only exists in older saved maps; 'side' = a side comment the person invited (Part 2), never their own words
type Step = { when: string; will: string } // a Next step card: "When {when}, I will {will}."
export type Card = { id: string; text: string; src: Src; x: number; y: number; stack: string[]; kind?: Kind; names?: string[]; from?: number; at?: number; step?: Step; t?: number; pile?: Kind; beside?: string; side?: SideMeta; check?: Check; ring?: { x: number; y: number } } // ring = look=v3: where its copy sits on the loop's circle (onefact.ts), set by the layout; check = a next step's three-day check-in (Part 3); side = a side comment from an AI persona (draft until kept); pile = the pile it still lies in; from = index into msgs of the message it came from; at = story-time rank of a fact (1 = earliest, from the AI or the script); t = last edited; beside = the walk's card it was added beside (on a level with it)
export type Edge = { id: string; from: string; to: string; label?: string; by?: 'ai'; t?: number; cut?: boolean; loop?: boolean } // cut: the line the person chose to break the circle at; loop: on the circle when the map was laid out; by: drawn by "Lay it out for me" until the person keeps it; label: older maps only
// notes: the AI's private understanding after this reply (what material is there, the core, how they're stuck). Never shown in the chat.
export type Notes = { have: Record<string, boolean>; events?: number; named?: boolean; deAsked?: number; core: string; stuck: string; help: string; ready: boolean; heard?: { kind: string; text: string }[]; asked_because?: string; asks?: string } // heard / asked_because: for the AI report (/v3/report); asks: what the reply asks for (the line next to the progress ring); older saves lack them
export type Msg = { role: 'you' | 'ai'; text: string; propose?: boolean; declined?: boolean; notes?: Notes; options?: string[]; naming?: boolean; why?: Why } // why: the demo presenter's popup for this reply; propose: the AI offers a map; options: two words offered for the feeling; naming: the person's chosen words
type Phase = 'chat' | 'layout' | 'map'
// inviting a side comment: choose a persona (or describe one: step 'custom'), then pick one card on the map (on): a thought, a feeling or
// what happened (Nicole 2026-12-08: one card is enough, it used to take a thought and a fact)
export type Commenting = { step: 'persona' | 'custom' | 'pick' | 'thinking' | 'error'; persona?: Persona; custom?: Custom; on?: string }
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
  | { t: 'comment'; at: number; persona: string; on: string; fact?: string; text?: string; trap?: string; failed?: string[] } // a side comment asked for (fact: older maps); failed = why none came (for the AI report)
  | { t: 'challenge'; at: number; persona: string; with: string; you?: string; turns?: Turn[]; point?: string; conclusion?: string; failed?: string[] } // two voices that debated (older maps also: the person's one-line answer to a voice, with 'you')
  // the person talked with a voice (Nicole 2026-12-14): the whole conversation, kept up to date while it goes on (voice = its card's id);
  // end: still open, the window closed, or summed up
  | { t: 'talk'; at: number; voice: string; persona: string; on: string; turns: Turn[]; end: 'open' | 'closed' | 'conclusion'; conclusion?: string }
  | { t: 'close'; at: number; level: Hint; how: 'tap' | 'new' | 'offered' | 'none'; from: string; to: string; guess: string } // how the circle was closed: at which hint level, and whether it matches the program's guess
// spreadAt: how many messages had been sent when the cards were made; areas: column titles; mode: how the person chose to arrange
// demo: the scripted story (/map?demo), demoStep: the next script line; piles: where the piles lie (manual layout); view: pan and zoom
// walk: the guided map is running (step = its stage, see walk.ts); pick = where the person chose to break the circle; hint = how much help closing the circle has taken so far; added = they already wrote "somewhere new" once (one is the limit, so this step always ends); via = a card they added beside another and then tapped: the open line now starts from it
export type State = { tourDemo?: true; sid?: string; phase: Phase; msgs: Msg[]; cards: Card[]; edges: Edge[]; ended: boolean; mode?: 'auto' | 'manual'; risk?: boolean; log?: Log[]; acts?: Act[]; spreadAt?: number; areas?: { name: string; x: number; y: number }[]; demo?: boolean; demoStep?: number; piles?: Piles; view?: View; walk?: { step: number; pick?: 'DE' | 'NEXT'; hint?: Hint; added?: boolean; via?: string } }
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
const TAG: Record<Kind, string> = { A: t('What happened', '發生了什麼'), B: t('Thought', '念頭'), C: t('Felt', '感受'), DE: t('Another way', '另一種看法'), NEXT: t('Next step', '下一步') }
const uid = () => Math.random().toString(36).slice(2, 9)
const fresh = (): State => ({ sid: newSid(), phase: 'chat', msgs: [], cards: [], edges: [], ended: false }) // sid: this map's id in the study cloud and the history
// /map?demo opens the scripted story, fresh; the address is tidied after the first render so a reload keeps going from the saved state
// what they typed to a voice but never sent stays in this browser
const unsentOut = (s: State): State => ({ ...s, cards: s.cards.map((c) => (c.side?.talk?.draft ? { ...c, side: { ...c.side, talk: { ...c.side.talk, draft: undefined } } } : c)) })
const ENTER_DEMO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo')
const load = (): State => {
  if (ENTER_DEMO) return { ...fresh(), demo: true, demoStep: 0 }
  try {
    const st: State = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    return { ...st, sid: st.sid ?? newSid(), cards: dated(st.cards), edges: noVoiceLinks(st.cards, st.edges) }
  } catch {
    return fresh()
  }
}

// two voices that talked it over are joined only through their conclusion card; older saved maps had a line between the two voices.
// A voice that commented on another voice's card (Nicole 2026-12-09) keeps its line to that card.
const noVoiceLinks = (cards: Card[], edges: State['edges']) => {
  const voice = new Map(cards.filter((c) => c.side && !c.side.synth).map((c) => [c.id, c.side!.on]))
  return edges.filter((e) => !(voice.has(e.from) && voice.has(e.to) && voice.get(e.to) !== e.from))
}

const plain = (cards: Card[]) => cards.map(({ id, text, kind }) => ({ id, text, kind }))
export const lastNotes = (msgs: Msg[]) => msgs.findLast((m) => m.notes)?.notes
const nextCard = (when: string, will: string, x: number, y: number): Card => {
  const [w, i] = [when, will].map((t) => t.trim().replace(/[.,;]+$/, ''))
  return { id: uid(), text: t(`When ${w}, I will ${i}.`, `${w}的時候，我會${i}。`), src: 'you', kind: 'NEXT', step: { when: w, will: i }, x, y, stack: [], t: Date.now() }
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
    setNote(t(`Reminder saved for ${WEEKDAY[new Date(due).getDay()]} 7 pm`, `已存好提醒：星期${'日一二三四五六'[new Date(due).getDay()]}晚上 7 點`))
    setTimeout(() => setNote(''), 2000)
  }
  return (
    <span className="tm3-cal">
      <button onClick={save} title={t("A reminder in your own calendar, three days from when you made this step", "在你自己的行事曆加一個提醒，就在你定下這一步的三天後")}>
        {t("Add to calendar", "加到行事曆")}
      </button>
      {note && <span className="tm3-calnote">{note}</span>}
    </span>
  )
}

// --- stubs: used when the AI is unavailable ---------------------------------------------------
// the AI's invitations to see it another way, in order: evidence, logic, a new belief (up to three; the person says every answer themselves)
const INVITE = /doesn.t quite fit|actually look like|want them to tell themselves|不太吻合|不一定對|實際上會是什麼樣子|對自己說什麼/
const stubReply = (msgs: Msg[]): Msg => {
  const mine = msgs.filter((m) => m.role === 'you' && !m.naming)
  const kinds = new Set(mine.flatMap((m) => m.text.split(/(?<=[.!?])\s+|(?<=[。！？])/).map(guessKind)))
  const offered = msgs.filter((m) => m.options?.length).length
  const asked = msgs.filter((m) => m.role === 'ai' && INVITE.test(m.text)).length
  if (msgs.at(-1)?.naming) return { role: 'ai', text: t("Thank you for putting a word to it. Is there anything about this that doesn’t quite fit that thought?", "謝謝你幫這個感受找到名字。我們來檢查一下那個念頭是不是全部的事實：在你平常的生活裡，有沒有一些事情，讓你覺得它不一定對？") }
  // a feeling in the latest message that has no name yet → two different words to choose from
  if (feels(mine.at(-1)?.text ?? '') && offered < 2) return { role: 'ai', text: t("That sounds like the feeling underneath all this. If you put a word to it, which is closer?", "這聽起來是藏在這一切底下的感受。如果要說出來，哪個詞比較接近？"), options: offered ? [t('afraid', '害怕'), t('ashamed', '羞愧')] : [t('dread', '恐懼'), t('overwhelmed', '招架不住')] }
  const lastAi = msgs.findLast((m) => m.role === 'ai')?.text ?? ''
  if (asked && INVITE.test(lastAi)) {
    if (asked === 1) return { role: 'ai', text: t("That is something that does not fit the thought, and it came from you. When you imagine it going wrong, what would that actually look like?", "這是和那個念頭對不上的地方，而且是你自己說的。當你想像事情搞砸，實際上會是什麼樣子？") }
    if (asked === 2) return { role: 'ai', text: t("So that is how it would really look. If a friend had this thought, what would you want them to tell themselves?", "所以真的發生的話，大概會是那樣。如果朋友有這個念頭，你會希望他對自己說什麼？") }
    return { role: 'ai', text: t("That is a kinder way to hold it, and it is yours. I think we have enough to lay this out.", "這是比較溫和的看待方式，而且是你自己的。我想我們已經有足夠的內容可以攤開來看了。"), propose: true }
  }
  if (asked) return { role: 'ai', text: t("Thanks for adding that. I think we have enough to lay this out.", "謝謝你補充。我想我們已經有足夠的內容可以攤開來看了。"), propose: true }
  if (kinds.has('A') && kinds.has('B') && kinds.has('C')) return { role: 'ai', text: t("There are quite a few threads here now, and they are all yours. I think we have enough to lay this out.", "現在這裡有好幾條線索，全是你自己的。我想我們已經有足夠的內容可以攤開來看了。"), propose: true }
  if (!kinds.has('B')) return { role: 'ai', text: t("That is what is coming up for you. When it comes back, what goes through your mind?", "這就是現在浮上來的感覺。當它又回來時，你腦中閃過什麼？") }
  if (!kinds.has('C')) return { role: 'ai', text: t("So there is a thought that keeps returning. How does that leave you feeling?", "所以有一個念頭一直回來。它讓你有什麼感受？") }
  return { role: 'ai', text: t("Thank you. What happened right before it started?", "謝謝你。在它開始之前，發生了什麼事？") }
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

const SAFE = t('Something you wrote sounds really heavy. The map can wait. Please talk to someone now: the numbers are under “Get support”.', '你寫的內容聽起來很沉重。地圖可以等。請現在就找人談談：電話號碼在「尋求支持」裡。')

export default function MapApp() {
  const [s, setS] = useState<State>(load)
  setDemo(!!s.demo) // before any child asks the AI: in demo mode nothing ever does
  const set = (f: (s: State) => State) => setS((p) => tidyPiles(f(p)))
  onAct((a) => setS((p) => ({ ...p, acts: [...(p.acts ?? []), a] })))
  // the parts of a session, for the back office's timeline: only changes seen in this page, not the state a reload brings back
  const was = useRef({ msgs: s.msgs.length, phase: s.phase, walk: !!s.walk, ended: s.ended })
  useEffect(() => {
    const w = was.current
    if (!w.msgs && s.msgs.length) act('chat-start')
    if (w.phase !== 'map' && s.phase === 'map') act('map')
    if (w.walk && !s.walk && s.phase === 'map' && !s.ended) act('walk-end')
    if (!w.ended && s.ended) act('ended')
    was.current = { msgs: s.msgs.length, phase: s.phase, walk: !!s.walk, ended: s.ended }
  }, [s.msgs.length, s.phase, s.walk, s.ended])
  useEffect(() => {
    if (s.tourDemo) return // the tour's sample map is never saved: the person's own map stays in storage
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
    const t = setTimeout(() => void upload(sid, consent.name, unsentOut(s)).then((ok) => ok && !consent.sids.includes(sid) && keepConsent({ ...consent, sids: [...consent.sids, sid] })), 2000)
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
  const [debate, setDebate] = useState<string | null>(null) // a conclusion card whose exchange the left pane shows instead of the conversation
  const [help, setHelp] = useState(false)
  const [focus, setFocus] = useState<{ msg: number; text: string } | null>(null) // the message a clicked card came from, and the card's words
  const [keyOpen, setKeyOpen] = useState(false)
  const [needKey, setNeedKey] = useState(false)
  const [demoMenu, setDemoMenu] = useState(false)
  const [comment, setComment] = useState<Commenting | null>(null)
  // the guided tour (Tour.tsx): each part once, when its screen is calm; "?" replays the part for this screen
  const [tour, setTour] = useState<TourId | null>(null)
  const voices = s.cards.filter((c) => c.side && !c.side.synth)
  const tourIds = { voice: voices.find((c) => c.side!.draft)?.id, voices: ((k) => k.flatMap((a, i) => k.slice(i + 1).filter((b) => canDebate(a, b)).map((b) => [a.id, b.id] as [string, string]))[0])(voices.filter((c) => !c.side!.draft)), conclusion: s.cards.find((c) => c.side?.synth && c.side.draft)?.id }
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
    if (checkin) return { key: `ci${checkin.id}${checkin.step}`, why: { what: t('Three days later, the map asks how the step went.', '三天後，地圖問這一步進行得如何。'), mech: t('Did it happen? The answer becomes a new fact, so the story continues on the same line.', '做到了嗎？回答會變成一件新的事，故事在同一條線上繼續。'), ai: t('Asked one question. Did not judge the outcome or add advice.', '只問一個問題，不評斷結果，也不加建議。') } }
    const draft = s.cards.findLast((c) => c.side?.draft)
    if (draft?.side) return { key: `side${draft.id}`, why: { what: draft.side.persona === 'custom' ? t(`They described a voice of their own (“${personaName('custom', draft.side.custom)}”) and invited its side comment.`, `使用者描述了自己的角色（「${personaName('custom', draft.side.custom)}」），並邀請它留言。`) : t(`They invited a side comment from ${personaName(draft.side.persona).replace(/^(?!A )/, 'the ').toLowerCase()}.`, `使用者邀請${personaName(draft.side.persona)}留言。`), mech: t("A second voice, clearly marked. The trap is named in plain words, never as a label.", "另一個人的看法，標示清楚。思考陷阱用白話說出來，絕不貼標籤。"), ai: t("Wrote one card in that voice. It stays a draft until they keep it.", "用那個角色的口吻寫了一張卡。在使用者留下之前都是草稿。") } }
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
    if (!next) return say(t('Every card already has a line, so there is nothing to arrange.', '每張卡都已經有連線，沒有需要排列的。'))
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
  const toastTimer = useRef(0) // a new toast restarts the clock, so an older one's timer never cuts it short
  const say = (t: string, ms = 2200) => (setToast(t), clearTimeout(toastTimer.current), (toastTimer.current = window.setTimeout(() => setToast(''), ms)))
  const reset = () => (setComment(null), setDebate(null), setSummary(false), setFocus(null), setTalk(true), setAsking(false), setUndo(null), setHist(false))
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
    if (c.side?.synth) return (setDebate(c.id), setTalk(true)) // a conclusion card: the exchange it came from, in the left pane
    if (c.from === undefined || !s.msgs[c.from]) return
    setDebate(null)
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
      {t("The AI needs an Anthropic API key to answer.", "AI 需要 Anthropic API 金鑰才能回應。")}
      <button className="solid" onClick={() => setKeyOpen(true)}>
        {t("Add your key", "輸入你的金鑰")}
      </button>
      <button onClick={() => ((noKeyNag.current = true), setNeedKey(false))}>{t("Not now", "先不要")}</button>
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
  // the demo shows the tour too (Nicole walks through it there); a real map waits for the consent window
  const calm = !tour && (!!consent || !!s.demo) && !s.risk && !keyOpen && !needKey && !demoMenu && !help && !hist && !sharePop && !comment && !asking && !summary && !crisis && !checkin
  // the first part that applies to this screen and this device has not seen yet
  // the map is free to use once the guided walk is over; finishing the walk ends the session and opens the summary, so this is
  // usually after the summary is closed (calm waits for that)
  const free = s.phase === 'map' && !s.walk
  // a real map: the map tour runs once on a sample map before the person's own map (startMapTour below), side comments included,
  // so nothing pops up later; the presenter's demo keeps the tour in parts
  const due: [TourId, unknown][] = s.demo
    ? [['A', s.phase === 'chat'], ['B', free], ['C3', free && tourIds.conclusion], ['C1', free && tourIds.voice], ['C2', free && tourIds.voices]]
    : [['A', s.phase === 'chat']]
  const seen = calm ? seenTours() : []
  // the map tour on the sample map: the person's state waits in `held` and comes back when the tour closes (with what the tour logged)
  const held = useRef<State | null>(null)
  const startMapTour = () => {
    if (held.current || s.phase !== 'map') return
    held.current = s
    setS(tourDemoState())
    setTimeout(() => setTour('B'), 700) // after the sample map is laid out and in view
  }
  const closeTour = () => {
    setTour(null)
    const h = held.current
    if (!h) return
    held.current = null
    setS((p) => ({ ...h, acts: [...(h.acts ?? []), ...(p.acts ?? [])] }))
  }
  const mapTourDue = calm && !s.demo && !s.tourDemo && s.phase === 'map' && !seen.includes('B')
  useEffect(() => {
    if (mapTourDue) startMapTour()
  }, [mapTourDue]) // eslint-disable-line react-hooks/exhaustive-deps
  const nextTour = calm ? (due.find(([id, ok]) => ok && !seen.includes(id) && (id === 'A' || id === 'B' || seen.includes('B')))?.[0] ?? null) : null
  useEffect(() => {
    if (!nextTour) return
    const w = setTimeout(() => setTour(nextTour), 700) // after the screen settles (a new card is brought into view first)
    return () => clearTimeout(w)
  }, [nextTour])
  const onMap = plan && s.walk ? s.cards.filter((c) => c.side || plan.path.slice(0, s.walk!.step + 1).includes(c.id)) : s.cards
  const finish = () => (s.risk || s.cards.some((c) => c.kind === 'NEXT' && !c.side) ? end() : setAsking(true))
  return (
    <div className={`tm${LOOK === 'base' ? '' : ` look-${LOOK}`}${s.phase === 'map' ? (talk ? ' talk-open' : '') : ' solo'}${panel ? ' has-panel' : ''}`}>
      <aside className={`tm-left${talk || s.phase !== 'map' ? '' : ' shut'}`} aria-label={t("Conversation", "對話")} style={s.phase === 'map' ? { width: paneW } : undefined}>
        {(() => {
          const d = debate && s.phase === 'map' ? s.cards.find((c) => c.id === debate && c.side?.synth) : undefined
          return d ? <Exchange card={d} close={() => setDebate(null)} /> : <Chat s={s} set={set} risky={risky} onRisk={() => setCrisis(true)} say={say} ro={s.phase !== 'chat'} focus={focus} notice={s.phase === 'chat' && notice} />
        })()}
        {s.phase === 'map' && <div className="tm-resize" role="separator" aria-orientation="vertical" aria-label={t("Drag to resize the conversation", "拖曳以調整對話欄寬度")} onPointerDown={resize} />}
      </aside>
      <div className="tm-right">
        <div className="tm-top">
          {s.phase === 'map' ? (
          <button className="tm-conv" aria-pressed={talk} onClick={() => setTalk(!talk)}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9 4v16" />
            </svg>
            {t("Conversation", "對話")}
          </button>
          ) : (
            <span />
          )}
          <span className="tm-actions">
            {s.risk && (
              <button className="solid" onClick={() => setCrisis(true)}>
                {t("Get support", "尋求支持")}
              </button>
            )}
            {s.phase === 'map' && !s.ended && undo && (
              <button onClick={() => (setS(undo), setUndo(null), act('undo-arrange'))} title={t("Put the cards back where they were", "把卡片放回原位")}>
                {t("Undo arrange", "復原排列")}
              </button>
            )}
            {s.phase === 'map' && !s.ended && !s.risk && !s.walk && (
              <button onClick={() => (arrange(), act('arrange'))} title={t("Cards you have connected stay put; the others are laid out for you", "已連線的卡片不動，其他的幫你排好")}>
                {t("Arrange for me", "幫我排好")}
              </button>
            )}
            {s.phase === 'map' && !s.ended && (
              <button className="solid" data-tour="enough" onClick={() => (act('enough'), finish())}>
                {t("That’s enough for now", "今天先到這裡")}
              </button>
            )}
            {s.phase === 'map' && !s.risk && !comment && onMap.some((c) => !c.side && (c.kind === 'A' || c.kind === 'B' || c.kind === 'C')) && (
              <button data-tour="invite" onClick={() => setComment(LOOK === 'v3' ? { step: 'pick' } : { step: 'persona' })} title={t("Invite an AI persona to comment on one card on your map", "邀請一位 AI 角色在你地圖上的一張卡留言")}>
                {t("Side comment", "聽聽看法")}
              </button>
            )}
            {s.phase === 'map' && s.ended && <button data-tour="summary" onClick={() => (act('summary'), openSummary())}>{t("Summary", "總結")}</button>}
            {(s.ended || s.phase !== 'chat' || s.msgs.length > 0) && <button onClick={() => (act('new-map'), restart())}>{t("New map", "新地圖")}</button>}
            <button className="tm-keybtn" onClick={() => setKeyOpen(true)} title={t("Your Anthropic API key", "你的 Anthropic API 金鑰")}>
              {t("AI key", "AI 金鑰")}
            </button>
            <button className="tm-lang" onClick={() => (act('lang', ZH ? 'en' : 'zh'), setTimeout(() => setLang(ZH ? 'en' : 'zh'), 60))} title={t('切換成中文 (Switch to Chinese)', 'Switch to English（切換成英文）')} aria-label={t('Language: English. Switch to Chinese', '語言：中文。切換成英文')}>
              {ZH ? <><b>中</b> / EN</> : <>中 / <b>EN</b></>}
            </button>
          </span>
        </div>
        {s.phase === 'layout' && <Layout s={s} set={set} done={() => setTalk(false)} />}
        {s.phase === 'map' && <MapCanvas key={JSON.stringify(s.view)} say={say} s={s} set={set} risky={risky} onOpen={openSource} onPick={(c) => talk && openSource(c)} onBlank={() => debate && (setDebate(null), setTalk(false))} plan={plan} onFinish={(cards) => (s.risk || cards.some((c) => c.kind === 'NEXT' && !c.side) ? end(cards) : setAsking(true))} fitAll={fitAll} comment={comment} setComment={setComment} />}
        {s.phase === 'map' && s.ended && !summary && (
          <button className="tm-pinned" onClick={openSummary} title={t("Open the summary", "開啟總結")}>
            <span className="tm-tag">{t("Tonight’s summary", "今晚的總結")}</span>
            {s.risk ? '…' : summaryOf(s.cards.filter((c) => !c.side), s.edges).names.join(' · ') || t('Open', '打開')}
          </button>
        )}
        {(s.phase === 'map' || s.phase === 'chat') && (
          <button className="tm-q" aria-label={t("Help", "說明")} aria-pressed={help} onClick={() => setHelp(!help)}>
            ?
          </button>
        )}
        {help && (s.phase === 'map' || s.phase === 'chat') && (
          <div className="tm-help">
            <p>
              {s.phase === 'map'
                ? t('Drag a card to move it · drag a dot on its edge to another card to connect · drop a card onto another to stack · select a card, then the eye shows where it came from · double-click a card to edit, the canvas to add · click a line to keep or remove it', '拖動卡片可以移動 · 從卡片邊緣的圓點拉線到另一張卡可以連起來 · 把卡片放到另一張上會疊在一起 · 選一張卡，再點眼睛可以看它從哪句話來 · 雙擊卡片可以編輯，雙擊空白處可以新增 · 點一條線可以保留或刪除')
                : t('Talk it through with the AI first; the map appears when the story is laid out.', '先跟 AI 聊一聊，故事攤開之後，地圖就會出現。')}
            </p>
            <button className="tm-quiet" onClick={() => (setHelp(false), s.phase === 'map' && !s.demo ? startMapTour() : setTour(s.phase === 'chat' ? 'A' : 'B'))}>
              {t('Replay the tour', '重看導覽')}
            </button>
          </div>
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
        <button className="tm-histbtn" aria-label={t("Earlier maps", "之前的地圖")} title={t("Earlier maps", "之前的地圖")} aria-expanded={hist} onClick={() => (setHist(!hist), setSharePop(false))}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l3 2" />
          </svg>
        </button>
        {!s.demo && consent && (
          <button className={`tm-share${consent.share ? ' on' : ''}`} aria-expanded={sharePop} onClick={() => (setSharePop(!sharePop), setHist(false))}>
            {consent.share ? t(`Sharing as ${consent.name}`, `以 ${consent.name} 分享中`) : t('Not shared', '未分享')}
          </button>
        )}
      {s.demo && (
        <div className="tm-demo">
          {demoMenu && (
            <div className="tm-demomenu" role="menu">
              <button role="menuitemcheckbox" aria-checked={explain} className={explain ? 'solid' : ''} onClick={() => (setExplain(!explain), setDemoMenu(false))}>
                {t('Explanations: ', '說明：')}{explain ? t('on', '開') : t('off', '關')}
              </button>
              {(['chat', 'laid', 'summary'] as const).map((to) => (
                <button key={to} role="menuitem" onClick={() => jump(to)}>
                  {{ chat: t("Start chat", "開始對話"), laid: t("Map — guided walk", "地圖：一步步走"), summary: t('Summary', '總結') }[to]}
                </button>
              ))}
              <button role="menuitem" disabled={s.phase !== 'map' || !!s.walk || !s.cards.some((c) => c.kind === 'NEXT' && !c.side?.draft)} onClick={pretend}>
                {t("Pretend 3 days passed", "假裝過了 3 天")}
              </button>
              <button role="menuitem" onClick={() => (setDemoMenu(false), setCrisis(true))}>
                {t("Show crisis card", "顯示危機卡")}
              </button>
              <a role="menuitem" className="tm-menulink" href={`${import.meta.env.BASE_URL}v3/report`} target="_blank" rel="noopener" onClick={() => setDemoMenu(false)}>
                {t("AI report ↗", "AI 報告 ↗")}
              </a>
              <button role="menuitem" onClick={leaveDemo} title={t("Start an empty map that talks to the real AI (your key, or this computer's server)", "開一張空白地圖，連接真的 AI（用你的金鑰，或這台電腦的伺服器）")}>
                {t("Leave demo", "離開示範")}
              </button>
            </div>
          )}
          <button className="tm-demotag" aria-expanded={demoMenu} onClick={() => setDemoMenu(!demoMenu)}>
            {t("Demo", "示範")}
          </button>
        </div>
      )}
      </div>
      {hist && <HistoryPanel list={readHistory()} pick={openEarlier} close={() => setHist(false)} />}
      {sharePop && consent && <SharePanel c={consent} set={keepConsent} close={() => setSharePop(false)} />}
      {!s.demo && !consent && <ConsentModal done={keepConsent} />}
      {tour && <Tour key={tour} id={tour} steps={tourSteps(tour, consent?.name ?? '', tourIds)} close={closeTour} />}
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
            <p>{t("Is something going round and round in your head? Tell me about it, and we’ll pull it apart together.", "腦中有什麼一直轉個不停嗎？說給我聽，我們一起把它拆開來看。")}</p>
            <details>
              <summary>{t("What is this for?", "這是做什麼用的？")}</summary>
              <p>{t("For one specific thing that keeps coming back: something happened, and a thought about it won’t let go.", "適合一件一直回來找你的具體的事：發生了某件事，而某個念頭一直放不下。")}</p>
              <p>{t("Not for emergencies, and not a replacement for a therapist. If you are in danger, please call someone now.", "不適用於緊急狀況，也不能取代治療師。如果你有危險，請現在就打電話給某個人。")}</p>
              <p>{t("Your map stays on this device.", "你的地圖只存在這台裝置上。")}</p>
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
            {t("Want to see it as a map?", "想把它攤成一張地圖看看嗎？")}
            <span className="tm-actions">
              <button className="solid" onClick={go}>
                {t("Yes", "好")}
              </button>
              <button onClick={decline}>{t("Talk a bit more", "再多聊一下")}</button>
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
              placeholder={t("Type…", "輸入…")}
              rows={2}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => enterKey(e) && (e.preventDefault(), send())}
            />
            <div className="tm-inrow">
              <button className="tm-mic" aria-label={t("Voice input", "語音輸入")} onClick={() => say(t('Voice input is coming soon', '語音輸入即將推出'))}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
              {/* no progress to show while someone may be in danger */}
              {!s.risk && <ChatProgress msgs={s.msgs} />}
              <button className="tm-send solid" aria-label={t("Send", "送出")} onClick={send} disabled={!draft.trim()}>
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
          {!s.risk && progressOf(s.msgs).late && !propose && (
            <button className="tm-early" onClick={go}>
              {t("Spread it out now", "現在攤開")}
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
          + {t("my own word", "我自己的詞")}
        </button>
      </div>
      {open && (
        <span className="tm-ownrow">
          <input id="tm-own-word" autoFocus value={v} maxLength={30} placeholder={t("your word", "你的詞")} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => enterKey(e) && addOwn()} />
          <button onClick={addOwn} disabled={!v.trim()}>
            {t("Add", "新增")}
          </button>
        </span>
      )}
      <button className="solid" disabled={!sel.length} onClick={() => confirm(sel)}>
        {t("That’s it", "選好了")}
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
        const guess = s.demo ? null : closeGuess(cards, lines) // no line back from the AI: the program guesses one, still hidden until the person closes the circle
        if (guess) lines = [...lines, guess]
      }
      const laid = lay(cards, lines, { w: innerWidth, h: innerHeight })
      const arrangeLog: Log[] = lines ? [{ t: 'arrange', at: Date.now(), groups: [], lines: laid.edges.map((l) => ({ id: l.id, from: l.from, to: l.to, label: '' })) }] : []
      set((p) => ({ ...p, phase: 'map', ...laid, log: [...(p.log ?? []), entry, ...arrangeLog], spreadAt: p.msgs.length, walk: lines ? { step: 0 } : undefined }))
      done()
    })()
  })
  return <p className="tm-empty tm-wait tm-hold">{s.mode === 'auto' ? t('Laying out your map…', '正在排出你的地圖…') : t('Sorting your words into piles…', '正在把你的話分成幾堆…')}</p>
}

// --- 3 · map -----------------------------------------------------------------------------------
type Drag = { kind: 'move'; id: string; dx: number; dy: number } | { kind: 'link'; from: string; x: number; y: number }
type Pan = { sx: number; sy: number; vx: number; vy: number }
const PICKABLE: Kind[] = ['A', 'B', 'C', 'DE']

// The canvas is a board with an inner layer that is panned and zoomed (transform); everything inside the layer is in canvas coordinates.
// onPick: a card was clicked (the app jumps the open conversation to where it came from)
function MapCanvas({ s, set, risky, onOpen, onPick, onBlank, plan, onFinish, fitAll, comment, setComment, say }: { say: (t: string, ms?: number) => void; s: State; set: Set; risky: (t: string, where?: string) => boolean; onOpen: (c: Card) => void; onPick: (c: Card) => void; onBlank: () => void; plan: Plan | null; onFinish: (cards: Card[]) => void; fitAll: number; comment: Commenting | null; setComment: (c: Commenting | null) => void }) {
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
      if ((e.target as Element | null)?.closest?.('.tm3-profiles-scrim, .tm3-talk')) return // the voice picker and the talk window scroll themselves; the map stays put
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
        act('link')
      }
      if (drag.kind === 'move' && moved.current) {
        const p = pt(e)
        const to = LOOK === 'v2' ? snap(s.cards.filter((c) => c.id !== drag.id).map(boxOf), p.x - drag.dx, p.y - drag.dy, sizeOf(card(drag.id)), ringKeep) : { x: p.x - drag.dx, y: p.y - drag.dy }
        moveTo(drag.id, to.x, to.y)
        act('move')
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
    const up = (e: PointerEvent) => {
      setPan(null)
      if (Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) < 4) closeTalk() // a click on the empty map, not a drag
    }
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
  // a card of the person's (what happened, a thought, a feeling), or a kept voice's comment (Nicole 2026-12-09)
  const canPick = (c: Card) => (!c.side && (c.kind === 'A' || c.kind === 'B' || c.kind === 'C')) || (!!c.side && !c.side.synth && !c.side.draft)
  const pickCard = (c: Card) => {
    if ((comment?.step !== 'pick' && comment?.step !== 'error') || !canPick(c)) return
    setComment({ ...comment, on: comment.on === c.id ? undefined : c.id })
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
  // near: around this point instead (where the talk window was); gone: cards about to leave the map
  const sideSpot = (on: Card, w: number, dh: number, kind: 'DE' | 'NEXT', also?: Card, near?: { x: number; y: number }, gone: string[] = []) =>
    placeSide({ ...on, ...boxOf(on) }, { w, h: dh }, rCards.filter((c) => !gone.includes(c.id)), live.filter((e) => !gone.includes(e.from) && !gone.includes(e.to)), rOpt, kind, also && { ...also, ...boxOf(also) }, near)
  const asking = useRef(0)
  useEffect(() => {
    if (!comment) asking.current++ // the panel was closed
  }, [comment])
  // pick = the voice chosen in look=v3's picker, which opens after the card (Nicole 2026-12-09): it runs at once
  const runComment = async (pick?: Persona) => {
    const on = comment?.on ? find(comment.on) : undefined
    const persona = pick ?? comment?.persona
    if (!comment || !persona || !on) return
    const custom = persona === 'custom' ? cleanCustom(comment.custom) : null
    if (persona === 'custom' && !custom) return setComment({ ...comment, step: 'custom' })
    const ticket = ++asking.current // a panel closed (or a new request) while the AI thinks: its answer is dropped
    setComment({ ...comment, persona, step: 'thinking' })
    const r = s.demo ? demoComment(persona) : await ai<Comment | { failed: string[]; text?: string; trap?: string }>('comment', { persona, custom: custom ?? undefined, thought: { text: on.text, kind: on.kind, ...(on.side && { voice: personaName(on.side.persona, on.side.custom) }) }, cards: s.cards.filter((x) => !x.side?.draft).map((x) => ({ text: x.text, kind: x.kind })) })
    if (ticket !== asking.current) return
    const failed = !r ? ['no answer (no AI key, no connection, or the AI service failed)'] : 'failed' in r ? r.failed : null
    logIt(set, { t: 'comment', persona: custom ? `own voice: ${custom.name}` : persona, on: on.text, text: r?.text, trap: r?.trap, failed: failed ?? undefined })
    act(failed ? 'comment-failed' : 'comment', `${custom ? 'own voice' : persona} on ${on.side ? 'a voice' : on.kind}`)
    if (failed) return setComment({ ...comment, persona, step: 'error' })
    const c = r as Comment
    const sz = sizeOf({ text: c.text, kind: c.kind, side: true })
    const w = sz.w
    const dh = LOOK === 'v2' ? sz.h : sz.h + 70 // the tag, the "Noticed" line and Keep / Discard (look=v2: they sit inside the fixed shape)
    const d = draftCard(c, { persona, ...(custom && { custom }), on: on.id }, LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(on), sz, c.kind, ringKeep) : sideSpot(on, w, dh, c.kind))
    set((st) => ({ ...st, cards: [...st.cards, d], edges: [...st.edges, { id: uid(), from: on.id, to: d.id, by: 'ai' }] }))
    setComment(null)
    setSel(d.id)
    inSight({ x: d.x, y: d.y, w, h: dh })
  }
  // the view stays put while a new draft is already in sight; otherwise it fits the map with the draft
  const inSight = (d: Box) => {
    const b = board.current
    if (!b) return
    const [x0, y0] = [-view.x / view.z, -view.y / view.z]
    const [x1, y1] = [x0 + b.clientWidth / view.z, y0 + b.clientHeight / view.z]
    if (d.x < x0 || d.y < y0 || d.x + d.w > x1 || d.y + d.h > y1) setView(fitView([...shown.map(boxOf), d], b.clientWidth, b.clientHeight, 60, 1))
  }

  // --- challenge (Nicole 2026-12-08): from a voice's card, a line follows the pointer. Click an empty spot: a small window opens there and the
  // person talks with the voice until they sum it up (Nicole 2026-12-14). Click another voice on the same card: the two talk it over.
  // Either way a conclusion card (a draft) follows.
  const isVoice = (c?: Card) => !!c?.side && !c.side.synth
  const [chalRaw, setChal] = useState<{ from: string; x: number; y: number } | null>(null)
  const chal = picking ? null : chalRaw // inviting a side comment ends a challenge
  const [chalBusy, setChalBusy] = useState<{ at: string; text: string; retry?: () => void } | null>(null)
  const chalTicket = useRef(0)
  useEffect(() => {
    if (!chal) return
    const move = (e: PointerEvent) => setChal((c) => c && { ...c, ...pt(e) })
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setChal(null)
    addEventListener('pointermove', move)
    addEventListener('keydown', key)
    return () => (removeEventListener('pointermove', move), removeEventListener('keydown', key))
  })
  const voiceName = (m: SideMeta) => personaName(m.persona, m.custom)
  const idOf = (m: SideMeta) => (m.custom ? 'own voice' : m.persona) // the back office's timeline: the same in both languages
  const others = () => s.cards.filter((x) => !x.side?.draft).map((x) => ({ text: x.text, kind: x.kind }))
  // a conclusion card: between the two voices of a debate, or where the talk window was (near), joined from the voice(s) by waiting lines
  // (Nicole 2026-12-08); the view brings it into sight. gone: an earlier conclusion it replaces
  const addConclusion = (a: Card, also: Card | undefined, text: string, kind: 'DE' | 'NEXT', meta: Parameters<typeof conclusionCard>[2], at?: { x: number; y: number }, gone: string[] = []) => {
    const sz = sizeOf({ text, kind, side: true })
    const dh = LOOK === 'v2' ? sz.h : sz.h + 70
    const main = also ?? a
    const d = conclusionCard(text, kind, meta, LOOK === 'v2' ? nextTo(shown.map(boxOf), boxOf(main), sz, kind, ringKeep) : sideSpot(main, sz.w, dh, kind, also && a, at && { x: at.x + sz.w / 2, y: at.y + dh / 2 }, gone))
    set((st) => ({
      ...st,
      cards: [...st.cards.filter((c) => !gone.includes(c.id)), d],
      edges: [...st.edges.filter((e) => !gone.includes(e.from) && !gone.includes(e.to)), ...[a, also].filter((x): x is Card => !!x).map((x) => ({ id: uid(), from: x.id, to: d.id, by: 'ai' as const }))],
    }))
    setSel(d.id)
    inSight({ x: d.x, y: d.y, w: sz.w, h: dh })
  }

  // --- talking with a voice in the small window (VoiceChat.tsx, talk.ts). The conversation lives on the voice's card, so closing the window,
  // a reload or a slow answer loses nothing
  const [talkOn, setTalkOn] = useState<string | null>(null)
  const talkNow = useRef<string | null>(null) // the same, for an answer that comes back after the window closed
  useEffect(() => void (talkNow.current = talkOn))
  const [talkBusy, setTalkBusy] = useState<Record<string, 'reply' | 'sum'>>({})
  const [sumFailed, setSumFailed] = useState<string | null>(null)
  const [winBox, setWinBox] = useState<Box | null>(null) // where the window is on the screen, for its line
  const busyWith = (id: string, w: 'reply' | 'sum' | null) => setTalkBusy(({ [id]: _was, ...rest }) => (w ? { ...rest, [id]: w } : rest))
  const setTalk = (id: string, f: (k: Talk) => Talk) =>
    set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id && c.side ? { ...c, side: { ...c.side, talk: f(c.side.talk ?? { turns: [] }) } } : c)) }))
  // one entry per conversation in the log, brought up to date until it is summed up; talking on after that starts a new one
  const logTalk = (id: string, v: Card, turns: Turn[], end: 'open' | 'closed' | 'conclusion', conclusion?: string) => {
    const on = find(v.side!.on)?.text ?? ''
    set((p) => {
      if (!p.cards.some((c) => c.id === id)) return p // the voice's card was thrown away meanwhile
      const log = p.log ?? []
      const i = log.findLastIndex((l) => l.t === 'talk' && l.voice === id)
      const was = log[i]
      const entry: Log = { t: 'talk', at: Date.now(), voice: id, persona: voiceName(v.side!), on, turns, end, ...(conclusion && { conclusion }) }
      return { ...p, log: was?.t === 'talk' && was.end !== 'conclusion' ? log.map((l, j) => (j === i ? entry : l)) : [...log, entry] }
    })
  }
  const closeTalk = () => {
    if (!talkOn) return
    const v = find(talkOn)
    const k = v?.side?.talk
    if (v && k && inProgress(k)) {
      logTalk(v.id, v, k.turns, 'closed')
      act('talk-closed', `${idOf(v.side!)}, ${mineOf(k).length} lines so far`)
    }
    setTalkOn(null)
    setWinBox(null)
  }
  const openTalk = (id: string) => {
    setSumFailed(null)
    setSel(null)
    setTalkOn(id)
    const v = find(id)
    if (v?.side) act('talk-open', idOf(v.side))
  }
  // 30 s at most; an answer that comes later is dropped
  const inTime = <T,>(p: Promise<T | null>) => Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), 30_000))])
  const about = (v: Card, turns: Turn[]) => ({ persona: v.side!.persona, custom: v.side!.custom, comment: { text: v.text }, on: { text: find(v.side!.on)?.text }, turns, cards: others() })
  const askVoice = async (id: string, turns: Turn[]) => {
    const v = find(id)
    if (!v?.side) return
    busyWith(id, 'reply')
    logTalk(id, v, turns, 'open')
    const n = turns.filter((x) => x.who === 'you').length
    const r = s.demo ? await new Promise<{ text: string }>((done) => setTimeout(() => done({ text: demoTalk(n - 1) }), 700)) : await inTime(ai<{ text: string } | { failed: string[] }>('talk', about(v, turns)))
    busyWith(id, null)
    if (!r || 'failed' in r) return act('talk-failed', idOf(v.side)) // their line stays; the window offers to try again
    const next = [...turns, { who: voiceName(v.side), text: r.text.trim() }]
    setTalk(id, (k) => ({ ...k, turns: next }))
    logTalk(id, v, next, talkNow.current === id ? 'open' : 'closed')
  }
  const sendTalk = (id: string, text: string) => {
    if (risky(text, 'talking with a voice')) return closeTalk() // not stored, not sent
    const turns = [...(find(id)?.side?.talk?.turns ?? []), { who: 'you', text }]
    setSumFailed(null)
    setTalk(id, (k) => ({ ...k, turns, draft: undefined }))
    void askVoice(id, turns)
  }
  const sumTalk = async (id: string) => {
    const v = find(id)
    const k = v?.side?.talk
    if (!v?.side || !k) return
    setSumFailed(null)
    busyWith(id, 'sum')
    const r = s.demo ? await new Promise<SumUp>((done) => setTimeout(() => done(demoSumUp(mineOf(k))), 700)) : await inTime(ai<SumUp | { failed: string[] }>('sumup', about(v, k.turns)))
    busyWith(id, null)
    if (!r || 'failed' in r) return (act('talk-failed', `${idOf(v.side)}: summing up`), setSumFailed(id))
    summed.current = { id, turns: k.turns, r }
    bumpSummed((n) => n + 1)
  }
  // the conclusion is placed from the map as it is when the answer comes, not as it was when they pressed the button
  const summed = useRef<{ id: string; turns: Turn[]; r: SumUp } | null>(null)
  const [, bumpSummed] = useState(0)
  useEffect(() => {
    const x = summed.current
    summed.current = null
    const v = x && find(x.id)
    if (!x || !v?.side) return
    const m = v.side
    const said = [{ who: voiceName(m), text: v.text }, ...x.turns]
    const synth = { with: 'you' as const, turns: said, said: x.r.said.trim(), agree: x.r.agree.trim(), differ: x.r.differ.trim() }
    const text = pointsText(pointsOf({ persona: m.persona, custom: m.custom, on: v.id, trap: '', synth })!)
    setTalk(v.id, (k) => ({ ...k, done: x.turns.length }))
    logTalk(v.id, v, x.turns, 'conclusion', text)
    act('talk-summed', `${idOf(m)}, ${mineOf({ turns: x.turns }).length} lines`)
    if (talkOn === v.id) {
      setTalkOn(null)
      setWinBox(null)
    }
    // a conclusion of this conversation that is still a draft makes room for the new one; a kept one stays
    const old = s.cards.filter((c) => c.side?.synth?.with === 'you' && c.side.on === v.id && c.side.draft).map((c) => c.id)
    addConclusion(v, undefined, text, x.r.kind, { persona: m.persona, ...(m.custom && { custom: m.custom }), on: v.id, synth }, m.talk?.at, old)
  })
  // Esc closes the window; the keyboard goes back to the voice's card
  useEffect(() => {
    if (!talkOn) return
    const id = talkOn
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229) return
      closeTalk()
      setTimeout(() => board.current?.querySelector<HTMLElement>(`[data-card="${id}"] .tm3-talkdot, [data-card="${id}"] .tm3-challenge`)?.focus())
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const talkCard = talkOn && !picking && !ro ? find(talkOn) : undefined
  // what the line can do: shown beside the pointer, or along the bottom on a phone (no pointer, no Esc key there)
  const narrow = innerWidth <= PHONE
  const chalFrom = chal ? find(chal.from) : undefined
  const chalName = chalFrom?.side ? voiceName(chalFrom.side) : ''
  const chalHint = shown.some((c) => canDebate(chalFrom, c))
    ? t(`Click empty space to talk with ${chalName}, or a lit comment to let the two debate`, `點空白處跟${chalName}聊，或點發亮的留言讓兩位辯論`)
    : t(`Click empty space to talk with ${chalName}`, `點空白處跟${chalName}聊`)
  const runDebate = async (aId: string, bId: string) => {
    const [a, b] = [find(aId), find(bId)]
    if (!a?.side || !b?.side) return
    const [ma, mb] = [a.side, b.side]
    const [na, nb] = [voiceName(ma), voiceName(mb)]
    const ticket = ++chalTicket.current
    setChalBusy({ at: bId, text: t(`${na} and ${nb} are talking it over…`, `${na}和${nb}正在討論…`) })
    const r = s.demo ? demoDebate() : await ai<DebateReply | { failed: string[] }>('debate', { a: { persona: ma.persona, custom: ma.custom, text: a.text, on: find(ma.on)?.text }, b: { persona: mb.persona, custom: mb.custom, text: b.text, on: find(mb.on)?.text }, cards: others() })
    if (ticket !== chalTicket.current) return
    const failed = !r ? ['no answer (no AI key, no connection, or the AI service failed)'] : 'failed' in r ? r.failed : null
    if (failed || !r || 'failed' in r) {
      logIt(set, { t: 'challenge', persona: na, with: nb, failed: failed ?? undefined })
      return setChalBusy({ at: bId, text: t(`${na} and ${nb} couldn’t talk it over right now.`, `${na}和${nb}現在沒辦法討論。`), retry: () => void runDebate(aId, bId) })
    }
    const turns: Turn[] = [{ who: na, text: a.text }, { who: nb, text: b.text }, ...r.turns.map((t) => ({ who: t.who === 'a' ? na : nb, text: t.text }))]
    // three points (Nicole 2026-12-09): what both accept, then each one's case where they differ most; the person keeps one side or both
    const split = { common: r.common.trim(), a: r.a.trim(), b: r.b.trim() }
    const text = pointsText(pointsOf({ ...ma, synth: { with: mb.persona, ...(mb.custom && { withCustom: mb.custom }), turns, split } })!)
    logIt(set, { t: 'challenge', persona: na, with: nb, turns, point: r.point, conclusion: text })
    act('debate', `${idOf(ma)} & ${idOf(mb)}`)
    setChalBusy(null)
    addConclusion(find(aId) ?? a, find(bId) ?? b, text, r.kind, { persona: ma.persona, ...(ma.custom && { custom: ma.custom }), on: bId, synth: { with: mb.persona, ...(mb.custom && { withCustom: mb.custom }), turns, point: r.point, split } })
  }
  // a conclusion's points the person tapped (Nicole 2026-12-09): Keep keeps only those, or every point when none was tapped
  const [picks, setPicks] = useState<Record<string, number[]>>({})
  const togglePick = (id: string, i: number) => setPicks((p) => ({ ...p, [id]: p[id]?.includes(i) ? p[id].filter((x) => x !== i) : [...(p[id] ?? []), i].sort() }))
  const kept = (c: Card, pick?: number[]): Card => {
    if (!pick?.length || !c.side?.synth || !pointsOf(c.side)) return c
    const side = { ...c.side, synth: { ...c.side.synth, pick } }
    return { ...c, text: pointsText(keptPoints(side)), side }
  }
  const keepSide = (id: string) => set((st) => ({ ...st, cards: st.cards.map((c) => (c.id === id ? { ...keepCard(kept(c, picks[id])), t: Date.now(), check: c.kind === 'NEXT' ? checkFor(Date.now()) : undefined } : c)), edges: st.edges.map((e) => (e.to === id ? { ...e, by: undefined } : e)) }))

  // one gap hint at a time, from the program: a feeling nothing leads into; a line straight from what happened to a feeling
  // the hint about the newest card or line comes first; a card that lies in a pile gets its hint to the left of the pile, clear of the pile label
  const gaps = (ro || s.risk || walk || picking ? [] : [
    ...shown.filter((c) => c.kind === 'C' && !s.edges.some((e) => e.to === c.id)).map((c) => ({ key: `c${c.id}`, text: t("What happened before this?", "在這之前發生了什麼？"), x: c.pile ? c.x - 12 : c.x, y: c.pile ? c.y + 10 : c.y - 34, left: !!c.pile, t: c.t ?? 0 })),
    ...live.filter((e) => card(e.from).kind === 'A' && card(e.to).kind === 'C').map((e) => ({ key: `e${e.id}`, text: t("What did you tell yourself in between?", "中間你對自己說了什麼？"), x: mid(e).x - 110, y: mid(e).y - 44, left: false, t: e.t ?? 0 })),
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
      className={`tm-board${ro ? ' ro' : ''}${pan ? ' panning' : ''}${chal ? ' challenging' : ''}`}
      ref={board}
      // the board clips its overflow; focusing a card off-screen would still scroll it and shift the whole map (the looks only, base unchanged)
      onScroll={LOOK !== 'base' ? (e) => ((e.currentTarget.scrollLeft = 0), (e.currentTarget.scrollTop = 0)) : undefined}
      onPointerDown={(e) => {
        if (e.target !== board.current) return
        onBlank()
        if (chal) {
          // the challenge line lands on an empty spot: the window to talk with the voice opens there
          const [p, id] = [pt(e), chal.from]
          setTalk(id, (k) => ({ ...k, at: p }))
          setChal(null)
          addEventListener('pointerup', () => openTalk(id), { once: true }) // opened once the button is let go: the press would take the focus away again
          return
        }
        setSel(null)
        setOpenLoop(null)
        setLineMenu(null)
        setKindMenu(null)
        if (e.button === 0) setPan({ sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y })
      }}
      onDoubleClick={(e) => {
        if (ro || picking || chal || e.target !== board.current) return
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
                <path className={'tm3-line' + (loop ? ' is-loop' : '') + (x.by === 'ai' ? ' is-waiting' : '') + (x.cut ? ' is-cut' : '')} d={d} markerEnd={`url(#tm3-arrow${loop ? '-loop' : ''})`} />
                {click && (
                  <path className="tm3-hit" d={d}>
                    <title>{cut ? cut.label : loop ? t('Write one thing you could do here', '在這裡寫下一件你可以做的事') : x.by === 'ai' ? t('Drawn for you. Click to keep or remove it', '這條線是幫你畫的，點一下可以留下或移除') : t('Click to remove this line', '點一下移除這條線')}</title>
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
          {talkCard && winBox && (() => {
            const a = center(talkCard)
            return <line x1={a.x} y1={a.y} x2={(winBox.x + winBox.w / 2 - view.x) / view.z} y2={(winBox.y + winBox.h / 2 - view.y) / view.z} className="tm3-temp is-challenge" />
          })()}
          {chal && find(chal.from) && (() => {
            const a = center(card(chal.from))
            return <line x1={a.x} y1={a.y} x2={chal.x} y2={chal.y} className="tm3-temp is-challenge" />
          })()}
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
                {x.by === 'ai' && <button onClick={() => (keepLine(x.id), setLineMenu(null))}>{t("Keep", "留下")}</button>}
                <button onClick={() => (dropLine(x.id), setLineMenu(null))}>{t("Remove", "移除")}</button>
                <button aria-label={t("Close", "關閉")} onClick={() => setLineMenu(null)}>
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
            <button aria-label={t("Dismiss", "關閉")} onClick={() => setGapOff((l) => [...l, gap.key])}>
              ×
            </button>
          </span>
        )}
        {chalBusy && find(chalBusy.at) && (
          <span className="tm3-chalbusy" role="status" style={{ left: find(chalBusy.at)!.x, top: find(chalBusy.at)!.y + hOf(chalBusy.at) + 12 }}>
            {chalBusy.text}
            {chalBusy.retry && <button onClick={chalBusy.retry}>{t("Try again", "再試一次")}</button>}
            {chalBusy.retry && (
              <button aria-label={t("Dismiss", "關閉")} onClick={() => setChalBusy(null)}>
                ×
              </button>
            )}
          </span>
        )}
        {chal && !narrow && (
          // near the right edge the hint sits to the left of the pointer, so it never runs off the board
          <span className={`tm3-chalhint${chal.x * view.z + view.x > innerWidth - 540 ? ' left' : ''}`} style={{ left: chal.x, top: chal.y, '--z': view.z } as React.CSSProperties}>
            {chalHint} · {t('Esc cancels', '按 Esc 取消')}
          </span>
        )}
        {partner && find(partner) && (
          <span className="tm-droplabel" style={{ left: find(partner)!.x, top: find(partner)!.y - 28 }}>
            {t("Drop here to stack", "放在這裡疊起來")}
          </span>
        )}

        {walk && !comment && walk.step < walk.plan.path.length && find(walk.plan.path[walk.step]) &&
          (['l', 'r'] as const).map((side) => {
            // the card being placed: its left and right points glow, there may be more on this level
            const c = find(walk.plan.path[walk.step])!
            return <button key={side} className={`tm-side ${side}`} style={{ left: c.x + (side === 'r' ? wOf(c) : 0), top: c.y + hOf(c.id) / 2 }} aria-label={t("Add a card beside this one", "在旁邊新增一張卡")} title={t("Add a card beside this one", "在旁邊新增一張卡")} onClick={() => setBeside({ id: c.id, side })} />
          })}
        {shown.map((c) => {
          const ghost = !!walk && ((walk.step < walk.plan.path.length && c.id === walk.plan.path[walk.step]) || (walk.step === walk.st.rest && c.kind === other))
          const box = { w: wOf(c), h: LOOK === 'v2' ? sizeOf(c).h : hOf(c.id) }
          return (
          <div
            key={c.id}
            data-card={c.id}
            ref={(el) => void (el ? refs.current.set(c.id, el) : refs.current.delete(c.id))}
            className={`tm-card tm3-card is-${c.kind ?? 'none'}${ghost ? ' ghost' : ''}${choosing && canTap(c.id) ? ' pickable' : ''}${choosing && c.id === tailId ? ' tail' : ''}${lit.includes(c.id) ? ' cand' : ''}${sel === c.id ? ' sel' : ''}${partner === c.id ? ' lit' : ''}${c.stack.length ? ' stacked' : ''}${drag?.kind === 'move' && drag.id === c.id ? ' dragging' : ''}${c.side ? ' is-side' : ''}${c.side?.draft ? ' is-draft' : ''}${picking ? (canPick(c) && (comment!.step === 'pick' || comment!.step === 'error') ? ' is-pickable' : ' is-unpickable') : ''}${chal && c.id !== chal.from ? (canDebate(find(chal.from), c) ? ' is-pickable' : ' is-unpickable') : ''}${picking && comment!.on === c.id ? ' is-picked' : ''}${c.side?.synth ? ' is-synth' : ''}${chal && canDebate(find(chal.from), c) ? ' is-target' : ''}${LOOK === 'v2' ? ' ' + sizeClass(box.w, box.h) : ''}${v2Pair.has(c.id) ? ' is-pair' : ''}${twinLit === c.id ? ' is-twin' : ''}`}
            style={{ left: c.x, top: c.y, width: box.w, ...(LOOK === 'v2' ? { height: box.h } : {}), ...(LOOK === 'v3' && CHROMIUM && c.kind !== 'A' && !ghost ? glassStyle(box.w, box.h) : {}) }}
            onPointerDown={(e) => {
              if (editCard === c.id || (e.target as HTMLElement).closest('button,input')) return
              if (picking) return pickCard(c)
              if (chal) {
                // the challenge line lands on a card: another voice → the two talk it over; the voice itself → never mind; any other card → keep looking
                if (c.id === chal.from) setChal(null)
                else if (isVoice(c)) {
                  // two voices only talk it over when both commented on the same card (Tyler 2026-12-10): otherwise they discuss different things
                  if (!canDebate(find(chal.from), c)) return say(find(chal.from)?.side?.on === c.side?.on ? t('A voice can’t debate itself.', '同一位角色不會跟自己辯論。') : t('Two voices can only debate when they commented on the same card.', '要在同一張卡上留言，才能辯論。'), 5000)
                  setChal(null)
                  void runDebate(chal.from, c.id)
                }
                return
              }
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
                    if (added.current.has(c.id)) act('new-card')
                    else if (t !== c.text) act('edit')
                    edit(c.id, (x) => ({ ...x, text: t }))
                    if (added.current.delete(c.id)) void sort(c.id, t)
                  } else remove(c.id) // an empty new card disappears
                  setEditCard(null)
                }}
                onKeyDown={(e) => enterKey(e) && (e.preventDefault(), e.currentTarget.blur())}
              />
            ) : c.side && pointsOf(c.side) ? (
              <Points m={c.side} picked={c.side.draft && !ro ? (picks[c.id] ?? []) : undefined} onPick={(i) => togglePick(c.id, i)} />
            ) : (
              <span className="tm-text">{c.text}</span>
            )}
            {LOOK === 'v3' && editCard !== c.id && (
              <span className="tm-zt" aria-hidden="true">
                {c.side && pointsOf(c.side) ? pointsShort(c.side) : shortOf(c.text, c.kind)}
              </span>
            )}
            {c.side && (
              <>
                <span className="tm3-sidetag">{tagOf(c.side)}</span>
                {c.side.trap && <span className="tm3-trap">{t("Noticed: ", "注意到：")}{c.side.trap}</span>}
                {(c.side.draft || (isVoice(c) && !ro)) && (
                  <span className="tm3-draftbar">
                    {/* every draft, conclusions too, has just Keep / Discard (Nicole 2026-12-09); on a conclusion the tapped points are what Keep keeps */}
                    {c.side.draft && (
                      <>
                        <button className="solid" onClick={() => (act('keep', c.side!.synth ? `conclusion ${picks[c.id]?.length || 'all'} of ${(pointsOf(c.side!)?.length ?? 1) - (c.side!.synth.said ? 1 : 0)}` : idOf(c.side!)), keepSide(c.id))}>
                          {t("Keep", "留下")}
                        </button>
                        <button onClick={() => (act('discard', c.side!.synth ? 'conclusion' : idOf(c.side!)), remove(c.id), setSel(null))}>{t("Discard", "丟棄")}</button>
                      </>
                    )}
                    {/* challenge sits in the same row as Keep / Discard and is always there on a voice's card (Nicole 2026-12-08),
                        during the guided walk too: talking back to a voice must not wait for the summary (Tyler 2026-12-10) */}
                    {isVoice(c) && !ro && (
                      <button
                        className="tm3-challenge"
                        disabled={picking || !!chal}
                        title={t("Draw a line to an empty spot to talk with this voice, or to another comment on the same card to let the two debate", "拉一條線到空白處，跟這位角色聊；或拉到同一張卡上的另一張留言，讓兩位辯論")}
                        onClick={(e) => {
                          e.stopPropagation()
                          setSel(null)
                          closeTalk()
                          setChal({ from: c.id, ...center(c) })
                        }}
                      >
                        {t("Challenge", "辯論")}
                      </button>
                    )}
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
                    + {t("name it", "說出感受")}
                  </button>
                )}
              </span>
            )}
            {naming === c.id && <NameIt options={optionsFor(s.msgs, c.from ?? -1)} save={(w) => nameIt(c.id, w)} />}
            <button className="tm-kind" disabled={ro || c.kind === 'NEXT' || !!c.side} onClick={() => setKindMenu(kindMenu === c.id ? null : c.id)} title={c.kind === 'NEXT' ? undefined : t("Change what kind of card this is", "變更這張卡的種類")}>
              {c.kind ? TAG[c.kind] : t('Pick a kind', '選擇種類')}
            </button>
            {kindMenu === c.id && (
              <div className="tm-kindmenu">
                {PICKABLE.map((k) => (
                  <button key={k} className={k === c.kind ? 'solid' : ''} onClick={() => (act('kind', k), edit(c.id, (x) => ({ ...x, kind: k, pile: undefined, names: k === 'C' ? x.names : undefined })), setKindMenu(null))}>
                    {LABEL[k]}
                  </button>
                ))}
              </div>
            )}
            {sel === c.id && editCard !== c.id && ((c.from !== undefined && s.msgs[c.from]) || c.side?.synth) && (
              <button className="tm-eye" aria-label={c.side?.synth ? t('Show the exchange', '顯示對話經過') : t('Show where this came from', '顯示這張卡的出處')} title={c.side?.synth ? t('Show the exchange', '顯示對話經過') : t('Show where this came from', '顯示這張卡的出處')} onClick={() => onOpen(c)}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            )}
            {isVoice(c) && !ro && talkOn !== c.id && inProgress(c.side!.talk) && (
              // a conversation that is not summed up yet: the way back to it, the same size however far the map is zoomed out (Nicole 2026-12-14)
              <button
                className="tm3-talkdot"
                style={{ '--z': Math.min(1, view.z) } as React.CSSProperties}
                aria-label={t(`Your talk with ${voiceName(c.side!)} isn’t summed up yet`, `你和${voiceName(c.side!)}的對話還沒整理`)}
                title={t(`Your talk with ${voiceName(c.side!)} isn’t summed up yet`, `你和${voiceName(c.side!)}的對話還沒整理`)}
                onClick={() => (setChal(null), closeTalk(), openTalk(c.id))}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
                  <path d="M5 4h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z" />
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
                {c.stack.map((st, i) => (
                  <div key={i}>
                    <span>{st}</span>
                    {!ro && <button onClick={() => unstack(c.id, i)}>{t("pull out", "移出這疊")}</button>}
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
                  title={t("Drag to another card to connect", "拖到另一張卡上連線")}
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
              className={`tm-card tm3-card is-${o.kind ?? 'none'} is-copy${twinLit === o.id ? ' is-twin' : ''}${sel === o.id ? ' sel' : ''}${chal ? ' is-unpickable' : ''}`}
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

      {chal && narrow && <span className="tm3-chalhint is-phone">{chalHint}</span>}
      {talkCard?.side &&
        (() => {
          const b = board.current
          const id = talkCard.id
          const k = talkCard.side.talk ?? { turns: [] }
          const c = boxOf(talkCard)
          const scr = (p: { x: number; y: number }) => ({ x: p.x * view.z + view.x, y: p.y * view.z + view.y })
          return (
            <VoiceChat
              key={id}
              name={voiceName(talkCard.side)}
              comment={talkCard.text}
              talk={k}
              hint={s.demo && !unanswered(k) ? (DEMO_TALK[mineOf(k).length]?.you ?? '') : ''}
              at={scr(k.at ?? { x: c.x + c.w + 24, y: c.y })}
              card={{ ...scr(c), w: c.w * view.z, h: c.h * view.z }}
              board={{ w: b?.clientWidth ?? 1200, h: b?.clientHeight ?? 700 }}
              busy={talkBusy[id] ?? null}
              sumFailed={sumFailed === id}
              send={(x) => sendTalk(id, x)}
              retry={() => void askVoice(id, k.turns)}
              sum={() => void sumTalk(id)}
              close={closeTalk}
              keep={(d) => !isCrisis(d) && (talkCard.side?.talk?.draft ?? '') !== d && setTalk(id, (x) => ({ ...x, draft: d || undefined }))}
              placed={setWinBox}
            />
          )
        })()}
      {open && (
        <div className="tm-pop">
          <p>{t("This kind of circle is very common. Which of these links do you have the most power to cut? Tap that line.", "這種循環很常見。這幾條線裡，哪一條你最有辦法剪斷？點那條線。")}</p>
          <span className="tm-actions">
            <button onClick={() => setOpenLoop(null)}>{t("Close", "關閉")}</button>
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
          return <WalkStep key={`${walk.step}-${hint}-${via ?? ''}`} s={s} walk={walk} at={at} hint={hint} viaAfter={viaAfter} takeVia={takeVia} moreHelp={moreHelp} takeGuess={takeGuess} addNew={addNew} beside={beside} setBeside={setBeside} addSide={addSide} confirm={confirm} confirmOther={confirmOther} fixCard={fixCard} dropClose={dropClose} breakAt={breakAt} invite={() => (leave(), setComment(LOOK === 'v3' ? { step: 'pick' } : { step: 'persona' }))} leave={leave} finish={finishWalk} />
        })()}
      {comment && <SidePanel comment={comment} s={s} set={setComment} run={runComment} at={{ left: '50%', bottom: 16, transform: 'translateX(-50%)', width: Math.max(300, Math.min(460, (board.current?.clientWidth ?? 1200) - 2 * 232)) }} />}
      {!s.cards.length && <p className="tm-empty board">{t("Double-click anywhere to add a card.", "在任意空白處點兩下，新增一張卡。")}</p>}
      <div className="tm-zoom" role="group" aria-label={t("Zoom", "縮放")}>
        <button aria-label={t("Zoom out", "縮小")} onClick={() => zoomBy(1 / 1.25)}>
          −
        </button>
        <button className="pct" aria-label={t("Reset zoom to 100%", "縮放重設為 100%")} onClick={() => setView((v) => zoomAt(v, 1, board.current!.clientWidth / 2, board.current!.clientHeight / 2))}>
          {Math.round(view.z * 100)}%
        </button>
        <button aria-label={t("Zoom in", "放大")} onClick={() => zoomBy(1.25)}>
          +
        </button>
        <button onClick={fit}>{t("Fit", "全覽")}</button>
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

// zoomed out: a conclusion with points reads "Adler · Seneca" (or "Adler · you"); once one point is kept, the gist of that point
const pointsShort = (m: SideMeta) => {
  const ps = keptPoints(m).filter((_, i) => !isSaid(m, i))
  if (ps.length === 1) return shortOf(ps[0].text, 'DE')
  return `${personaName(m.persona, m.custom)} · ${m.synth!.with === 'you' ? t('you', '你') : personaName(m.synth!.with as Persona, m.synth!.withCustom)}`
}
// a conclusion's points, one a line (Nicole 2026-12-09). picked: on a draft, the points can be tapped; Keep then keeps only the tapped ones
// (all when none is tapped). Once kept, only the kept points show. all: show every point (the exchange pane)
function Points({ m, picked, onPick, all }: { m: SideMeta; picked?: number[]; onPick?: (i: number) => void; all?: boolean }) {
  const ps = all || picked ? pointsOf(m)! : keptPoints(m)
  const line = (p: Point) => (
    <>
      {p.who && <b>{p.who}</b>} {p.text}
    </>
  )
  return (
    <span className={`tm-text tm3-split${picked?.length ? ' is-choosing' : ''}`}>
      {ps.map((p, i) =>
        picked && !isSaid(m, i) ? (
          <button
            key={i}
            className={`tm3-pos${i === 0 && ps.length > 1 ? ' tm3-common' : ''}${picked.includes(i) ? ' is-chosen' : ''}`}
            aria-pressed={picked.includes(i)}
            title={t("Tap the points you want to keep; Keep with none tapped keeps them all", "點選想留下的論點；都沒點就按「留下」會全部保留")}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => (e.stopPropagation(), onPick?.(i))}
          >
            {line(p)}
          </button>
        ) : (
          <span key={i} className={`tm3-pos${i === 0 && ps.length > 1 ? ' tm3-common' : ''}${!p.who ? ' tm3-cue' : ''}`}>
            {line(p)}
          </span>
        ),
      )}
    </span>
  )
}

// the left pane for a conclusion card (the eye): the exchange it came from, in the conversation's own bubbles
function Exchange({ card, close }: { card: Card; close: () => void }) {
  const m = card.side!
  return (
    <main className="tm-chat tm3-exchange">
      <div className="tm-msgs">
        <p className="tm-pill">{tagOf(m)}</p>
        {m.synth!.point && (
          <p className="tm3-point">
            <b>{t("The point", "討論的重點")}</b> {m.synth!.point}
          </p>
        )}
        {m.synth!.turns.map((x, i) => (
          <p key={i} className={`tm-msg ${x.who === 'you' ? 'you' : 'ai'}`}>
            <b className="tm3-who">{x.who === 'you' ? t('You', '你') : x.who}</b>
            {x.text}
          </p>
        ))}
        <p className="tm-msg ai tm3-conclusion">
          <b className="tm3-who">{m.synth!.split && !m.synth!.split.common ? t('Where they still differ', '仍有分歧的地方') : t('Conclusion', '結論')}</b>
          {pointsOf(m) ? <Points m={m} all /> : card.text}
        </p>
      </div>
      <div className="tm-input tm3-exchange-foot">
        <button onClick={close}>{t("Back to the conversation", "回到對話")}</button>
      </div>
    </main>
  )
}

// inviting a side comment: the persona first (or a voice they describe), then a thought or feeling and a fact on the map
function SidePanel({ comment, s, set, run, at }: { comment: Commenting; s: State; set: (c: Commenting | null) => void; run: (pick?: Persona) => void; at: React.CSSProperties }) {
  const text = (id?: string) => s.cards.find((c) => c.id === id)?.text
  const busy = comment.step === 'thinking'
  // look=v3 (Nicole 2026-12-09): the card first, then the picker, with the three voices that fit the card best first.
  // The AI suggests them; the demo, a failed answer or a slow one (5 s) fall back to the words on the card (side.ts rankByWords)
  const card = s.cards.find((c) => c.id === comment.on)
  const [rank, setRank] = useState<{ on: string; top: Profile[] } | null>(null)
  const without = card?.side?.persona // the voice whose comment the card is: not suggested to answer itself (Nicole 2026-12-09)
  const asks = LOOK === 'v3' && comment.step === 'persona' && !!card && !s.demo
  useEffect(() => {
    if (!asks || !card) return
    let live = true
    const on = card.id
    const fall = () => ({ on, top: rankByWords(card.text, without) })
    const done = (r: { on: string; top: Profile[] }) => live && setRank((x) => (x?.on === on ? x : r))
    const slow = setTimeout(() => done(fall()), 5000)
    void ai<{ top: Profile[] }>('rank', { card: { text: card.text, kind: card.kind }, without, cards: s.cards.filter((x) => !x.side).map((x) => ({ text: x.text, kind: x.kind })) }).then((r) => done(r && goodTop(r.top, without) ? { on, top: r.top } : fall()))
    return () => {
      live = false
      clearTimeout(slow)
    }
  }, [asks, card?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const top = !card ? null : s.demo ? rankByWords(card.text, without) : rank?.on === card.id ? rank.top : null // null: still asking
  const close = (
    <button className="tm-quiet tm3-close" aria-label={t("Close", "關閉")} disabled={busy} onClick={() => set(null)}>
      ×
    </button>
  )
  // look=v3: the profiles as big cards in the middle of the screen, three a row (Figma 506:339; no hashtags since 2026-12-09);
  // the card is already picked, so choosing a voice asks for the comment at once
  const tile = (p: Profile, suggested = false) => (
    <button key={p} className={`tm3-profile${suggested ? ' is-suggested' : ''}`} onClick={() => (act('pick-voice', `${p}${suggested ? ' (suggested)' : ''}`), run(p))}>
      <img src={profileImg(p)} alt="" draggable={false} />
      <span className="tm3-profile-name">
        <b>{personaName(p)}</b>
        <span className="tm3-profile-school">{schoolOf(p)}</span>
      </span>
      <span className="tm3-profile-line">{blurbOf(p)}</span>
    </button>
  )
  if (comment.step === 'persona' && LOOK === 'v3')
    return (
      <div className="tm3-profiles-scrim" onPointerDown={(e) => e.target === e.currentTarget && set(null)}>
        <div className="tm3-profiles" role="dialog" aria-label={t("Choose a voice", "選擇角色")}>
          <p className="tm3-sidehead">
            <b>{t("Who would you like to hear from?", "想聽聽誰的看法？")}</b>
            <span className="tm3-headbtns">
              <button className="tm-quiet" onClick={() => set({ step: 'pick', on: comment.on })}>
                {t("Back", "返回")}
              </button>
              {close}
            </span>
          </p>
          <p className="tm-tip">
            {card?.side ? t(`On ${personaName(card.side.persona, card.side.custom)}’s comment`, `${personaName(card.side.persona, card.side.custom)}的留言`) : t('On your card', '你的卡片')}{t(': “', '：「')}{card?.text}{t('”. The voice is always marked, and stays a draft until you keep it.', '」。角色一定會被標示出來，在你留下之前都只是草稿。')}
          </p>
          {top ? (
            <>
              {/* the three that fit the card best: each card outlined in blue (Nicole 2026-12-09) */}
              <p className="tm3-profile-group">{t("Suggested for this card", "適合這張卡的人")}</p>
              <span className="tm3-profile-row">{top.map((p) => tile(p, true))}</span>
              <p className="tm3-profile-group">{t("More voices", "其他角色")}</p>
              <span className="tm3-profile-row">{pickerOrder(top).slice(3).map((p) => tile(p))}</span>
            </>
          ) : (
            <p className="tm-tip tm3-ranking">{t("Finding the voices that fit this card…", "正在找適合這張卡的角色…")}</p>
          )}
        </div>
      </div>
    )
  if (comment.step === 'persona')
    return (
      <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label={t("Invite a side comment", "想聽誰的看法")}>
        <p className="tm3-sidehead">
          <b>{t("Invite a side comment", "想聽誰的看法")}</b>
          {close}
        </p>
        <p className="tm-tip">{t("A second voice on your map. It is always marked, and stays a draft until you keep it.", "地圖上另一個人的看法。它一定會標示清楚，在你留下之前都只是草稿。")}</p>
        <span className="tm3-personas">
          {OLD.map((p) => (
            <button key={p} className="tm3-persona" onClick={() => set({ step: 'pick', persona: p })}>
              <b>{personaName(p)}</b>
              <span>{blurbOf(p)}</span>
            </button>
          ))}
          <button className="tm3-persona is-own" onClick={() => set({ step: 'custom', persona: 'custom', custom: comment.custom ?? (s.demo ? DEMO_CUSTOM : lastVoice()) ?? { name: '', about: '' } })}>
            <b>{t("Your own voice", "你自己的角色")}</b>
            <span>{t("Someone you know, a character, anyone. You describe them.", "認識的人、某個角色，誰都可以，由你來描述。")}</span>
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
      <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label={t("Describe your own voice", "描述你自己的角色")}>
        <p className="tm3-sidehead">
          <b>{t("Your own voice", "你自己的角色")}</b>
          {close}
        </p>
        <p className="tm-tip">{t("Who would you like to hear from? It still comments kindly, and never gives orders.", "想聽聽誰的看法？它仍會溫和地留言，絕不下指令。")}</p>
        <label className="tm3-field">
          <span className="tm-tip">{t("Name", "名字")}</span>
          <input value={c.name} maxLength={MAX_NAME} placeholder={t("e.g. My grandma", "例如：我奶奶")} autoFocus onChange={(e) => edit('name', e.target.value)} onKeyDown={(e) => enterKey(e) && go()} />
        </label>
        <label className="tm3-field">
          <span className="tm-tip">{t("What they are like (optional)", "這個人是什麼樣子（選填）")}</span>
          <textarea rows={2} value={c.about} maxLength={MAX_ABOUT} placeholder={t("e.g. Raised five kids, has seen worse, says it straight but kindly", "例如：養大五個孩子，看過更糟的事，說話直接但溫柔")} onChange={(e) => edit('about', e.target.value)} />
        </label>
        <span className="tm-actions">
          <button className="solid" disabled={!ok} onClick={go}>
            {t("Continue", "繼續")}
          </button>
          <button className="tm-quiet" onClick={() => set({ step: 'persona', custom: c })}>
            {t("Back", "返回")}
          </button>
        </span>
      </div>
    )
  }
  if (!comment.persona)
    return (
      <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label={t("Side comment: pick a card", "聽聽看法：選一張卡")}>
        <p className="tm3-sidehead">
          <b>{t("Side comment", "聽聽看法")}</b>
          {close}
        </p>
        <p className="tm-how">{t("Tap one card on the map.", "點選地圖上的一張卡。")}</p>
        <span className="tm3-slots">
          <span className={`tm3-slot${comment.on ? ' full' : ''}`}>
            <span className="tm-tip">{t("The card", "這張卡")}</span>
            <span className="tm3-slottext">{text(comment.on) ?? '—'}</span>
          </span>
        </span>
        <span className="tm-actions">
          {comment.on && (
            <button className="solid" onClick={() => set({ step: 'persona', on: comment.on })}>
              {t("Choose a voice", "選擇角色")}
            </button>
          )}
          <button className="tm-quiet" onClick={() => set(null)}>
            {t("Cancel", "取消")}
          </button>
        </span>
      </div>
    )
  const name = personaName(comment.persona!, comment.custom)
  return (
    <div className="tm-ask docked tm3-sidepanel" style={at} role="dialog" aria-label={t(`Side comment from ${name}`, `${name}的留言`)}>
      <p className="tm3-sidehead">
        <b>{sideLabel(comment.persona!, comment.custom)}</b>
        {close}
      </p>
      <p className="tm-how">{t("Tap one card on the map.", "點選地圖上的一張卡。")}</p>
      <span className="tm3-slots">
        <span className={`tm3-slot${comment.on ? ' full' : ''}`}>
          <span className="tm-tip">{t("The card", "這張卡")}</span>
          <span className="tm3-slottext">{text(comment.on) ?? '—'}</span>
        </span>
      </span>
      {comment.step === 'error' && <p className="tm-tip">{t("Couldn’t comment right now.", "現在沒辦法留言。")}</p>}
      <span className="tm-actions">
        {comment.on && (
          <button className="solid" disabled={comment.step === 'thinking'} onClick={() => run()}>
            {comment.step === 'thinking' ? t("Thinking…", "思考中…") : comment.step === 'error' ? t("Try again", "再試一次") : t("Comment", "留言")}
          </button>
        )}
        <button className="tm-quiet" disabled={busy} onClick={() => set(LOOK === 'v3' ? { step: 'persona', on: comment.on } : comment.persona === 'custom' ? { step: 'custom', persona: 'custom', custom: comment.custom } : { step: 'persona', custom: comment.custom })}>
          {t("Back", "返回")}
        </button>
      </span>
    </div>
  )
}

// the guided walk's question box: one stage at a time (see walk.ts for the order)
type Walking = { step: number; pick?: 'DE' | 'NEXT'; added?: boolean; via?: string; plan: Plan; st: ReturnType<typeof stages> }
function WalkStep({ s, walk, at, hint, viaAfter, takeVia, moreHelp, takeGuess, addNew, beside, setBeside, addSide, confirm, confirmOther, fixCard, dropClose, breakAt, invite, leave, finish }: { s: State; walk: Walking; at: React.CSSProperties; hint: Hint; viaAfter?: string; takeVia: () => void; moreHelp: () => void; takeGuess: () => void; addNew: (text: string) => void; beside: { id: string; side: 'l' | 'r' } | null; setBeside: (b: { id: string; side: 'l' | 'r' } | null) => void; addSide: (id: string, side: 'l' | 'r', text: string) => void; confirm: (edge?: string) => void; confirmOther: () => void; fixCard: (id: string, text: string, edge?: string) => void; dropClose: () => void; breakAt: (edge: string, pick: 'DE' | 'NEXT') => void; invite: () => void; leave: () => void; finish: () => void }) {
  const { step, plan, st } = walk
  const card = (id?: string) => s.cards.find((c) => c.id === id)
  const back = card(s.edges.find((e) => e.id === plan.close)?.to)
  const end = (text: string) => (
    <>
      <p>{text}</p>
      <span className="tm-actions">
        <button className="solid" onClick={finish}>
          {t("See the summary", "看總結")}
        </button>
        <button onClick={invite}>{t("Hear other views", "聽聽其他看法")}</button>
        <button onClick={leave}>{t("Keep looking", "繼續看")}</button>
      </span>
    </>
  )
  // no break chosen: point to the ways out they found in the chat (now on the map); with no step yet, the summary first asks for one
  const ways = s.cards.filter((c) => (c.kind === 'DE' || c.kind === 'NEXT') && !c.side)
  const wayOut = (text: string) =>
    `${text} ${ways.some((c) => c.kind === 'DE') ? t('The other way you found in the chat is on the map too.', '你在對話中找到的另一種看法也在地圖上了。') : ''}${ways.some((c) => c.kind === 'NEXT') ? t(' So is your small step.', '你的一小步也是。') : t(' Before the summary: one small thing you could do.', '看總結之前：一件你可以做的小事。')}`.replace(/\s+/g, ' ').trim()
  const [fix, setFix] = useState(false)
  const [fresh, setFresh] = useState(false) // writing "somewhere new"
  let body: React.ReactNode
  if (step < plan.path.length && beside) {
    const c = card(beside.id)!
    const pre = s.demo ? demoSide(c.text, s.cards) : ''
    const save = (t: string) => t.trim() && addSide(beside.id, beside.side, t.trim())
    body = (
      <>
        <p>{t("What else was there, beside this? Put it in your own words.", "在這旁邊，還有什麼？用你自己的話寫下來。")}</p>
        <textarea autoFocus defaultValue={pre} rows={2} id="tm-side" onKeyDown={(e) => enterKey(e) && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-side') as HTMLTextAreaElement).value)}>
            {t("Add it", "加上去")}
          </button>
          <button className="tm-quiet" onClick={() => setBeside(null)}>
            {t("Back", "返回")}
          </button>
        </span>
      </>
    )
  } else if (step < plan.path.length && fix) {
    const c = card(plan.path[step])!
    const save = (t: string) => t.trim() && fixCard(c.id, t.trim(), plan.links[step] || undefined)
    body = (
      <>
        <p>{t("How would you put it, in your own words?", "用你自己的話，你會怎麼說？")}</p>
        <textarea autoFocus defaultValue={c.text} rows={2} id="tm-fix" onKeyDown={(e) => enterKey(e) && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-fix') as HTMLTextAreaElement).value)}>
            {t("That’s it", "確定")}
          </button>
          <button className="tm-quiet" onClick={() => setFix(false)}>
            {t("Back", "返回")}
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
            {t("That’s it", "對，沒錯")}
          </button>
          <button onClick={() => setFix(true)}>{t("Not quite", "不太對")}</button>
        </span>
      </>
    )
  else if (!plan.close) body = end(wayOut(t('That’s the map of tonight, in your own words.', '這就是今晚的地圖，全是你自己的話。')))
  else if (step === st.close && fresh) {
    const save = (t: string) => t.trim() && addNew(t.trim())
    body = (
      <>
        <p>{t("Where does it take you? Put it in your own words.", "它把你帶到哪裡？用你自己的話寫下來。")}</p>
        <textarea autoFocus defaultValue={s.demo && !s.cards.some((c) => norm(c.text) === norm(DEMO_NEW.text)) ? DEMO_NEW.text : ''} rows={2} id="tm-new" onKeyDown={(e) => enterKey(e) && (e.preventDefault(), save(e.currentTarget.value))} />
        <span className="tm-actions">
          <button className="solid" onClick={() => save((document.getElementById('tm-new') as HTMLTextAreaElement).value)}>
            {t("Add it", "加上去")}
          </button>
          <button className="tm-quiet" onClick={() => setFresh(false)}>
            {t("Back", "返回")}
          </button>
        </span>
      </>
    )
  } else if (step === st.close && hint < 2)
    body = (
      <>
        <p>{askWhere(card(walk.via ?? s.edges.find((e) => e.id === plan.close)?.from)!)}</p>
        <p className="tm-how">{t("Tap one of the two glowing cards, or any other card.", "點一張發光的卡，其他卡也可以。")}</p>
        <span className="tm-actions">
          {!walk.added && !walk.via && (
            <button className="tm-quiet" onClick={() => setFresh(true)}>
              {t("Somewhere new", "其他地方")}
            </button>
          )}
          <button className="tm-quiet" onClick={moreHelp}>
            {t("I’m not sure", "我不確定")}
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
            {t("Yes", "好")}
          </button>
          <button onClick={dropClose}>{t("Not quite", "不太對")}</button>
        </span>
      </>
    )
  else if (step === st.pick)
    body = (
      <>
        <p>{sayCircle(back!)}</p>
        <p>{t("If you were to break this circle in one place, where would you start?", "如果要從一個地方打破這個循環，你會想從哪裡開始？")}</p>
        <span className="tm-actions tm-options">
          {plan.options.map((o) => (
            <button key={o.edge + o.kind} onClick={() => breakAt(o.edge, o.kind)}>
              {o.label}
            </button>
          ))}
          <button className="tm-quiet" onClick={() => confirm()}>
            {t("I’m not sure yet", "我還不確定")}
          </button>
        </span>
      </>
    )
  else {
    const other = otherKind(walk.pick)
    const more = other && s.cards.find((c) => c.kind === other)
    const said = walk.pick === 'DE' ? t('Here’s the other way you found yourself. The circle is still there, but this line is broken.', '這是你自己找到的另一種看法。循環還在，但這條線斷開了。') : t('Here’s the small step you came up with. The circle is still there, but this line is broken.', '這是你自己想出來的一小步。循環還在，但這條線斷開了。')
    if (!walk.pick) body = end(wayOut(t('That’s okay. Seeing the circle is already a step.', '沒關係。看見這個循環，本身就是一步。')))
    else if (step === st.placed && more)
      body = (
        <>
          <p>{said}</p>
          <span className="tm-actions">
            <button className="solid" onClick={() => confirm()}>
              {t("Continue", "繼續")}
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
              {t("That’s it", "好，放上去")}
            </button>
            <button onClick={() => confirm()}>{t("Not now", "先不要")}</button>
          </span>
        </>
      )
    else body = end(step >= st.done ? t('That’s the whole map: what happened, what you told yourself, how it felt, where the circle breaks, and what you’ll do.', '這就是完整的地圖：發生了什麼、你對自己說了什麼、感受如何、循環在哪裡斷開，以及你接下來要做什麼。') : said)
  }
  return (
    <div className="tm-ask docked" style={at} role="dialog" aria-label={t("Building the map together", "一起建構地圖")}>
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
        <input id="tm-nameit-word" value={v} maxLength={30} placeholder={t("my own word", "我自己的詞")} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => enterKey(e) && addOwn()} />
        <button onClick={addOwn} disabled={!v.trim()}>
          {t("Add", "新增")}
        </button>
      </span>
      <button className="solid" disabled={!sel.length} onClick={() => save(sel)}>
        {t("Save", "儲存")}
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
        <span>{t("One thing that doesn’t quite fit:", "有一件對不上的事：")}</span>
        <input id="tm-guide-fit" ref={first} autoFocus value={fit} onChange={(e) => setFit(e.target.value)} />
      </label>
      <label className="tm-field">
        <span>{t("Another way to see it:", "另一種看法：")}</span>
        <input id="tm-guide-other" value={other} onChange={(e) => setOther(e.target.value)} />
      </label>
      <span className="tm-actions">
        <button className="solid" disabled={!fit.trim() && !other.trim()} onClick={() => add(fit, other)}>
          {t("Add", "新增")}
        </button>
        <button onClick={cancel}>{t("Not now", "先不要")}</button>
      </span>
    </div>
  )
}

// a pasted key, without what tends to come with it (Hua 2026-12-11: she pasted the quotes too and it would not save):
// a NAME= or name: in front, quotes or brackets around it, spaces
const cleanKey = (v: string) => v.trim().replace(/^[\w\s-]*[:=]\s*/, '').replace(/^[\s"'`“”‘’「」『』()（）[\]{}<>]+|[\s"'`“”‘’「」『』()（）[\]{}<>,;，；]+$/g, '')

// The person's own Anthropic key: kept in this browser only, sent only to Anthropic.
function KeyPanel({ close }: { close: () => void }) {
  const [v, setV] = useState('')
  const [has, setHas] = useState(Boolean(getKey()))
  const [srv, setSrv] = useState(false)
  useEffect(() => void hasServer().then(setSrv), [])
  return (
    <>
      <div className="tm-dim" onClick={close} />
      <div className="tm-keypanel" role="dialog" aria-label={t("Your Anthropic API key", "你的 Anthropic API 金鑰")}>
        <span className="tm-tag">{t("AI key", "AI 金鑰")}</span>
        <p>{has ? t('Your key is saved in this browser.', '你的金鑰已存在這個瀏覽器。') : srv ? t('No key of your own: the AI runs on this computer’s server.', '沒有你自己的金鑰：AI 透過這台電腦的伺服器執行。') : t('No key yet. The AI needs your own Anthropic API key.', '還沒有金鑰。AI 需要你自己的 Anthropic API 金鑰。')}</p>
        <label className="tm-field">
          <span>{t("Anthropic API key", "Anthropic API 金鑰")}</span>
          <input id="tm-key" type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={v} onChange={(e) => setV(e.target.value)} />
        </label>
        <p className="tm-keyhint">{t("Paste only the key itself, starting with sk-ant-. No quotes or brackets around it, and nothing before it such as KEY= or a colon.", "只貼金鑰本身，從 sk-ant- 開頭。前後不需要引號或括號，前面也不要有 KEY= 或冒號。")}</p>
        <ul className="tm-keynotes">
          <li>{t("The key stays in this browser and is sent only to Anthropic. Your conversation goes straight from here to Anthropic too; this site has no server.", "金鑰只存在這個瀏覽器，只會傳給 Anthropic。你的對話也是直接從這裡傳給 Anthropic；這個網站沒有伺服器。")}</li>
          <li>{t("Use a key with a monthly spending limit. On a shared computer, press “Forget my key” when you are done.", "請使用設有每月消費上限的金鑰。在共用電腦上，用完請按「刪除我的金鑰」。")}</li>
          <li>{t("Get a key at console.anthropic.com → API keys.", "到 console.anthropic.com → API keys 取得金鑰。")}</li>
        </ul>
        <a className="tm-menulink" href={`${import.meta.env.BASE_URL}v3/report`} target="_blank" rel="noopener">
          {t("Open the AI report ↗", "開啟 AI 報告 ↗")} <small>{t("(for researchers: what the AI heard and why it asked, round by round)", "（給研究者：AI 每一輪聽到了什麼、為什麼這樣問）")}</small>
        </a>
        <span className="tm-actions">
          <button className="solid" disabled={!cleanKey(v).startsWith('sk-')} onClick={() => (setKey(cleanKey(v)), setHas(true), setV(''), close())}>
            {t("Save key", "儲存金鑰")}
          </button>
          {has && <button onClick={() => (setKey(''), setHas(false))}>{t("Forget my key", "刪除我的金鑰")}</button>}
          <button onClick={close}>{t("Close", "關閉")}</button>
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
          <span>{t("When", "什麼時候")}</span>
          <input id="tm-step-when" value={when} placeholder={whenHint} onChange={(e) => setWhen(e.target.value)} autoFocus />
        </label>
        <label className="tm-field">
          <span>{t("I will", "我會")}</span>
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
      (r) => on && setG(r ?? { question: t(`Between “${name(edge.from)}” and “${name(edge.to)}”, what is one small thing you could do once, soon?`, `在「${name(edge.from)}」和「${name(edge.to)}」之間，有什麼小事是你最近可以做一次的？`), when_example: '', will_example: '' }),
    )
    return () => void (on = false)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="tm-pop tm-break" role="dialog" aria-label={t("Write one thing you could do", "寫下一件你可以做的事")}>
      <span className="tm-tag">
        {name(edge.from)} → {name(edge.to)}
      </span>
      <p>{g ? g.question : '…'}</p>
      <WhenWill
        whenHint={g?.when_example || t('the moment it starts', '它開始的那一刻')}
        willHint={g?.will_example || t('one small thing', '一件小事')}
        go={(when, will) => done(edge, when, will, g ?? { question: '', when_example: '', will_example: '' })}
        label={t("Put it on the map", "放到地圖上")}
        no="Not now"
        cancel={cancel}
        extra={
          edge.by === 'ai' && (
            <>
              <button onClick={keep}>{t("Keep line", "留下這條線")}</button>
              <button onClick={drop}>{t("Remove line", "移除這條線")}</button>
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
      <div className="tm-pop tm-center" role="dialog" aria-label={t("One small thing", "一件小事")}>
        <p>{t("Before you go, is there one small thing you could do next?", "離開前，有沒有一件接下來可以做的小事？")}</p>
        <WhenWill whenHint={t("the moment it starts", "它開始的那一刻")} willHint={t("one small thing", "一件小事")} go={(w, i) => (risky(w, 'next step') || risky(i, 'next step') ? skip() : add(w, i))} label={t("Add it", "加上去")} no={t("Skip", "略過")} cancel={skip} />
      </div>
    </>
  )
}

// --- 4 · summary: the person's own cards, put together by the program (no AI sentence) ---------
// "Tonight's map": the circle told in their words, the other way they found, their step, and one question to take with them.
// What CBT is stays folded away: only for those who want to know.
const ROLE: Record<Kind, string> = { A: t('what happened', '發生了什麼'), B: t('what you told yourself', '你對自己說的話'), C: t('what you felt', '你的感受'), DE: t('another way', '另一種看法'), NEXT: t('next step', '下一步') }
function Summary({ s, close }: { s: State; close: () => void }) {
  const p = walkPlan(s.cards, s.edges)
  const card = (id?: string) => s.cards.find((c) => c.id === id)
  const say = (c: Card) => (c.kind === 'C' && c.names?.length ? c.names.join(t(' and ', '、')) : t(`“${c.text}”`, `「${c.text}」`))
  const path = p.circle.map((id) => card(id)!).filter(Boolean) // the circle as it is told: the way in, then round
  const back = card(s.edges.find((e) => e.id === p.close)?.to)
  const de = s.cards.filter((c) => c.kind === 'DE' && !c.side)
  const next = s.cards.filter((c) => c.kind === 'NEXT' && !c.side)
  const side = s.cards.filter((c) => c.side && !c.side.draft) // kept side comments: not the person's own words, so apart from theirs
  return (
    <>
      <div className="tm-dim" onClick={close} />
      <aside className="tm-summary" aria-label={t("Summary", "總結")}>
        <h2>{t("Tonight’s map", "今晚的地圖")}</h2>
        {s.risk ? (
          <p>{SAFE}</p>
        ) : path.length ? (
          <>
            <p className="tm-story">
              {path.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && ' → '}
                  {say(c)} <span className="tm-role">({i > p.ring && c.kind === 'A' ? t('what you did', '你做了什麼') : ROLE[c.kind ?? 'A']})</span>
                </span>
              ))}
              {back ? t(` → and back to “${back.text}”.`, ` → 又回到「${back.text}」。`) : t('.', '。')}
            </p>
            {de.length > 0 && (
              <section className="tm-sgroup k-DE">
                <span className="tm-kind">{t("The other way you found", "你找到的另一種看法")}</span>
                {de.map((c) => (
                  <p key={c.id}>{c.text}</p>
                ))}
              </section>
            )}
            {next.length > 0 && (
              <section className="tm-sgroup k-NEXT">
                <span className="tm-kind">{t("Your next step", "你的下一步")}</span>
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
                <span className="tm-kind">{t("Side comments", "大家的看法")}</span>
                {side.map((c) => c.side!.synth?.said ? (
                  // a talk with a voice: the person's own words are named as theirs, not under the voice's name
                  <div key={c.id} className="tm3-sumtalk">
                    {keptPoints(c.side!).map((p, i) => (
                      <p key={i}>
                        <b>{t(`${p.who}:`, `${p.who}：`)}</b> {p.text}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p key={c.id}>
                    <b>{personaName(c.side!.persona, c.side!.custom)}:</b> {c.text}
                  </p>
                ))}
              </section>
            )}
            <p className="tm-takeaway">
              {t('Often it isn’t what happened that keeps us stuck, but the sentence we tell ourselves in between. Next time it starts going round, try asking: ', '讓我們卡住的，常常不是發生的事，而是我們在中間對自己說的那句話。下次它又開始轉的時候，試著問：')}<b>{t("what did I just tell myself?", "我剛剛對自己說了什麼？")}</b>
            </p>
            <details className="tm-method">
              <summary>{t("What is this method?", "這是什麼方法？")}</summary>
              <p>{t("It follows the ABC model from cognitive behavioural therapy (CBT): A, what happened; B, what you told yourself about it; C, what you felt.", "它依循認知行為治療（CBT）的 ABC 模型：A，發生了什麼；B，你對自己說了什麼；C，你的感受。")}</p>
              <p>{t("Then D and E: questioning that thought, and finding a more accurate one in your own words. The next step at the end is our own addition.", "接著是 D 和 E：質疑那個念頭，用你自己的話找到一個更貼切的說法。最後的「下一步」是我們自己加的。")}</p>
            </details>
          </>
        ) : (
          <p className="tm-hint">{t("Nothing was put on the map tonight, and that’s okay.", "今晚地圖上沒有放任何東西，這也沒關係。")}</p>
        )}
        <button className="solid" onClick={close}>
          {t("That’s it", "完成")}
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
          {t("What happened?", "發生了什麼？")}
        </label>
        <textarea id="tm3-ci-note" autoFocus rows={3} value={note} placeholder={t("e.g. I asked him in the morning, and…", "例如：我早上問了他，然後…")} onChange={(e) => setNote(e.target.value)} />
        <span className="tm-actions">
          <button className="solid" onClick={() => answer(at.id, at.answer!, note)}>
            {t("Add to my map", "加到我的地圖")}
          </button>
          <button className="tm-quiet" onClick={() => set({ id: at.id, step: 'ask' })}>
            {t("Back", "返回")}
          </button>
        </span>
      </>
    )
  else if (at.step === 'notyet')
    body = (
      <>
        <p className="tm3-cibig">{t("That’s okay. Want me to ask again in three days?", "沒關係。要我三天後再問一次嗎？")}</p>
        <span className="tm-actions">
          <button className="solid" onClick={() => later(at.id, false)}>
            {t("Ask again in 3 days", "3 天後再問")}
          </button>
          <button onClick={() => later(at.id, true)}>{t("Let it go", "不用了")}</button>
        </span>
      </>
    )
  else
    body = (
      <>
        <h2 className="tm3-cibig">{t("Did it happen?", "做到了嗎？")}</h2>
        <span className="tm-actions">
          <button className="solid" onClick={() => set({ id: at.id, step: 'note', answer: 'yes' })}>
            {t("Yes", "好")}
          </button>
          <button onClick={() => set({ id: at.id, step: 'note', answer: 'partly' })}>{t("Partly", "做了一部分")}</button>
          <button onClick={() => set({ id: at.id, step: 'notyet' })}>{t("Not yet", "還沒")}</button>
        </span>
      </>
    )
  return (
    <>
      <div className="tm-dim tm3-cidim" />
      <div className="tm3-checkin" role="dialog" aria-label={t("Did it happen?", "做到了嗎？")}>
        <span className="tm-tag">{t("Three days ago you planned", "三天前你計畫")}</span>
        <p className="tm3-cistep">{step.text}</p>
        {body}
        <p className="tm3-cifoot">
          {t("Only on this browser — your map is saved here, not online.", "只存在這個瀏覽器：你的地圖存在這裡，不在網路上。")}
          <button className="tm-quiet" onClick={() => set(null)}>
            {t("Later", "晚點")}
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
        <b>{t("It sounds like things are really heavy right now.", "你現在一定很不好受。")}</b> {t("You don’t have to carry this alone. Please reach out to someone now:", "你不必一個人扛著。請現在就聯絡某個人：")}
      </p>
      <ul>
        <li>{t("Germany · TelefonSeelsorge: 0800 111 0 111 or 0800 111 0 222 (free, 24/7)", "德國 · TelefonSeelsorge：0800 111 0 111 或 0800 111 0 222（免費，24 小時）")}</li>
        <li>{t("Taiwan · 安心專線: 1925 (24/7)", "台灣 · 安心專線：1925（24 小時）")}</li>
        <li>{t("In immediate danger: 112 (EU emergency)", "有立即危險：112（歐盟緊急電話；在台灣請撥 110 或 119）")}</li>
      </ul>
      <button onClick={close}>{t("Close", "關閉")}</button>
    </div>
  )
}
