// /v4/ai — sandbox: Nicole's v4 interface (src/v4/App.tsx, unchanged) with the real main AI behind it.
// The AI proposes cards (好 / 不太對), they grow into a cause chain on the map, and it can suggest one of the six characters.
// Behind it, the 整理 AI drafts those cards and keeps the user's record (memory.ts) after every reply.
// Needs the sandbox server: `npm run dev:v4ai` (Vite + sandbox/server.ts on :8790, key in .env).
//   /v4/ai?demo=record plays a user from the opening to a card made with a character on the real AI, and saves every answer
//   /v4/ai?demo plays that saved run back, the same every time, with no server or key (its own map and record, started fresh)
//     it puts each line in the input box, then waits for the user to press 送出 (or 好, 認識…, marked in blue) before going on
//   /v4/demo is the same playback at its own address, apart from the page people use, always in English (the one to open once it is online)
//   /v4/ai?reset starts over · ?forget clears what the 整理 AI keeps about the user · ?model=sonnet uses Sonnet 5.5 · ?effort=low|medium|high
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { View as MapView } from '../v3/place.ts'
import { fitView } from '../v3/place.ts'
import { isCrisis } from '../triggers.ts'
import { bend } from '../v4/bend.ts'
import { add, isFull, swap } from '../v4/friends.ts'
import { Invite } from '../v4/Invite.tsx'
import { Face, Icon, Name } from '../v4/parts.tsx'
import { person, V4, type Person } from '../v4/people.ts'
import { CRISIS_REPLY } from '../v4/script.ts'
import { LANG, setLang, t, ZH } from '../v3/lang.ts'
import { friendIntro, KIND_NAME, OPENING, OPENING_BACK, OPENING_BACK_EN, OPENING_EN, type Card, type CardKind, type Loop } from '../../sandbox/brain-v4.ts'
import { AiMap } from './AiMap.tsx'
import { KIND } from './kinds.ts'
import { DEMO_MODE, DONE, STOPPED, playCalls, recordCalls, runDemo, type Run } from './demo.ts'
import { act, onAct, type Act } from '../v3/acts.ts'
import type { Consent } from '../v3/cloud.ts'
import { Tour } from '../v3/Tour.tsx'
import { getKey, post, STUDY, trouble } from './link.ts'
import { pack } from './saved.ts'
import { getConsent, markSeen, newSid, saveConsent, seenTours, send, tourSteps, type StudyTour } from './study.ts'
import { ConsentWindow, KeyWindow, ShareWindow } from './Study.tsx'
import { boxes, same } from './layout.ts'
import { anchor, applyNotes, keepDrafts, loadNotes, openDrafts, saveNotes, wantsCard, type Draft as CardDraft, type Note, type Organized, learnLinks } from './memory.ts'
import '../v4/app.css'
import './ai.css'

// draft: the 整理 AI's draft it came from (links_to and earlier can still name other drafts; anchor() settles that at 好)
type Proposal = { kind: CardKind; text: string; links_to: string[]; focus: boolean; earlier?: string[]; draft?: string }
type Msg = {
  id: string
  at?: number // when it was said (the report shows it)
  who: 'ai' | 'you'
  text: string
  card?: Proposal & { state: 'open' | 'yes' | 'no' | 'skip'; placed?: string } // a card the AI proposed, and what the user did with it (skip = wrote on without pressing)
  loop?: Omit<Loop, 'id'> & { state: 'open' | 'yes' | 'no' } // a loop the AI proposed
  suggest?: string
  note?: string // for the API only: what the user's button did
  about?: { kind: CardKind; text: string } // the card a message to a character is about
  dbg?: { model?: string; ms?: number; cost?: number; thinking?: string; aside?: string; refusal?: string | null; error?: string }
}
type View = { at: 'main' } | { at: 'friend'; id: string } | { at: 'invite' } | { at: 'person'; id: string }
type State = { friends: string[]; main: Msg[]; cards: Card[]; loops: Loop[]; crisis: boolean; chats: Record<string, Msg[]>; drafts: Record<string, string>; cost: number; visit: string; back: boolean; tidy: Tidy; sid: string; began: number; acts: Act[]; forgot?: string }
// sid: this map's id in the study's backend · began: when it was opened · acts: what they pressed, and when · forgot: the last message when they cleared what the AI remembers
// what the 整理 AI left for the next turn; upto = the last message it has read
type Tidy = { cards: CardDraft[]; hint: string; upto: string }

const q = new URLSearchParams(location.search)
// ?lang=en|zh: the screen and all the AIs in that language (stored, so the page reloads once when it changes)
const WANT = q.get('lang')
if ((WANT === 'en' || WANT === 'zh') && WANT !== LANG) setLang(WANT)
const DEMO = !!DEMO_MODE
const KEY = DEMO ? 'thought-map-v4-ai-demo' : STUDY ? 'thought-map-v4-test' : 'thought-map-v4-ai'
const HOME: MapView = { x: 0, y: 0, z: 1 }
const uid = () => crypto.randomUUID()
const MODEL = q.get('model') === 'sonnet' ? 'claude-sonnet-5-5' : 'claude-opus-5-5'
const EFFORT = (['low', 'medium', 'high'] as const).find((e) => e === q.get('effort')) ?? 'medium'
const hello = (back: boolean): Msg => ({ id: 'hello', who: 'ai', text: LANG === 'en' ? (back ? OPENING_BACK_EN : OPENING_EN) : back ? OPENING_BACK : OPENING })
const NO_TIDY: Tidy = { cards: [], hint: '', upto: 'hello' }
// put a card on the map; if the same card is there already, link that one instead of adding it twice
function place(cards: Card[], c: Omit<Card, 'id'>) {
  const old = same(cards, c.kind, c.text)
  const unfocus = (k: Card) => (c.focus ? { ...k, focus: false } : k)
  if (old) {
    const links_to = [...new Set([...old.links_to, ...c.links_to])].filter((id) => id !== old.id)
    return { cards: cards.map((k) => (k.id === old.id ? { ...k, links_to, focus: c.focus || k.focus } : unfocus(k))), id: old.id, dup: true }
  }
  const id = `c${Math.max(0, ...cards.map((k) => Number(k.id.slice(1)) || 0)) + 1}`
  return { cards: [...cards.map(unfocus), { ...c, id }], id, dup: false }
}
// what the user sees; KIND_NAME stays Chinese for the prompts
const YES = t('Yes', '好')
const NOT_REALLY = t('Not really', '不太對')
const NOT_PLACED = '（我按了「不太對」，卡片沒有放上地圖）'
const placedNote = (id: string, dup: boolean) => (dup ? `（我按了「好」，這張卡片地圖上已經有了（${id}），沒有重複放，新的線接到 ${id}）` : `（我按了「好」，卡片 ${id} 已放上地圖）`)
// back: the 整理 AI already knows this person from an earlier map, so the opening asks whether to go on from there
const fresh = (back: boolean): State => ({ friends: [], main: [hello(back)], cards: [], loops: [], crisis: false, chats: {}, drafts: {}, cost: 0, visit: uid(), back, tidy: NO_TIDY, sid: newSid(), began: Date.now(), acts: [] })

