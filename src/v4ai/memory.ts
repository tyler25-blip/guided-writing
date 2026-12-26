// What the 整理 AI keeps (plans/2026-12-19-v4-brain.md, section 6): the user's record, the card drafts and the hint.
// The record lives in this browser only, apart from the map (KEY in App.tsx), so a map that is shared or uploaded never takes it along.
// /v4/ai?forget clears it; the screen where the user can read and delete it still has to be designed.
import type { Card, CardKind } from '../../sandbox/brain-v4.ts'
import { isCrisis } from '../triggers.ts'
import { norm, same } from './layout.ts'

export const NOTE_NAME = { purpose: '今天的目的', event: '發生的事', person: '人物和關係', thought: '關鍵念頭', feeling: '感受', new_view: '新的看法', next_step: '下一步', unclear: '還不清楚的地方' } as const
export type NoteKind = keyof typeof NOTE_NAME
// from: the notes it grew out of (a thought ← the event) · after: for an event, the event it happened after · visit: which map it was said on
export type Note = { id: string; kind: NoteKind; text: string; from: string[]; after: string; visit: string; at: string }
// The 整理 AI first lists the events as they happened, and every event then only says which number it is (when, 1 = first, 0 = not an event or
// not known). Who comes after whom is worked out here: asked to write that itself, the model kept following the order things were told in.
export type Moment = { what: string; card: string; note: string } // card / note: its id on the map and in the record, if it is there
// one change the 整理 AI asks for; said = the user's own words it rests on
export type NoteOp = { op: 'add' | 'change' | 'remove'; id: string; kind: NoteKind; text: string; said: string; from: string[]; when: number }
// links_to / earlier can name a card on the map (c1) or another draft (d1). earlier: for an event, the ones before it, nearest first (missing = not known)
export type Draft = { id: string; kind: CardKind; text: string; links_to: string[]; earlier?: string[] }
export type RawDraft = Omit<Draft, 'earlier'> & { when: number }
export type Organized = { timeline: Moment[]; notes: NoteOp[]; drafts: RawDraft[]; hint: string }
// the part of a chat message this file needs
type Said = { who: 'ai' | 'you'; text: string; card?: { kind: CardKind; text: string; links_to: string[]; draft?: string; state: string; placed?: string } }

// the demo keeps its own record and starts empty, so it never touches the user's
const DEMO = new URLSearchParams(globalThis.location?.search).has('demo') || /\/v4\/demo\/?$/.test(globalThis.location?.pathname ?? '')
const STUDY = /\/v4\/test\/?$/.test(globalThis.location?.pathname ?? '') // the user test keeps its own too
const KEY = DEMO ? 'thought-map-v4-demo-about-you' : STUDY ? 'thought-map-v4-test-about-you' : 'thought-map-v4-about-you'
export function loadNotes(): Note[] {
  const url = new URL(location.href)
  if (DEMO) localStorage.removeItem(KEY)
  if (url.searchParams.has('forget')) {
    localStorage.removeItem(KEY)
    url.searchParams.delete('forget')
    history.replaceState(null, '', url) // or every reload would clear it again
  }
  try {
    const n = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(n) ? n : []
  } catch {
    return []
  }
}
export function saveNotes(notes: Note[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(notes))
  } catch {
    /* private window: this visit only */
  }
}

const nextNo = (ids: string[]) => Math.max(0, ...ids.map((id) => Number(id.slice(1)) || 0)) + 1

/** Apply the changes. Kept out: anything about suicide or self-harm, and anything the user did not say or agree to. */
export function applyNotes(notes: Note[], { notes: ops, timeline }: Pick<Organized, 'notes' | 'timeline'>, talk: Said[], visit: string, at: string): Note[] {
  const said = norm(talk.flatMap((m) => (m.who === 'you' ? [m.text] : m.card?.state === 'yes' ? [m.card.text] : [])).join('\n'))
  const real = (o: NoteOp) => (o.kind === 'unclear' && o.op !== 'remove') || (!!norm(o.said) && said.includes(norm(o.said)))
  const ok = ops.filter((o) => real(o) && (o.op === 'remove' || (!!o.text.trim() && !isCrisis(o.text))))
  // new notes can point at each other by the working name the AI gave them
  let n = nextNo(notes.map((x) => x.id))
  const id = new Map(ok.filter((o) => o.op === 'add').map((o) => [o.id, `n${n++}`]))
  const gone = new Set(ok.filter((o) => o.op === 'remove').map((o) => o.id))
  let out = notes.filter((x) => !gone.has(x.id))
  for (const o of ok) {
    const from = o.from.map((f) => id.get(f) ?? f)
    if (o.op === 'change') out = out.map((x) => (x.id === o.id ? { ...x, text: o.text, from } : x))
    if (o.op === 'add' && !out.some((x) => x.visit === visit && x.kind === o.kind && norm(x.text) === norm(o.text))) out.push({ id: id.get(o.id)!, kind: o.kind, text: o.text, from, after: '', visit, at })
  }
  // the events of this visit, in the order of the timeline
  const isEvent = new Set(out.filter((x) => x.kind === 'event' && x.visit === visit).map((x) => x.id))
  const order = [...new Set(timeline.flatMap((t, i) => [t.note, id.get(t.note), id.get(ok.find((o) => o.kind === 'event' && o.when === i + 1)?.id ?? '')].find((x) => x && isEvent.has(x)) ?? []))]
  out = out.map((x) => (order.includes(x.id) ? { ...x, after: order[order.indexOf(x.id) - 1] ?? 'start' } : x))
  const has = new Set(out.map((x) => x.id))
  return out.map((x) => ({ ...x, from: x.from.filter((f) => has.has(f) && f !== x.id), after: x.after === 'start' || has.has(x.after) ? x.after : '' }))
}

