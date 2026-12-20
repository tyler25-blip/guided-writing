// Thought map v4, the interface only (spec: docs/superpowers/specs/2026-12-19-v4-ui.md, design: Figma "v4設計系統").
// Side rail + one panel + the map. Replies are written (script.ts); no AI, nothing leaves the browser.
//   /v4?reset starts over, /v4?lang=en|zh switches the language
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { LANG, setLang, t, ZH } from '../v3/lang.ts'
import type { View as MapView } from '../v3/place.ts'
import { isCrisis } from '../triggers.ts'
import { bend } from './bend.ts'
import { add, isFull, swap } from './friends.ts'
import { Invite } from './Invite.tsx'
import { Map } from './Map.tsx'
import { Face, Icon, Name } from './parts.tsx'
import { person, V4, type Person } from './people.ts'
import { CRISIS_REPLY, friendHello, friendReply, HELLO, onNo, onYes, reply, type Msg, type Step, type Turn } from './script.ts'
import './app.css'

type View = { at: 'main' } | { at: 'friend'; id: string } | { at: 'invite' } | { at: 'person'; id: string }
type Earlier = { at: number; main: Msg[]; step: Step }
// earlier: maps put away by "New map", newest first (nothing opens them yet)
type State = { friends: string[]; main: Msg[]; step: Step; chats: Record<string, Msg[]>; drafts: Record<string, string>; earlier: Earlier[] }

const KEY = 'thought-map-v4-demo'
const HOME: MapView = { x: 0, y: 0, z: 1 }
const uid = () => crypto.randomUUID()
const ai = (say: Turn['say']): Msg[] => say.map((m) => ({ id: uid(), who: 'ai', ...m }))
const fresh = (): State => ({ friends: [], main: ai(HELLO), step: 'event', chats: {}, drafts: {}, earlier: [] })
const said = (msgs: Msg[]) => msgs.some((m) => m.who === 'you')

function load(): State {
  const q = new URLSearchParams(location.search)
  const lang = q.get('lang')
  const reset = q.has('reset')
  if (lang || reset) history.replaceState(null, '', location.pathname) // once: a reload keeps what comes next
  if (reset) localStorage.removeItem(KEY)
  if ((lang === 'en' || lang === 'zh') && lang !== LANG) setLang(lang)
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null
    if (s && Array.isArray(s.main) && Array.isArray(s.friends)) {
      const main = said(s.main) ? s.main : ai(HELLO) // nothing said yet: the greeting follows the language
      return { ...s, main, drafts: s.drafts ?? {}, earlier: s.earlier ?? [], friends: s.friends.filter((id) => person(id)) }
    }
  } catch {
    /* unreadable: start over */
  }
  return fresh()
}

// switching the language reloads the page: the browser keeps the open page in this history entry
const kept = (): { view?: View; open?: boolean; map?: MapView } => history.state?.v4 ?? {}

