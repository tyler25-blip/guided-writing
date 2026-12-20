// /v4/ai — sandbox: Nicole's v4 interface (src/v4/App.tsx, unchanged) with the real main AI behind it.
// The AI proposes cards (好 / 不太對), they grow into a cause chain on the map, and it can suggest one of the six characters.
// Needs the sandbox server: `npm run dev:v4ai` (Vite + sandbox/server.ts on :8790, key in .env).
//   /v4/ai?reset starts over · ?model=sonnet uses Sonnet 5.5 · ?effort=low|medium|high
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
import { friendIntro, KIND_NAME, OPENING, type Card, type CardKind, type Loop } from '../../sandbox/brain-v4.ts'
import { AiMap } from './AiMap.tsx'
import { boxes, same } from './layout.ts'
import '../v4/app.css'
import './ai.css'

type Proposal = { kind: CardKind; text: string; links_to: string[]; focus: boolean; after?: string }
type Msg = {
  id: string
  who: 'ai' | 'you'
  text: string
  card?: Proposal & { state: 'open' | 'yes' | 'no'; placed?: string } // a card the AI proposed, and what the user did with it
  loop?: Omit<Loop, 'id'> & { state: 'open' | 'yes' | 'no' } // a loop the AI proposed
  suggest?: string
  note?: string // for the API only: what the user's button did
  about?: { kind: CardKind; text: string } // the card a message to a character is about
  dbg?: { model?: string; ms?: number; cost?: number; thinking?: string; refusal?: string | null; error?: string }
}
type View = { at: 'main' } | { at: 'friend'; id: string } | { at: 'invite' } | { at: 'person'; id: string }
type State = { friends: string[]; main: Msg[]; cards: Card[]; loops: Loop[]; crisis: boolean; chats: Record<string, Msg[]>; drafts: Record<string, string>; cost: number }

const KEY = 'thought-map-v4-ai'
const HOME: MapView = { x: 0, y: 0, z: 1 }
const uid = () => crypto.randomUUID()
const q = new URLSearchParams(location.search)
const MODEL = q.get('model') === 'sonnet' ? 'claude-sonnet-5-5' : 'claude-opus-5-5'
const EFFORT = (['low', 'medium', 'high'] as const).find((e) => e === q.get('effort')) ?? 'medium'
const hello = (): Msg => ({ id: 'hello', who: 'ai', text: OPENING })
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
const placedNote = (id: string, dup: boolean) => (dup ? `（我按了「好」，這張卡片地圖上已經有了（${id}），沒有重複放，新的線接到 ${id}）` : `（我按了「好」，卡片 ${id} 已放上地圖）`)
const fresh = (): State => ({ friends: [], main: [hello()], cards: [], loops: [], crisis: false, chats: {}, drafts: {}, cost: 0 })