function load(back: boolean): State {
  if (DEMO) localStorage.removeItem(KEY)
  if (q.has('reset')) {
    localStorage.removeItem(KEY)
    const url = new URL(location.href)
    url.searchParams.delete('reset')
    history.replaceState(null, '', url)
  }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null
    // nothing said yet: the opening follows the language chosen since
    if (s && Array.isArray(s.main) && Array.isArray(s.cards)) return { ...fresh(false), ...s, main: s.main.length > 1 ? s.main : [hello(!!s.back)], friends: s.friends.filter((id) => person(id)) }
  } catch {
    /* unreadable: start over */
  }
  return fresh(back)
}

// what the API sees: the talk without the opening (the system prompt has it), each turn with what happened to its card
function toApi(main: Msg[]) {
  const out: { role: 'user' | 'assistant'; content: string }[] = []
  const push = (role: 'user' | 'assistant', content: string) => {
    const last = out.at(-1)
    if (last && last.role === role) last.content += '\n' + content
    else out.push({ role, content })
  }
  for (const m of main) {
    if (m.id === 'hello' || m.dbg?.refusal || m.dbg?.error) continue
    if (m.who === 'you') push('user', m.note ? `${m.text}\n${m.note}` : m.text)
    else {
      const extra = [m.card && `[我提出的卡片：${KIND_NAME[m.card.kind]}「${m.card.text}」${m.card.focus ? '，請他確認這是最困擾他的念頭' : ''}]`, m.loop && `[我提出的循環：${m.loop.from} → ${m.loop.to}「${m.loop.text}」]`, m.suggest && `[我推薦了 ${person(m.suggest)?.name}]`].filter(Boolean)
      push('assistant', [m.text, ...extra].join('\n'))
    }
  }
  if (out[0]?.role === 'assistant') out.unshift({ role: 'user', content: '（使用者打開聊天室）' })
  return out
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>(loadNotes)
  const [s, setS] = useState<State>(() => load(notes.length > 0))
  useEffect(() => saveNotes(notes), [notes])
  const [view, setView] = useState<View>({ at: 'main' })
  const [open, setOpen] = useState(true)
  const [map, setMap] = useState<MapView>(HOME)
  const [keyOk, setKeyOk] = useState<boolean | null>(null)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      /* private window: this visit only */
    }
  }, [s])
  useEffect(() => {
    if (DEMO_MODE === 'play') return // the saved run answers instead of the server
    if (STUDY && getKey()) return setKeyOk(true)
    fetch('/api/v4/health').then((r) => r.json()).then((h) => setKeyOk(!!h.key)).catch(() => setKeyOk(false))
  }, [])
  const go = (v: View) => {
    setView(v)
    setOpen(true)
    if (v.at !== 'main' || view.at !== 'main') act(`open-${v.at}`, 'id' in v ? v.id : undefined)
  }
  const draft = (chat: string) => ({ text: s.drafts[chat] ?? '', onText: (text: string) => setS((c) => ({ ...c, drafts: { ...c.drafts, [chat]: text } })) })

  // keep every card in view as the map grows (not when a card is only dragged)
  const shape = s.cards.map((c) => c.id + c.links_to.join()).join('|') + s.loops.length
  useEffect(() => {
    const el = document.querySelector('.v4-map')
    if (el && s.cards.length) setMap(fitView(boxes(s.cards), el.clientWidth, el.clientHeight, 80, 1))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, open])

  const [typing, setTyping] = useState<string | null>(null)
  // the card picked in a character's chat: it waits in the input box until the user writes their question
  const [attached, setAttached] = useState<Record<string, Card | undefined>>({})
  const settle = (main: Msg[]) => main.map((m) => (m.card?.state === 'open' ? { ...m, card: { ...m.card, state: 'skip' as const } } : m))

  // the 整理 AI reads the talk so far and leaves drafts and a hint for the next turn; null = it did not work out, keep what we have
  const tidying = useRef<AbortController | null>(null)
  const [tidyBusy, setTidyBusy] = useState(false)
  const tidyUp = async (from: State): Promise<{ tidy: Tidy; notes: Note[] } | null> => {
    tidying.current?.abort()
    const stop = new AbortController()
    tidying.current = stop
    setTidyBusy(true)
    const upto = from.main.at(-1)!.id
    let got: { tidy: Tidy; notes: Note[] } | null = null
    let add = 0
    try {
      const res = await post('organize', { lang: LANG, messages: toApi(from.main), cards: from.cards, loops: from.loops, notes, drafts: openDrafts(from.tidy.cards, from.main, from.cards), visit: from.visit }, stop.signal)
      add = res.cost ?? 0
      const o = res.out as Organized | null
      if (o) got = { tidy: { cards: keepDrafts(from.tidy.cards, o, from.main), hint: o.hint, upto }, notes: applyNotes(notes, from.forgot ? { ...o, notes: o.notes.filter((x) => x.kind !== 'unclear') } : o, from.main.slice(from.main.findIndex((m) => m.id === from.forgot) + 1), from.visit, new Date().toISOString()) }
    } catch (e) {
      if (!stop.signal.aborted) console.warn('整理 AI:', e)
    }
    // a newer run, a new map or a crisis took over while this one was out
    if (stop.signal.aborted) return null
    tidying.current = null
    setTidyBusy(false)
    if (got) setNotes(got.notes)
    setS((c) => ({ ...c, cost: c.cost + add, main: got ? learnLinks(c.main, got.tidy.cards) : c.main, tidy: got?.tidy ?? { ...c.tidy, upto } }))
    return got
  }
  // a reply did not come: say why, and open the key window when the key is the problem
  const failed = (e: unknown) => {
    const x = trouble(e)
    if (x.key && STUDY) setPop('key')
    return x.text
  }
  // --- the user test (/v4/test) ---
  const [consent, setConsentState] = useState<Consent | null>(() => (STUDY ? getConsent() : null))
  const setConsent = (c: Consent) => (setConsentState(c), saveConsent(c))
  const [pop, setPop] = useState<'key' | 'share' | null>(null)
  // what they do goes into the map's own list; call act() after a setS that replaces the whole state
  onAct((a) => STUDY && setS((c) => ({ ...c, acts: [...c.acts, a] })))
  // with consent, this map goes to the study about 2 s after each change; its id is noted first, so stopping can always delete it
  useEffect(() => {
    if (!STUDY || !consent?.share || s.main.length < 2) return
    if (!consent.sids.includes(s.sid)) return setConsent({ ...consent, sids: [...consent.sids, s.sid] })
    const wait = setTimeout(() => send(s.sid, consent.name, pack(s)), 2000)
    return () => clearTimeout(wait)
  }, [s, consent])
  // no key and no server here: ask for the key once they have answered the consent window
  useEffect(() => {
    if (STUDY && consent && keyOk === false) setPop('key')
  }, [!consent, keyOk])
  // each part of the tour shows once, when what it explains is on the screen
  const [tour, setTour] = useState<StudyTour | null>(null)
  useEffect(() => {
    if (!STUDY || tour || pop || !consent || keyOk !== true || typing || s.crisis) return
    const seen = seenTours()
    const next = !seen.includes('start') && s.main.length === 1 && view.at === 'main' && open ? 'start' : !seen.includes('map') && s.cards.length ? 'map' : !seen.includes('friend') && view.at === 'friend' && s.cards.length ? 'friend' : null
    if (!next) return
    const wait = setTimeout(() => setTour(next), 500) // after the map has moved the new card into view
    return () => clearTimeout(wait)
  }, [tour, pop, consent, keyOk, typing, s.crisis, s.main.length, s.cards.length, view, open])
  const forget = () => {
    stopTidy()
    setNotes([])
    setS((c) => ({ ...c, forgot: c.main.at(-1)!.id, tidy: { ...c.tidy, hint: '' } }))
    act('forget')
  }
  const switchLang = () => {
    act('lang', ZH ? 'en' : 'zh')
    setTimeout(() => setLang(ZH ? 'en' : 'zh'), 60) // the page reloads; the action is saved first
  }

  const stopTidy = () => {
    tidying.current?.abort()
    tidying.current = null
    setTidyBusy(false)
  }
  // it runs behind the talk, after each reply of the main AI, so nobody waits for it
  useEffect(() => {
    const last = s.main.at(-1)
    if (!last || last.who !== 'ai' || last.id === s.tidy.upto || last.dbg?.error || last.dbg?.refusal || s.crisis || typing === 'main' || tidyBusy || keyOk !== true) return
    tidyUp(s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.main, s.tidy.upto, s.crisis, typing, tidyBusy, keyOk])

  // one turn of the main AI, on the state after the user's message. first = the user asked for a card, so the drafts come first.
  const ask = async (next: State, first = false) => {
    setTyping('main')
    let known = notes
    if (first) {
      const got = await tidyUp(next)
      if (got) {
        next = { ...next, tidy: got.tidy }
        known = got.notes
      }
    }
    const cardDrafts = openDrafts(next.tidy.cards, next.main, next.cards)
    const aside = { drafts: cardDrafts, hint: next.tidy.hint, notes: known, visit: next.visit, back: next.back }
    let msg: Msg
    let add = 0
    try {
      const res = await post('turn', { model: MODEL, effort: EFFORT, lang: LANG, messages: toApi(next.main), cards: next.cards, loops: next.loops, friends: next.friends, crisis: next.crisis, aside })
      add = res.cost ?? 0
      const dbg = {
        model: res.model,
        ms: res.ms,
        cost: res.cost,
        thinking: res.thinking,
        aside: [`提示：${aside.hint || '（沒有）'}`, `草稿：${cardDrafts.map((d) => `${KIND_NAME[d.kind]}「${d.text}」`).join('、') || '（沒有）'}`, `使用者的資料：${known.length} 條`].join('\n'),
      }
      if (res.refusal) msg = { id: uid(), at: Date.now(), who: 'ai', text: t("Sorry, I didn't catch that one well. Could you say it another way?", '抱歉，這一句我沒有接好。可以換個說法，再跟我說一次嗎？'), dbg: { ...dbg, refusal: res.refusal.category ?? 'null' } }
      else {
        const o = res.out
        const crisis = next.crisis || o.crisis
        // a draft, or a thought that is on the map already and becomes 現在在看的
        const draft = cardDrafts.find((d) => d.id === o.card?.use)
        const old = next.cards.find((c) => c.id === o.card?.use && o.card.focus)
        const card: Msg['card'] =
          crisis || !o.propose_card
            ? undefined
            : draft
              ? { draft: draft.id, kind: draft.kind, text: draft.text, links_to: draft.links_to, earlier: draft.earlier, focus: o.card.focus, state: 'open' }
              : old && { kind: old.kind, text: old.text, links_to: [], focus: true, state: 'open' }
        const has = (id: string) => next.cards.some((c) => c.id === id)
        const l = o.loop
        const loop =
          !crisis && !card && o.propose_loop && l?.text && has(l.from) && has(l.to) && l.from !== l.to && !next.loops.some((x) => x.from === l.from && x.to === l.to)
            ? { from: l.from, to: l.to, text: l.text, state: 'open' as const }
            : undefined
        const suggest = !crisis && o.recommend && !next.friends.includes(o.recommend) && person(o.recommend) ? o.recommend : undefined
        msg = { id: uid(), at: Date.now(), who: 'ai', text: o.reply, card, loop, suggest, dbg }
        if (o.crisis) {
          next = { ...next, crisis: true }
          stopTidy()
        }
      }
    } catch (e) {
      msg = { id: uid(), at: Date.now(), who: 'ai', text: failed(e), dbg: { error: String((e as Error).message ?? e) } }
    }
    setTyping(null)
    setS((c) => ({ ...c, crisis: c.crisis || next.crisis, cost: c.cost + add, main: [...c.main, msg] }))
  }

  const sayMain = (text: string) => {
    const main = [...settle(s.main), { id: uid(), at: Date.now(), who: 'you' as const, text }]
    if (isCrisis(text)) {
      stopTidy()
      setS({ ...s, crisis: true, tidy: NO_TIDY, main: [...main, { id: uid(), at: Date.now(), who: 'ai', text: CRISIS_REPLY }] })
      return
    }
    const next = { ...s, main }
    setS(next)
    // after 不太對 the next thing the user says is usually how the card should read
    ask(next, !s.crisis && (wantsCard(text) || s.main.findLast((m) => m.who === 'you')?.note === NOT_PLACED))
  }

  // 好 / 不太對 on a proposed card
  const pick = (msgId: string, yes: boolean) => {
    const m = s.main.find((x) => x.id === msgId)
    if (!m?.card) return
    let cards = s.cards
    let placed: string | undefined
    let dup = false
    if (yes) {
      const { kind, text, focus } = m.card
      const { links_to, after } = anchor(m.card, s.main, s.cards, s.tidy.cards)
      ;({ cards, id: placed, dup } = place(s.cards, { kind, text, links_to, focus, after: kind === 'event' ? after : undefined }))
    }
    const main = s.main.map((x) => (x.id === msgId ? { ...x, card: { ...m.card!, state: yes ? ('yes' as const) : ('no' as const), placed } } : x))
    const you: Msg = { id: uid(), at: Date.now(), who: 'you', text: yes ? YES : NOT_REALLY, note: yes ? placedNote(placed!, dup) : NOT_PLACED }
    const next = { ...s, cards, main: [...main, you] }
    setS(next)
    ask(next)
  }

  // 好 / 不太對 on a proposed loop
  const pickLoop = (msgId: string, yes: boolean) => {
    const m = s.main.find((x) => x.id === msgId)
    if (!m?.loop) return
    const { from, to, text } = m.loop
    const loops = yes ? [...s.loops, { id: uid(), from, to, text }] : s.loops
    const main = s.main.map((x) => (x.id === msgId ? { ...x, loop: { ...m.loop!, state: yes ? ('yes' as const) : ('no' as const) } } : x))
    const you: Msg = { id: uid(), at: Date.now(), who: 'you', text: yes ? YES : NOT_REALLY, note: yes ? '（我按了「好」，循環已畫上地圖）' : '（我按了「不太對」，循環沒有畫上地圖）' }
    const next = { ...s, loops, main: [...main, you] }
    setS(next)
    ask(next)
  }
  const moveCard = (id: string, pos: { x: number; y: number }) => {
    setS((c) => ({ ...c, cards: c.cards.map((k) => (k.id === id ? { ...k, pos } : k)) }))
    act('move')
  }
  // a reply that did not come: ask again with the same messages
  const retry = () => {
    if (s.main.at(-1)?.dbg?.error == null) return
    const next = { ...s, main: s.main.slice(0, -1) }
    setS(next)
    ask(next)
  }
  const retryFriend = (p: Person) => () => {
    const chat = (s.chats[p.id] ?? []).slice(0, -1)
    setS({ ...s, chats: { ...s.chats, [p.id]: chat } })
    askFriend(p, chat, s.cards)
  }

  // a character's chat: their own AI (sandbox voices), with the map as context. It can propose a card too.
  const askFriend = async (p: Person, chat: Msg[], cards: Card[]) => {
    const intro = friendIntro(p.id, p.name, cards.length > 0, LANG)
    const past = chat.filter((m) => !m.dbg?.error && !m.dbg?.refusal)
    const content = (m: Msg) => {
      if (m.who === 'ai') return m.card ? `${m.text}\n[我提出的卡片：${KIND_NAME[m.card.kind]}「${m.card.text}」]` : m.text
      const head = m.about ? `（關於地圖上這張卡片：${KIND_NAME[m.about.kind]}「${m.about.text}」）\n` : ''
      return head + m.text + (m.note ? `\n${m.note}` : '')
    }
    const messages = [{ role: 'user', content: '（他打開了和你的聊天）' }, { role: 'assistant', content: intro }, ...past.map((m) => ({ role: m.who === 'you' ? 'user' : 'assistant', content: content(m) }))]
    // how long this topic has gone on: user turns since the last card was picked (or since the start)
    const lastPick = past.map((m) => !!m.about).lastIndexOf(true)
    const turns = past.slice(Math.max(0, lastPick)).filter((m) => m.who === 'you').length
    setTyping(p.id)
    let msg: Omit<Msg, 'id'>
    let add = 0
    try {
      const res = await post('friend', { model: MODEL, effort: EFFORT, lang: LANG, id: p.id, name: p.name, messages, cards, turns })
      add = res.cost ?? 0
      const dbg = { model: res.model, ms: res.ms, cost: res.cost, thinking: res.thinking }
      if (res.refusal) msg = { who: 'ai', text: t("Sorry, I didn't catch that one well. Could you say it another way?", '抱歉，這一句我沒有接好。可以換個說法嗎？'), dbg: { ...dbg, refusal: res.refusal.category ?? 'null' } }
      else {
        const o = res.out
        const card = o.propose_card && o.card?.text ? { kind: o.card.kind, text: o.card.text, links_to: (o.card.links_to ?? []).filter((id: string) => cards.some((c) => c.id === id)), focus: false, state: 'open' as const } : undefined
        msg = { who: 'ai', text: o.reply, card, dbg }
      }
    } catch (e) {
      msg = { who: 'ai', text: failed(e), dbg: { error: String((e as Error).message ?? e) } }
    }
    setTyping(null)
    setS((c) => ({ ...c, cost: c.cost + add, chats: { ...c.chats, [p.id]: [...(c.chats[p.id] ?? []), { id: uid(), at: Date.now(), ...msg }] } }))
  }

  const sayFriend = (p: Person) => (text: string) => {
    const card = attached[p.id]
    const about = card ? { kind: card.kind, text: card.text } : undefined
    setAttached((a) => ({ ...a, [p.id]: undefined }))
    const chat = [...settle(s.chats[p.id] ?? []), { id: uid(), at: Date.now(), who: 'you' as const, text, about }]
    if (isCrisis(text)) stopTidy()
    if (isCrisis(text)) return setS({ ...s, crisis: true, tidy: NO_TIDY, chats: { ...s.chats, [p.id]: [...chat, { id: uid(), at: Date.now(), who: 'ai', text: CRISIS_REPLY }] } })
    setS({ ...s, chats: { ...s.chats, [p.id]: chat } })
    askFriend(p, chat, s.cards)
  }

  // 好 / 不太對 on a card a character proposed: it goes on the shared map, marked with who helped
  const pickFriend = (p: Person) => (msgId: string, yes: boolean) => {
    const old = s.chats[p.id] ?? []
    const m = old.find((x) => x.id === msgId)
    if (!m?.card) return
    let cards = s.cards
    let placed: string | undefined
    let dup = false
    if (yes) ({ cards, id: placed, dup } = place(s.cards, { kind: m.card.kind, text: m.card.text, links_to: m.card.links_to, by: p.name }))
    const chat = [
      ...old.map((x) => (x.id === msgId ? { ...x, card: { ...m.card!, state: yes ? ('yes' as const) : ('no' as const), placed } } : x)),
      { id: uid(), at: Date.now(), who: 'you' as const, text: yes ? YES : NOT_REALLY, note: yes ? placedNote(placed!, dup) : NOT_PLACED },
    ]
    setS({ ...s, cards, chats: { ...s.chats, [p.id]: chat } })
    askFriend(p, chat, cards)
  }
  const talkAbout = (p: Person) => (card: Card) => {
    setAttached((a) => ({ ...a, [p.id]: card }))
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.v4-composer textarea')?.focus())
  }

  const newMap = () => {
    if (!confirm(STUDY && consent?.share ? t('Clear this chat and the map, and start over? What you shared so far stays with the research team until you stop sharing.', '清掉這段對話和地圖，從頭開始？已經分享的內容會留在研究團隊那裡，直到你停止分享。') : t('Clear this chat and the map, and start over?', '清掉這段對話和地圖，從頭開始？'))) return
    stopTidy()
    if (STUDY && consent?.share && s.main.length > 1) send(s.sid, consent.name, pack(s)) // the last change may still be waiting
    setS((c) => ({ ...fresh(notes.length > 0), friends: c.friends, chats: c.chats }))
    setMap(HOME)
    go({ at: 'main' })
  }

  const friends = s.friends.map((id) => person(id)!)
  const shown = view.at === 'friend' || view.at === 'person' ? person(view.id)! : null
  // ?demo: the driver reads the latest state through refs and clicks the real buttons
  const live = useRef({ s, view, typing, tidyBusy })
  live.current = { s, view, typing, tidyBusy }
  const [demoNote, setDemoNote] = useState(t('Demo is getting ready', '示範準備中'))
  const [demoPaused, setDemoPaused] = useState(false)
  const pausedRef = useRef(false)
  pausedRef.current = demoPaused
  useEffect(() => {
    if (!DEMO_MODE || (DEMO_MODE === 'record' && keyOk !== true)) return
    let off = false
    const start = async () => {
      let save: (() => Promise<void>) | null = null
      if (DEMO_MODE === 'play') {
        const r = await fetch(`${V4}demo-run${LANG === 'en' ? '-en' : ''}.json`, { cache: 'no-store' }).catch(() => null)
        if (!r?.ok) return setDemoNote(t('No recorded demo yet: open ?demo=record first', '還沒有錄好的示範：先開 ?demo=record'))
        playCalls((await r.json()) as Run)
        setKeyOk(true)
        if (off) return
      } else save = recordCalls()
      const done = await runDemo({
      state: () => live.current.s,
      busy: () => {
        const { s, typing, tidyBusy } = live.current
        const last = s.main.at(-1)!
        return !!typing || tidyBusy || (last.who === 'ai' && last.id !== 'hello' && s.tidy.upto !== last.id && !last.dbg?.error && !last.dbg?.refusal && !s.crisis)
      },
      paused: () => pausedRef.current,
      gone: () => off,
      say: (chat, text) => setS((c) => ({ ...c, drafts: { ...c.drafts, [chat]: text } })),
      pick: (card) => {
        const v = live.current.view
        if (v.at === 'friend') setAttached((a) => ({ ...a, [v.id]: card }))
      },
      name: (id) => person(id)?.name ?? id,
      status: setDemoNote,
      cost: (usd) => setS((c) => ({ ...c, cost: c.cost + usd })),
      })
      if (done && save) {
        await save()
        setDemoNote(t('Demo done · recorded; ?demo will play this run', '示範結束 · 已錄好，之後開 ?demo 會照這次播放'))
      }
    }
    // one recording at a time: a second page (or a reload that leaves the old page running) would pay for a second run
    const go = () => start().catch((e) => setDemoNote(`${STOPPED}${(e as Error).message}`))
    if (DEMO_MODE === 'record' && navigator.locks)
      navigator.locks.request('v4ai-demo-record', { ifAvailable: true }, async (lock) => {
        if (!lock || off) return void (lock || setDemoNote(t('Another page is already recording', '另一個頁面已經在錄了')))
        await go()
      })
    else go()
    return () => {
      off = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [DEMO_MODE === 'record' && keyOk])

  const label = STUDY ? '' : DEMO_MODE === 'play' ? t('Demo playback · recorded replies, no AI calls', '示範播放 · 照錄好的回覆，不呼叫 AI') : `${t('Sandbox', '沙盒')} · ${MODEL === 'claude-opus-5-5' ? 'Opus 5.5' : 'Sonnet 5.5'} · ${EFFORT}${s.cost ? ` · ${t('about', '約')} $${s.cost.toFixed(2)}` : ''}`

  return (
    <div className={`v4${open ? ' is-open' : ''}`} lang={LANG === 'en' ? 'en' : 'zh-Hant'}>
      <nav className="v4-rail" aria-label={t('Chats and people', '聊天和角色')}>
        <div>
          <Nav label={t('Thought Map', '念頭地圖')} on={view.at === 'main'} onClick={() => go({ at: 'main' })}>
            <Icon name="chat" size={44} />
          </Nav>
          {friends.map((p) => (
            <Nav key={p.id} label={p.name} line={p.signature ?? (STUDY ? undefined : t('Signature to come', '個人簽名（待補）'))} on={view.at === 'friend' && view.id === p.id} onClick={() => go({ at: 'friend', id: p.id })}>
              <Face p={p} size={44} />
            </Nav>
          ))}
        </div>
        <div>
          <Nav label={t('Invite', '邀請')} tour="invite" on={view.at === 'invite' || view.at === 'person'} onClick={() => go({ at: 'invite' })}>
            <Icon name="invite" size={44} />
          </Nav>
          {!STUDY && (
            <Nav label={t('Summary', '收尾')} line={t('To come', '還沒設計')} off>
              <Icon name="summary" size={44} />
            </Nav>
          )}
        </div>
      </nav>

      {open && (
        <section className="v4-panel" id="v4-panel">
          {view.at === 'main' && (
            <Chat key="main" title={t('Thought Map', '念頭地圖')} msgs={s.main} typing={typing === 'main'} busy={!!typing} label={label} warn={keyOk === false && !STUDY ? '連不到沙盒伺服器，或 .env 沒有金鑰。請用 npm run dev:v4ai 啟動。' : ''} {...draft('main')} onSay={sayMain} onPick={pick} onLoop={pickLoop} onMeet={(id) => go({ at: 'person', id })} onRetry={retry} />
          )}
          {view.at === 'friend' && shown && (
            <Chat
              key={shown.id}
              title={shown.name}
              msgs={[{ id: 'hello', who: 'ai', text: friendIntro(shown.id, shown.name, s.cards.length > 0, LANG) }, ...(s.chats[shown.id] ?? [])]}
              typing={typing === shown.id}
              busy={!!typing}
              label={STUDY ? '' : `${label} · ${t('character voices are a sandbox stand-in', '角色是沙盒暫代的說話方式')}`}
              onPick={pickFriend(shown)}
              about={attached[shown.id]}
              onUnpick={() => setAttached((a) => ({ ...a, [shown.id]: undefined }))}
              {...draft(shown.id)}
              onSay={sayFriend(shown)}
              onRetry={retryFriend(shown)}
            />
          )}
          {view.at === 'invite' && <Invite friends={s.friends} onFriends={(f) => (setS((c) => ({ ...c, friends: f })), act('friends', f.join(', ')))} onOpen={(id) => go({ at: 'person', id })} />}
          {view.at === 'person' && shown && (
            <Profile
              key={shown.id}
              p={shown}
              friends={friends}
              onBack={() => go({ at: 'invite' })}
              onAdd={() => (setS((c) => ({ ...c, friends: add(c.friends, shown.id) })), act('friend', shown.id))}
              onSwap={(out) => (setS((c) => ({ ...c, friends: swap(c.friends, out, shown.id) })), act('swap', `${out} → ${shown.id}`))}
              onChat={() => go({ at: 'friend', id: shown.id })}
            />
          )}
        </section>
      )}

      <AiMap
        view={map}
        setView={setMap}
        cards={s.cards}
        loops={s.loops}
        onMove={moveCard}
        onPick={view.at === 'friend' && shown && !typing ? talkAbout(shown) : undefined}
        left={
          <>
            <button className="v4-collapse" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="v4-panel" aria-label={open ? t('Hide the panel', '收起左邊') : t('Show the panel', '打開左邊')}>
              <img src={`${V4}collapse.svg`} alt="" />
            </button>
            <span className="v4-chip">{s.cards.length ? t(`Map · ${s.cards.length} card${s.cards.length > 1 ? 's' : ''}`, `地圖 · ${s.cards.length} 張卡片`) : t('Map · no cards yet', '地圖 · 還沒有卡片')}</span>
          </>
        }
        right={
          DEMO ? (
            <>
              <span className="v4-chip">{demoNote}</span>
              {!demoNote.startsWith(DONE) && !demoNote.startsWith(STOPPED) &&
                (DEMO_MODE === 'play' ? (
                  <span className="v4-chip">{t('Click the blue outline to go on', '按藍框的地方繼續')}</span>
                ) : (
                  <button className="v4-chip" onClick={() => setDemoPaused(!demoPaused)}>
                    {demoPaused ? t('Go on', '繼續') : t('Pause', '暫停')}
                  </button>
                ))}
            </>
          ) : (
            <>
              {STUDY && consent && (
                <button className={`v4-chip${consent.share ? ' is-on' : ''}`} data-tour="share" onClick={() => setPop('share')}>
                  {consent.share ? t(`Sharing as ${consent.name}`, `以「${consent.name}」分享中`) : t('Not shared', '未分享')}
                </button>
              )}
              {STUDY && <button className="v4-chip" onClick={() => setPop('key')}>{t('AI key', 'AI 金鑰')}</button>}
              <button className="v4-chip" onClick={newMap} disabled={!!typing || (STUDY && s.main.length < 2)}>
                {STUDY ? t('New map', '新地圖') : t('New map', '重新開始')}
              </button>
              {STUDY && (
                <button className="v4-chip" data-tour="lang" onClick={switchLang} disabled={!!typing} title={t('切換成中文 (Switch to Chinese)', 'Switch to English（切換成英文）')} aria-label={t('Language: English. Switch to Chinese', '語言：中文。切換成英文')}>
                  {ZH ? <><b>中</b> / EN</> : <>中 / <b>EN</b></>}
                </button>
              )}
            </>
          )
        }
      />
      {STUDY && !consent && <ConsentWindow done={(c) => (setConsent(c), act('consent', c.share ? 'share' : 'no'))} />}
      {STUDY && consent && pop === 'key' && <KeyWindow done={(has) => (has ? setKeyOk(true) : fetch('/api/v4/health').then((r) => r.json()).then((h) => setKeyOk(!!h.key)).catch(() => setKeyOk(false)))} close={() => setPop(null)} />}
      {STUDY && consent && pop === 'share' && <ShareWindow c={consent} set={(c) => (setConsent(c), act('sharing', c.share ? 'on' : 'off'))} notes={notes.length} forget={forget} close={() => setPop(null)} />}
      {tour && consent && <Tour key={tour} id={tour} steps={tourSteps(tour, consent.name)} seen={markSeen} close={() => setTour(null)} />}
    </div>
  )
}

function Nav({ label, line, tour, on, off, onClick, children }: { label: string; tour?: string; line?: string; on?: boolean; off?: boolean; onClick?: () => void; children: ReactNode }) {
  const tip = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => bend(tip.current!, 12, 16), [label, line])
  return (
    <button className={`v4-nav${on ? ' is-on' : ''}`} data-tour={tour} onClick={onClick} aria-current={on || undefined} aria-disabled={off || undefined} aria-label={line ? `${label}. ${line}` : label}>
      {children}
      <span className="v4-tip v4-glass" ref={tip} aria-hidden="true">
        <b>{label}</b>
        {line && <small>{line}</small>}
      </span>
    </button>
  )
}

type Draft = { text: string; onText: (text: string) => void }

function Chat({ title, msgs, typing, busy, label, warn, about, onUnpick, text, onText, onSay, onPick, onLoop, onMeet, onRetry }: { title: string; msgs: Msg[]; typing: boolean; busy: boolean; label: string; warn?: string; about?: Card; onUnpick?: () => void; onSay: (text: string) => void; onPick?: (id: string, yes: boolean) => void; onLoop?: (id: string, yes: boolean) => void; onMeet?: (id: string) => void; onRetry?: () => void } & Draft) {
  const end = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = end.current
    if (box) box.scrollTop = box.scrollHeight
  }, [msgs.length, typing])
  return (
    <>
      <h1>{title}</h1>
      {warn && <p className="ai-warn">{warn}</p>}
      <div className="v4-msgs" ref={end} role="log" aria-label={title}>
        {msgs.map((m) => (
          <div key={m.id} className={`v4-msg is-${m.who}`}>
            {m.about && <span className={`ai-about is-${m.about.kind}`}>{t(`About this card: “${m.about.text}”`, `關於這張卡片：「${m.about.text}」`)}</span>}
            <p>{m.text}</p>
            {m.card && (
              <div className={`ai-proposal is-${m.card.kind}${m.card.state !== 'open' ? ' is-done' : ''}`}>
                <span className="ai-tag">{m.card.focus ? `${KIND[m.card.kind]} · ${t('The one that weighs most?', '最困擾你的念頭？')}` : KIND[m.card.kind]}</span>
                <b>{m.card.text}</b>
                {m.card.state === 'open' ? (
                  <div className="v4-acts">
                    <button className="v4-btn is-line" disabled={busy} onClick={() => onPick?.(m.id, false)}>{NOT_REALLY}</button>
                    <button className="v4-btn" disabled={busy} onClick={() => onPick?.(m.id, true)}>{YES}</button>
                  </div>
                ) : (
                  <small className="ai-state">{m.card.state === 'yes' ? t('On the map', '已放上地圖') : t('Not on the map', '沒有放上地圖')}</small>
                )}
              </div>
            )}
            {m.loop && (
              <div className={`ai-proposal is-loop${m.loop.state !== 'open' ? ' is-done' : ''}`}>
                <span className="ai-tag">{t('Loop', '循環')}</span>
                <b>{m.loop.text}</b>
                {m.loop.state === 'open' ? (
                  <div className="v4-acts">
                    <button className="v4-btn is-line" disabled={busy} onClick={() => onLoop?.(m.id, false)}>{NOT_REALLY}</button>
                    <button className="v4-btn" disabled={busy} onClick={() => onLoop?.(m.id, true)}>{YES}</button>
                  </div>
                ) : (
                  <small className="ai-state">{m.loop.state === 'yes' ? t('On the map', '已畫上地圖') : t('Not on the map', '沒有畫上地圖')}</small>
                )}
              </div>
            )}
            {m.suggest && <Meet id={m.suggest} onMeet={onMeet} />}
            {m.dbg?.error && m === msgs.at(-1) && !busy && <button className="v4-btn is-line" onClick={onRetry}>{t('Try again', '再試一次')}</button>}
            {m.dbg && !STUDY && (
              <details className="ai-dbg">
                <summary>
                  {m.dbg.refusal ? t(`Blocked (${m.dbg.refusal})`, `被擋了（${m.dbg.refusal}）`) : m.dbg.error ? t('Error', '出錯了') : t('What the AI thought', 'AI 怎麼想')}
                  {m.dbg.ms ? ` · ${(m.dbg.ms / 1000).toFixed(1)} ${t('s', '秒')}` : ''}
                  {m.dbg.cost ? ` · $${m.dbg.cost.toFixed(3)}` : ''}
                </summary>
                <pre>{m.dbg.error ?? (m.dbg.thinking || '（沒有思考摘要）')}</pre>
                {m.dbg.aside && <pre>{`整理 AI 這一輪給它的\n${m.dbg.aside}`}</pre>}
              </details>
            )}
          </div>
        ))}
        {typing && (
          <div className="v4-msg is-ai">
            <p className="v4-dots" aria-label={t('Writing', '正在回覆')}><i /><i /><i /></p>
          </div>
        )}
      </div>
      <Composer busy={busy} label={label} about={about} onUnpick={onUnpick} text={text} onText={onText} onSay={onSay} />
    </>
  )
}