export default function App() {
  const [s, setS] = useState<State>(load)
  const [view, setView] = useState<View>(() => kept().view ?? { at: 'main' })
  const [open, setOpen] = useState(() => kept().open ?? true)
  const [map, setMap] = useState<MapView>(() => kept().map ?? HOME)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s))
    } catch {
      /* private window: this visit only */
    }
  }, [s])
  const go = (v: View) => (setView(v), setOpen(true))

  const draft = (chat: string) => ({ text: s.drafts[chat] ?? '', onText: (text: string) => setS((c) => ({ ...c, drafts: { ...c.drafts, [chat]: text } })) })
  const switchLang = () => {
    history.replaceState({ v4: { view, open, map } }, '')
    setLang(ZH ? 'en' : 'zh')
  }

  // a new map is a new talk with the main AI; friends and the chats with them stay
  const newMap = () => {
    setS((c) => ({ ...c, main: ai(HELLO), step: 'event', earlier: [{ at: Date.now(), main: c.main, step: c.step }, ...c.earlier].slice(0, 30) }))
    setMap(HOME)
    go({ at: 'main' })
  }

  // the written reply comes a moment after what they said
  const [typing, setTyping] = useState<string | null>(null) // 'main' or a friend's id
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const answer = (chat: string, next: (s: State) => State) => {
    setTyping(chat)
    timer.current = window.setTimeout(() => (setTyping(null), setS(next)), 700)
  }
  const take = (turn: Turn) => (c: State): State => ({ ...c, step: turn.step, main: [...c.main, ...ai(turn.say)] })
  const settle = (main: Msg[]) => main.map((m) => (m.ask === 'open' ? { ...m, ask: 'done' as const } : m))

  const sayMain = (text: string) => {
    setS((c) => ({ ...c, main: [...settle(c.main), { id: uid(), who: 'you', text }] }))
    const turn: Turn = isCrisis(text) ? { step: 'crisis', say: [{ text: CRISIS_REPLY }] } : reply(s.step, text, s.friends, (id) => person(id)!.name)
    answer('main', take(turn))
  }
  const pick = (yes: boolean, label: string) => {
    setS((c) => ({ ...c, main: [...settle(c.main), { id: uid(), who: 'you', text: label }] }))
    answer('main', take(yes ? onYes() : onNo()))
  }
  const sayFriend = (p: Person) => (text: string) => {
    const put = (m: Omit<Msg, 'id'>) => (c: State): State => ({ ...c, chats: { ...c.chats, [p.id]: [...(c.chats[p.id] ?? []), { id: uid(), ...m }] } })
    setS(put({ who: 'you', text }))
    answer(p.id, put({ who: 'ai', text: isCrisis(text) ? CRISIS_REPLY : friendReply(p.name) }))
  }

  const friends = s.friends.map((id) => person(id)!)
  const shown = view.at === 'friend' || view.at === 'person' ? person(view.id)! : null

  return (
    <div className={`v4${open ? ' is-open' : ''}`} lang={ZH ? 'zh-Hant' : 'en'}>
      <nav className="v4-rail" aria-label={t('Chats and people', '聊天和角色')}>
        <div>
          <Nav label={t('Thought Map', '念頭地圖')} on={view.at === 'main'} onClick={() => go({ at: 'main' })}>
            <Icon name="chat" size={44} />
          </Nav>
          {friends.map((p) => (
            <Nav key={p.id} label={p.name} line={p.signature ?? t('Signature to come', '個人簽名（待補）')} on={view.at === 'friend' && view.id === p.id} onClick={() => go({ at: 'friend', id: p.id })}>
              <Face p={p} size={44} />
            </Nav>
          ))}
        </div>
        <div>
          <Nav label={t('Invite', '邀請')} on={view.at === 'invite' || view.at === 'person'} onClick={() => go({ at: 'invite' })}>
            <Icon name="invite" size={44} />
          </Nav>
          <Nav label={t('Summary', '收尾')} line={t('To come', '還沒設計')} off>
            <Icon name="summary" size={44} />
          </Nav>
        </div>
      </nav>

      {open && (
        <section className="v4-panel" id="v4-panel">
          {view.at === 'main' && <Chat key="main" title={t('Thought Map', '念頭地圖')} msgs={s.main} typing={typing === 'main'} busy={!!typing} {...draft('main')} onSay={sayMain} onPick={pick} onMeet={(id) => go({ at: 'person', id })} />}
          {view.at === 'friend' && shown && (
            <Chat key={shown.id} title={shown.name} msgs={[{ id: 'hello', who: 'ai', text: friendHello(shown.name) }, ...(s.chats[shown.id] ?? [])]} typing={typing === shown.id} busy={!!typing} {...draft(shown.id)} onSay={sayFriend(shown)} />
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

      <Map
        view={map}
        setView={setMap}
        left={
          <>
            <button className="v4-collapse" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="v4-panel" aria-label={open ? t('Hide the panel', '收起左邊') : t('Show the panel', '打開左邊')}>
              <img src={`${V4}collapse.svg`} alt="" />
            </button>
            <span className="v4-chip">{t('Map · no cards yet', '地圖 · 還沒有卡片')}</span>
          </>
        }
        right={
          <>
            {/* both wait for a reply that is on its way, so it is not lost */}
            <button className="v4-chip" onClick={newMap} disabled={!!typing || !said(s.main)}>{t('New map', '新地圖')}</button>
            <button className="v4-chip" onClick={switchLang} disabled={!!typing} title={t('切換成中文 (Switch to Chinese)', 'Switch to English（切換成英文）')} aria-label={t('Language: English. Switch to Chinese', '語言：中文。切換成英文')}>
              {ZH ? <><b>中</b> / EN</> : <>中 / <b>EN</b></>}
            </button>
          </>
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

function Chat({ title, msgs, typing, busy, text, onText, onSay, onPick, onMeet }: { title: string; msgs: Msg[]; typing: boolean; busy: boolean; onSay: (text: string) => void; onPick?: (yes: boolean, label: string) => void; onMeet?: (id: string) => void } & Draft) {
  const end = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = end.current
    if (box) box.scrollTop = box.scrollHeight
  }, [msgs.length, typing])
  const [no, yes] = [t('Not really', '不太對'), t('Yes', '好')]
  return (
    <>
      <h1>{title}</h1>
      <div className="v4-msgs" ref={end} role="log" aria-label={title}>
        {msgs.map((m) => (
          <div key={m.id} className={`v4-msg is-${m.who}`}>
            <p>{m.text}</p>
            {m.ask === 'open' && (
              <div className="v4-acts">
                <button className="v4-btn is-line" disabled={busy} onClick={() => onPick?.(false, no)}>{no}</button>
                <button className="v4-btn" disabled={busy} onClick={() => onPick?.(true, yes)}>{yes}</button>
              </div>
            )}
            {m.suggest && <Meet id={m.suggest} onMeet={onMeet} />}
          </div>
        ))}
        {typing && (
          <div className="v4-msg is-ai">
            <p className="v4-dots" aria-label={t('Writing', '正在回覆')}><i /><i /><i /></p>
          </div>
        )}
      </div>
      <Composer busy={busy} text={text} onText={onText} onSay={onSay} />
    </>
  )
}

// the suggested person: opens their page, where the user decides about adding them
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

function Composer({ busy, text, onText, onSay }: { busy: boolean; onSay: (text: string) => void } & Draft) {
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
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return // 注音 picks a word with Enter
    e.preventDefault()
    send()
  }
  return (
    <div className="v4-composer" onClick={() => box.current?.focus()}>
      <textarea ref={box} rows={2} value={text} onChange={(e) => onText(e.target.value)} onKeyDown={key} placeholder={t('Type here …', '寫在這裡…')} aria-label={t('Your message', '你想說的話')} />
      <div>
        <small>{t('Demo · written replies', '示範版 · 回覆是寫好的')}</small>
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
  const title = t('Invite them to see it another way', `邀請${p.she ? '她' : '他'}陪你換個角度看`)
  const later = (what: string) => <span className="v4-later">{what}</span>
  return (
    <>
      <h1>{title}</h1>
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
      <dialog ref={ask} className="v4-swap" aria-labelledby="v4-swap-title" onClick={(e) => e.target === e.currentTarget && ask.current?.close()}>
        <div>
          <h2 id="v4-swap-title">{t(`You already have four friends. Who should ${p.name} swap with?`, `你已經有四位好友了。要讓 ${p.name} 和誰交換？`)}</h2>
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