function load(): State {
  if (q.has('reset')) {
    localStorage.removeItem(KEY)
    history.replaceState(null, '', location.pathname + location.search.replace(/[?&]reset/, '').replace(/^&/, '?'))
  }
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null
    if (s && Array.isArray(s.main) && Array.isArray(s.cards)) return { ...fresh(), ...s, friends: s.friends.filter((id) => person(id)) }
  } catch {
    /* unreadable: start over */
  }
  return fresh()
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
  const [s, setS] = useState<State>(load)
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
    fetch('/api/v4/health').then((r) => r.json()).then((h) => setKeyOk(!!h.key)).catch(() => setKeyOk(false))
  }, [])
  const go = (v: View) => (setView(v), setOpen(true))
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
  const settle = (main: Msg[]) => main.map((m) => (m.card?.state === 'open' ? { ...m, card: { ...m.card, state: 'no' as const } } : m))

  // one turn of the main AI, on the state after the user's message
  const ask = async (next: State) => {
    setTyping('main')
    let msg: Msg
    let add = 0
    try {
      const r = await fetch('/api/v4/turn', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: MODEL, effort: EFFORT, messages: toApi(next.main), cards: next.cards, loops: next.loops, friends: next.friends, crisis: next.crisis }),
      })
      const res = await r.json()
      if (!r.ok) throw new Error(res.error ?? r.status)
      add = res.cost ?? 0
      const dbg = { model: res.model, ms: res.ms, cost: res.cost, thinking: res.thinking }
      if (res.refusal) msg = { id: uid(), who: 'ai', text: '抱歉，這一句我沒有接好。可以換個說法，再跟我說一次嗎？', dbg: { ...dbg, refusal: res.refusal.category ?? 'null' } }
      else {
        const o = res.out
        const crisis = next.crisis || o.crisis
        const card = !crisis && o.propose_card && o.card?.text ? { ...o.card, links_to: o.card.links_to.filter((id: string) => next.cards.some((c) => c.id === id)), state: 'open' as const } : undefined
        const has = (id: string) => next.cards.some((c) => c.id === id)
        const l = o.loop
        const loop =
          !crisis && !card && o.propose_loop && l?.text && has(l.from) && has(l.to) && l.from !== l.to && !next.loops.some((x) => x.from === l.from && x.to === l.to)
            ? { from: l.from, to: l.to, text: l.text, state: 'open' as const }
            : undefined
        const suggest = !crisis && o.recommend && !next.friends.includes(o.recommend) && person(o.recommend) ? o.recommend : undefined
        msg = { id: uid(), who: 'ai', text: o.reply, card, loop, suggest, dbg }
        if (o.crisis) next = { ...next, crisis: true }
      }
    } catch (e) {
      msg = { id: uid(), who: 'ai', text: '連不上 AI。', dbg: { error: String((e as Error).message ?? e) } }
    }
    setTyping(null)
    setS((c) => ({ ...c, crisis: c.crisis || next.crisis, cost: c.cost + add, main: [...c.main, msg] }))
  }

  const sayMain = (text: string) => {
    const main = [...settle(s.main), { id: uid(), who: 'you' as const, text }]
    if (isCrisis(text)) {
      setS({ ...s, crisis: true, main: [...main, { id: uid(), who: 'ai', text: CRISIS_REPLY }] })
      return
    }
    const next = { ...s, main }
    setS(next)
    ask(next)
  }

  // 好 / 不太對 on a proposed card
  const pick = (msgId: string, yes: boolean) => {
    const m = s.main.find((x) => x.id === msgId)
    if (!m?.card) return
    let cards = s.cards
    let placed: string | undefined
    let dup = false
    if (yes) {
      const { kind, text, links_to, focus, after } = m.card
      ;({ cards, id: placed, dup } = place(s.cards, { kind, text, links_to, focus, after: kind === 'event' ? after : undefined }))
    }
    const main = s.main.map((x) => (x.id === msgId ? { ...x, card: { ...m.card!, state: yes ? ('yes' as const) : ('no' as const), placed } } : x))
    const you: Msg = { id: uid(), who: 'you', text: yes ? '好' : '不太對', note: yes ? placedNote(placed!, dup) : '（我按了「不太對」，卡片沒有放上地圖）' }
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
    const you: Msg = { id: uid(), who: 'you', text: yes ? '好' : '不太對', note: yes ? '（我按了「好」，循環已畫上地圖）' : '（我按了「不太對」，循環沒有畫上地圖）' }
    const next = { ...s, loops, main: [...main, you] }
    setS(next)
    ask(next)
  }
  const moveCard = (id: string, pos: { x: number; y: number }) => setS((c) => ({ ...c, cards: c.cards.map((k) => (k.id === id ? { ...k, pos } : k)) }))

  // a character's chat: their own AI (sandbox voices), with the map as context. It can propose a card too.
  const askFriend = async (p: Person, chat: Msg[], cards: Card[]) => {
    const intro = friendIntro(p.id, p.name, cards.length > 0)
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
      const r = await fetch('/api/v4/friend', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: MODEL, effort: EFFORT, id: p.id, name: p.name, messages, cards, turns }) })
      const res = await r.json()
      if (!r.ok) throw new Error(res.error ?? r.status)
      add = res.cost ?? 0
      const dbg = { model: res.model, ms: res.ms, cost: res.cost, thinking: res.thinking }
      if (res.refusal) msg = { who: 'ai', text: '抱歉，這一句我沒有接好。可以換個說法嗎？', dbg: { ...dbg, refusal: res.refusal.category ?? 'null' } }
      else {
        const o = res.out
        const card = o.propose_card && o.card?.text ? { kind: o.card.kind, text: o.card.text, links_to: (o.card.links_to ?? []).filter((id: string) => cards.some((c) => c.id === id)), focus: false, state: 'open' as const } : undefined
        msg = { who: 'ai', text: o.reply, card, dbg }
      }
    } catch (e) {
      msg = { who: 'ai', text: '連不上 AI。', dbg: { error: String((e as Error).message ?? e) } }
    }
    setTyping(null)
    setS((c) => ({ ...c, cost: c.cost + add, chats: { ...c.chats, [p.id]: [...(c.chats[p.id] ?? []), { id: uid(), ...msg }] } }))
  }

  const sayFriend = (p: Person) => (text: string) => {
    const card = attached[p.id]
    const about = card ? { kind: card.kind, text: card.text } : undefined
    setAttached((a) => ({ ...a, [p.id]: undefined }))
    const chat = [...settle(s.chats[p.id] ?? []), { id: uid(), who: 'you' as const, text, about }]
    if (isCrisis(text)) return setS({ ...s, crisis: true, chats: { ...s.chats, [p.id]: [...chat, { id: uid(), who: 'ai', text: CRISIS_REPLY }] } })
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
      { id: uid(), who: 'you' as const, text: yes ? '好' : '不太對', note: yes ? placedNote(placed!, dup) : '（我按了「不太對」，卡片沒有放上地圖）' },
    ]
    setS({ ...s, cards, chats: { ...s.chats, [p.id]: chat } })
    askFriend(p, chat, cards)
  }
  const talkAbout = (p: Person) => (card: Card) => {
    setAttached((a) => ({ ...a, [p.id]: card }))
    requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('.v4-composer textarea')?.focus())
  }

  const newMap = () => {
    if (!confirm('清掉這段對話和地圖，從頭開始？')) return
    setS((c) => ({ ...fresh(), friends: c.friends, chats: c.chats }))
    setMap(HOME)
    go({ at: 'main' })
  }

  const friends = s.friends.map((id) => person(id)!)
  const shown = view.at === 'friend' || view.at === 'person' ? person(view.id)! : null
  const label = `沙盒 · ${MODEL === 'claude-opus-5-5' ? 'Opus 5.5' : 'Sonnet 5.5'} · ${EFFORT}${s.cost ? ` · 約 $${s.cost.toFixed(2)}` : ''}`

  return (
    <div className={`v4${open ? ' is-open' : ''}`} lang="zh-Hant">
      <nav className="v4-rail" aria-label="聊天和角色">
        <div>
          <Nav label="念頭地圖" on={view.at === 'main'} onClick={() => go({ at: 'main' })}>
            <Icon name="chat" size={44} />
          </Nav>
          {friends.map((p) => (
            <Nav key={p.id} label={p.name} line={p.signature ?? '個人簽名（待補）'} on={view.at === 'friend' && view.id === p.id} onClick={() => go({ at: 'friend', id: p.id })}>
              <Face p={p} size={44} />
            </Nav>
          ))}
        </div>
        <div>
          <Nav label="邀請" on={view.at === 'invite' || view.at === 'person'} onClick={() => go({ at: 'invite' })}>
            <Icon name="invite" size={44} />
          </Nav>
          <Nav label="收尾" line="還沒設計" off>
            <Icon name="summary" size={44} />
          </Nav>
        </div>
      </nav>

      {open && (
        <section className="v4-panel" id="v4-panel">
          {view.at === 'main' && (
            <Chat key="main" title="念頭地圖" msgs={s.main} typing={typing === 'main'} busy={!!typing} label={label} warn={keyOk === false ? '連不到沙盒伺服器，或 .env 沒有金鑰。請用 npm run dev:v4ai 啟動。' : ''} {...draft('main')} onSay={sayMain} onPick={pick} onLoop={pickLoop} onMeet={(id) => go({ at: 'person', id })} />
          )}
          {view.at === 'friend' && shown && (
            <Chat
              key={shown.id}
              title={shown.name}
              msgs={[{ id: 'hello', who: 'ai', text: friendIntro(shown.id, shown.name, s.cards.length > 0) }, ...(s.chats[shown.id] ?? [])]}
              typing={typing === shown.id}
              busy={!!typing}
              label={`${label} · 角色是沙盒暫代的說話方式`}
              onPick={pickFriend(shown)}
              about={attached[shown.id]}
              onUnpick={() => setAttached((a) => ({ ...a, [shown.id]: undefined }))}
              {...draft(shown.id)}
              onSay={sayFriend(shown)}
            />
          )}
          {view.at === 'invite' && <Invite friends={s.friends} onFriends={(f) => setS((c) => ({ ...c, friends: f }))} onOpen={(id) => go({ at: 'person', id })} />}
          {view.at === 'person' && shown && (
            <Profile
              key={shown.id}
              p={shown}
              friends={friends}
              onBack={() => go({ at: 'invite' })}
              onAdd={() => setS((c) => ({ ...c, friends: add(c.friends, shown.id) }))}
              onSwap={(out) => setS((c) => ({ ...c, friends: swap(c.friends, out, shown.id) }))}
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
            <button className="v4-collapse" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="v4-panel" aria-label={open ? '收起左邊' : '打開左邊'}>
              <img src={`${V4}collapse.svg`} alt="" />
            </button>
            <span className="v4-chip">{s.cards.length ? `地圖 · ${s.cards.length} 張卡片` : '地圖 · 還沒有卡片'}</span>
          </>
        }
        right={
          <button className="v4-chip" onClick={newMap} disabled={!!typing}>
            重新開始
          </button>
        }
      />
    </div>
  )
}

function Nav({ label, line, on, off, onClick, children }: { label: string; line?: string; on?: boolean; off?: boolean; onClick?: () => void; children: ReactNode }) {
  const tip = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => bend(tip.current!, 12, 16), [label, line])
  return (
    <button className={`v4-nav${on ? ' is-on' : ''}`} onClick={onClick} aria-current={on || undefined} aria-disabled={off || undefined} aria-label={line ? `${label}. ${line}` : label}>
      {children}
      <span className="v4-tip v4-glass" ref={tip} aria-hidden="true">
        <b>{label}</b>
        {line && <small>{line}</small>}
      </span>
    </button>
  )
}

type Draft = { text: string; onText: (text: string) => void }

function Chat({ title, msgs, typing, busy, label, warn, about, onUnpick, text, onText, onSay, onPick, onLoop, onMeet }: { title: string; msgs: Msg[]; typing: boolean; busy: boolean; label: string; warn?: string; about?: Card; onUnpick?: () => void; onSay: (text: string) => void; onPick?: (id: string, yes: boolean) => void; onLoop?: (id: string, yes: boolean) => void; onMeet?: (id: string) => void } & Draft) {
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
            {m.about && <span className={`ai-about is-${m.about.kind}`}>關於這張卡片：「{m.about.text}」</span>}
            <p>{m.text}</p>
            {m.card && (
              <div className={`ai-proposal is-${m.card.kind}${m.card.state !== 'open' ? ' is-done' : ''}`}>
                <span className="ai-tag">{m.card.focus ? `${KIND_NAME[m.card.kind]} · 最困擾你的念頭？` : KIND_NAME[m.card.kind]}</span>
                <b>{m.card.text}</b>
                {m.card.state === 'open' ? (
                  <div className="v4-acts">
                    <button className="v4-btn is-line" disabled={busy} onClick={() => onPick?.(m.id, false)}>不太對</button>
                    <button className="v4-btn" disabled={busy} onClick={() => onPick?.(m.id, true)}>好</button>
                  </div>
                ) : (
                  <small className="ai-state">{m.card.state === 'yes' ? '已放上地圖' : '沒有放上地圖'}</small>
                )}
              </div>
            )}
            {m.loop && (
              <div className={`ai-proposal is-loop${m.loop.state !== 'open' ? ' is-done' : ''}`}>
                <span className="ai-tag">循環</span>
                <b>{m.loop.text}</b>
                {m.loop.state === 'open' ? (
                  <div className="v4-acts">
                    <button className="v4-btn is-line" disabled={busy} onClick={() => onLoop?.(m.id, false)}>不太對</button>
                    <button className="v4-btn" disabled={busy} onClick={() => onLoop?.(m.id, true)}>好</button>
                  </div>
                ) : (
                  <small className="ai-state">{m.loop.state === 'yes' ? '已畫上地圖' : '沒有畫上地圖'}</small>
                )}
              </div>
            )}
            {m.suggest && <Meet id={m.suggest} onMeet={onMeet} />}
            {m.dbg && (
              <details className="ai-dbg">
                <summary>
                  {m.dbg.refusal ? `被擋了（${m.dbg.refusal}）` : m.dbg.error ? '出錯了' : 'AI 怎麼想'}
                  {m.dbg.ms ? ` · ${(m.dbg.ms / 1000).toFixed(1)} 秒` : ''}
                  {m.dbg.cost ? ` · $${m.dbg.cost.toFixed(3)}` : ''}
                </summary>
                <pre>{m.dbg.error ?? (m.dbg.thinking || '（沒有思考摘要）')}</pre>
              </details>
            )}
          </div>
        ))}
        {typing && (
          <div className="v4-msg is-ai">
            <p className="v4-dots" aria-label="正在回覆"><i /><i /><i /></p>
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
        <b>{`認識 ${p.name}`}</b>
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
          關於這張卡片：「{about.text}」
          <button onClick={(e) => (e.stopPropagation(), onUnpick?.())} aria-label="取消這張卡片">×</button>
        </span>
      )}
      <textarea ref={box} rows={2} value={text} onChange={(e) => onText(e.target.value)} onKeyDown={key} placeholder={about ? '針對這張卡片，你想問什麼？' : '寫在這裡…'} aria-label="你想說的話" />
      <div>
        <small>{label}</small>
        <button className="v4-send" onClick={send} disabled={!ready} aria-label="送出">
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
      <h1>{`邀請${p.she ? '她' : '他'}陪你換個角度看`}</h1>
      <div className="v4-scroll">
        <article className="v4-person v4-glass">
          <header>
            <Name text={p.name} max={215} />
            <button className="v4-back" onClick={onBack} aria-label="回到角色一覽">
              <Icon name="arrowLeft" size={24} />
            </button>
          </header>
          {p.picture ? <img className="v4-picture" src={p.picture} alt="" /> : <div className="v4-picture is-none">插圖待補</div>}
          <p className="v4-tagline">{p.tagline ?? later('一句話介紹待補')}</p>
          <div className="v4-quote">
            <Icon name="quote" size={57} />
            <p>{p.quote ?? later('代表引言待補')}</p>
          </div>
          <footer>
            <small>{p.school}</small>
            {mine ? (
              <button className="v4-btn" onClick={onChat}>去聊天</button>
            ) : (
              <button className="v4-btn" onClick={() => (isFull(friends.map((f) => f.id)) ? ask.current?.showModal() : onAdd())}>加為好友</button>
            )}
          </footer>
        </article>
      </div>
      <dialog ref={ask} className="v4-swap" aria-labelledby="ai-swap-title" onClick={(e) => e.target === e.currentTarget && ask.current?.close()}>
        <div>
          <h2 id="ai-swap-title">{`你已經有四位好友了。要讓 ${p.name} 和誰交換？`}</h2>
          <p>你們的聊天紀錄會留著，之後可以再加回來。</p>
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
          <button className="v4-btn is-ghost" onClick={() => ask.current?.close()}>先不換</button>
        </div>
      </dialog>
    </>
  )
}