function Meet({ id, onMeet }: { id: string; onMeet?: (id: string) => void }) {
  const p = person(id)
  if (!p) return null
  return (
    <button className="v4-meet" onClick={() => onMeet?.(id)}>
      <Face p={p} size={44} />
      <span>
        <b>{t(`Meet ${p.name}`, `認識 ${p.name}`)}</b>
        <small>{p.school}</small>
      </span>
    </button>
  )
}

function Composer({ busy, label, about, onUnpick, text, onText, onSay }: { busy: boolean; label: string; about?: Card; onUnpick?: () => void; onSay: (text: string) => void } & Draft) {
  const box = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`
  }, [text])
  const ready = !!text.trim() && !busy
  const send = () => {
    if (!ready) return
    onSay(text.trim())
    onText('')
  }
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return
    e.preventDefault()
    send()
  }
  return (
    <div className="v4-composer" onClick={() => box.current?.focus()}>
      {about && (
        <span className={`ai-about is-${about.kind}`}>
          {t(`About this card: “${about.text}”`, `關於這張卡片：「${about.text}」`)}
          <button onClick={(e) => (e.stopPropagation(), onUnpick?.())} aria-label={t('Remove this card', '取消這張卡片')}>×</button>
        </span>
      )}
      <textarea ref={box} rows={2} value={text} onChange={(e) => onText(e.target.value)} onKeyDown={key} placeholder={about ? t('What would you like to ask about this card?', '針對這張卡片，你想問什麼？') : t('Type here …', '寫在這裡…')} aria-label={t('Your message', '你想說的話')} />
      <div>
        <small>{label}</small>
        <button className="v4-send" onClick={send} disabled={!ready} aria-label={t('Send', '送出')}>
          <Icon name="arrowUp" size={24} white />
        </button>
      </div>
    </div>
  )
}

function Profile({ p, friends, onBack, onAdd, onSwap, onChat }: { p: Person; friends: Person[]; onBack: () => void; onAdd: () => void; onSwap: (out: string) => void; onChat: () => void }) {
  const mine = friends.some((f) => f.id === p.id)
  const ask = useRef<HTMLDialogElement>(null)
  const later = (what: string) => <span className="v4-later">{what}</span>
  return (
    <>
      <h1>{t(`Invite ${p.she ? 'her' : 'him'} to see it another way`, `邀請${p.she ? '她' : '他'}陪你換個角度看`)}</h1>
      <div className="v4-scroll">
        <article className="v4-person v4-glass">
          <header>
            <Name text={p.name} max={215} />
            <button className="v4-back" onClick={onBack} aria-label={t('Back to everyone', '回到角色一覽')}>
              <Icon name="arrowLeft" size={24} />
            </button>
          </header>
          {p.picture ? <img className="v4-picture" src={p.picture} alt="" /> : <div className="v4-picture is-none">{t('Picture to come', '插圖待補')}</div>}
          <p className="v4-tagline">{p.tagline ?? later(t('Introduction to come', '一句話介紹待補'))}</p>
          <div className="v4-quote">
            <Icon name="quote" size={57} />
            <p>{p.quote ?? later(t('Quote to come', '代表引言待補'))}</p>
          </div>
          <footer>
            <small>{p.school}</small>
            {mine ? (
              <button className="v4-btn" onClick={onChat}>{t('Chat', '去聊天')}</button>
            ) : (
              <button className="v4-btn" onClick={() => (isFull(friends.map((f) => f.id)) ? ask.current?.showModal() : onAdd())}>{t('Add as a friend', '加為好友')}</button>
            )}
          </footer>
        </article>
      </div>
      <dialog ref={ask} className="v4-swap" aria-labelledby="ai-swap-title" onClick={(e) => e.target === e.currentTarget && ask.current?.close()}>
        <div>
          <h2 id="ai-swap-title">{t(`You already have four friends. Who should ${p.name} swap with?`, `你已經有四位好友了。要讓 ${p.name} 和誰交換？`)}</h2>
          <p>{t('Your chat with them is kept. Add them back any time.', '你們的聊天紀錄會留著，之後可以再加回來。')}</p>
          <ul>
            {friends.map((f) => (
              <li key={f.id}>
                <button onClick={() => (ask.current?.close(), onSwap(f.id))}>
                  <Face p={f} size={44} />
                  <b>{f.name}</b>
                </button>
              </li>
            ))}
          </ul>
          <button className="v4-btn is-ghost" onClick={() => ask.current?.close()}>{t('Keep them all', '先不換')}</button>
        </div>
      </dialog>
    </>
  )
}