/** The new list of drafts: a draft keeps its id from run to run, and no id is ever used twice on one map. */
export function keepDrafts(old: Draft[], { drafts: raw, timeline }: Pick<Organized, 'drafts' | 'timeline'>, talk: Said[]): Draft[] {
  let n = nextNo([...old.map((d) => d.id), ...talk.flatMap((m) => m.card?.draft ?? [])])
  const known = new Set(old.map((d) => d.id))
  const id = new Map(raw.map((d) => [d.id, known.has(d.id) ? d.id : `d${n++}`]))
  const at = timeline.map((t, i) => (/^c\d+$/.test(t.card) ? t.card : (id.get(raw.find((d) => d.kind === 'event' && d.when === i + 1)?.id ?? '') ?? id.get(t.card) ?? '')))
  return raw
    .filter((d) => d.text.trim() && !isCrisis(d.text))
    .map(({ when, ...d }) => ({ ...d, id: id.get(d.id)!, links_to: d.links_to.map((l) => id.get(l) ?? l), ...(d.kind === 'event' && when > 0 && { earlier: at.slice(0, when - 1).filter(Boolean).reverse() }) }))
}

/** A draft that became a card is known by the card's id from then on. */
const cardOf = (talk: Said[]) => new Map(talk.flatMap((m) => (m.card?.draft && m.card.placed ? [[m.card.draft, m.card.placed] as const] : [])))

/** The drafts the main AI can still propose: not on the map yet, and not turned down with 不太對. */
// a card can go up before the 整理 AI links its draft to the next one (the boss message, then a turn later "it links to the thought").
// keep what the new drafts say about cards already proposed or up, so the next card still finds them after their draft leaves the list
export function learnLinks<T extends Said>(talk: T[], drafts: Draft[]): T[] {
  let changed = false
  const out = talk.map((m) => {
    const c = m.card
    const x = c?.draft && c.state !== 'no' ? drafts.find((d) => d.id === c.draft && norm(d.text) === norm(c.text)) : undefined
    const add = x?.links_to.filter((l) => !c!.links_to.includes(l)) ?? []
    if (!add.length) return m
    changed = true
    return { ...m, card: { ...c!, links_to: [...c!.links_to, ...add] } }
  })
  return changed ? out : talk
}
export function openDrafts(drafts: Draft[], talk: Said[], cards: Card[]): Draft[] {
  const card = cardOf(talk)
  const no = talk.flatMap((m) => (m.card?.state === 'no' ? [m.card] : []))
  return drafts
    .filter((d) => !card.has(d.id) && !same(cards, d.kind, d.text) && !no.some((c) => c.kind === d.kind && norm(c.text) === norm(d.text)))
    .map((d) => ({ ...d, links_to: d.links_to.map((l) => card.get(l) ?? l), earlier: d.earlier?.map((e) => card.get(e) ?? e) }))
}

/** Where a draft hangs on the map at the moment the user says 好: only cards that are really there. */
export function anchor(d: { draft?: string; text?: string; links_to: string[]; earlier?: string[] }, talk: Said[], cards: Card[], drafts: Draft[] = []) {
  const card = cardOf(talk)
  const here = (id: string) => cards.some((c) => c.id === id)
  // the 整理 AI's latest drafts may know links the proposal was made without (it often links an event to its thought a turn later);
  // only trust a draft whose text still matches, since the AI sometimes gives an id to something else
  const fresh = (id: string, text?: string) => drafts.find((x) => x.id === id && (text === undefined || norm(x.text) === norm(text)))
  const mine = d.draft ? fresh(d.draft, d.text) : undefined
  const placedText = (id: string) => cards.find((c) => c.id === id)?.text
  // cards that wanted to hang on this draft but went up before it
  const waiting = d.draft
    ? [
        ...talk.flatMap((m) => (m.card?.placed && m.card.links_to.includes(d.draft!) ? [m.card.placed] : [])),
        ...drafts.flatMap((x) => {
          const c = card.get(x.id)
          return c && x.links_to.includes(d.draft!) && fresh(x.id, placedText(c)) ? [c] : []
        }),
      ]
    : []
  d = { ...d, links_to: [...d.links_to, ...(mine?.links_to ?? [])] }
  // right after the nearest earlier event that is up; none of them is = it goes first
  const after = d.earlier ? (d.earlier.map((e) => card.get(e) ?? e).find(here) ?? 'start') : ''
  return { links_to: [...new Set([...d.links_to.map((l) => card.get(l) ?? l), ...waiting])].filter(here), after }
}

/** The user asks for a card in so many words (「把這個做成卡片」), so the drafts have to be ready before the main AI answers. */
export const wantsCard = (text: string) => /(做|寫|存|記|變|改|弄|加|放|貼|新增).{0,8}(卡片|卡上|張卡|地圖)|(卡片|張卡).{0,12}(改|換成|刪|加|寫|做)|(make|add|turn|put|change).{0,30}(card|map)/i.test(text)
