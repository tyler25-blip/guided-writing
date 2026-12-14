// The small window where the person talks with one voice about its comment (Nicole 2026-12-14). It sits on the board, not in the zoomed
// layer, so its text keeps its size; MapCanvas says where its spot and the voice's card are on the screen right now.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { t } from './lang.ts'
import { enterKey } from './keys.ts'
import { canSum, PHONE, unanswered, WIN, windowAt } from './talk.ts'
import type { Talk } from './side.ts'

type Box = { x: number; y: number; w: number; h: number }

// the on-screen keyboard covers the bottom of the page on phones: how many pixels of it
function useKeyboard(on: boolean) {
  const [up, setUp] = useState(0)
  useEffect(() => {
    const v = window.visualViewport
    if (!on || !v) return
    const f = () => setUp(Math.max(0, innerHeight - v.height - v.offsetTop))
    f()
    v.addEventListener('resize', f)
    v.addEventListener('scroll', f)
    return () => (v.removeEventListener('resize', f), v.removeEventListener('scroll', f))
  }, [on])
  return up
}

export function VoiceChat({ name, comment, talk, hint, at, card, board, busy, sumFailed, send, retry, sum, close, keep, placed }: {
  name: string
  comment: string
  talk: Talk
  hint: string // the demo's next line, filled in
  at: { x: number; y: number } // the spot it was opened at, and the voice's card, in board pixels
  card: Box
  board: { w: number; h: number }
  busy: 'reply' | 'sum' | null
  sumFailed: boolean
  send: (text: string) => void
  retry: () => void
  sum: () => void
  close: () => void
  keep: (draft: string) => void // typed but not sent: kept with the conversation
  placed: (box: Box | null) => void // where it ended up, for the line from the voice's card
}) {
  const [text, setText] = useState(talk.draft ?? hint)
  const el = useRef<HTMLDivElement>(null)
  const msgs = useRef<HTMLDivElement>(null)
  const [h, setH] = useState(300)
  const phone = board.w <= PHONE
  const keyboard = useKeyboard(phone)
  useLayoutEffect(() => {
    const now = el.current?.offsetHeight
    if (now && now !== h) setH(now)
  })
  const pos = windowAt(at, h, card, board)
  // ready to type, at the end of what is there; preventScroll: the browser would otherwise scroll the board to the field and shift the map
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const f = field.current
    f?.focus({ preventScroll: true })
    f?.setSelectionRange(f.value.length, f.value.length)
  }, [])
  useLayoutEffect(() => placed(phone ? null : { ...pos, w: WIN.w, h }), [phone, pos.x, pos.y, h]) // eslint-disable-line react-hooks/exhaustive-deps
  // the newest line is always in sight
  useLayoutEffect(() => {
    const m = msgs.current
    if (m) m.scrollTop = m.scrollHeight
  }, [talk.turns.length, busy, sumFailed, h, keyboard])
  // the demo's next line is filled in once the voice has answered
  const [filled, setFilled] = useState(hint)
  if (hint !== filled) {
    setFilled(hint)
    if (hint && !text) setText(hint)
  }
  // what is typed is kept: a moment after each change, and when the window closes
  const typed = useRef(text)
  useEffect(() => {
    typed.current = text
    const id = setTimeout(() => keep(text === hint ? '' : text), 400)
    return () => clearTimeout(id)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  const last = useRef(() => {})
  useEffect(() => {
    last.current = () => keep(typed.current === hint ? '' : typed.current)
  })
  useEffect(() => () => last.current(), [])
  const go = () => {
    const x = text.trim()
    if (!x || busy || unanswered(talk)) return
    typed.current = ''
    setText('')
    send(x)
  }
  const failed = unanswered(talk) && !busy
  return (
    <div
      ref={el}
      className={`tm3-talk${phone ? ' is-phone' : ''}`}
      role="dialog"
      aria-label={t(`You and ${name}`, `你和${name}`)}
      style={phone ? { bottom: keyboard } : { left: pos.x, top: pos.y, width: WIN.w, maxHeight: Math.min(WIN.h, board.h - 2 * WIN.gap) }}
    >
      <div className="tm3-talkhead">
        <b>{t(`You and ${name}`, `你和${name}`)}</b>
        <button className="tm3-talkx" aria-label={t('Close', '關閉')} onClick={close}>
          ×
        </button>
      </div>
      <div className="tm3-talkmsgs" ref={msgs} aria-live="polite">
        <p className="tm-msg ai">{comment}</p>
        {talk.turns.map((x, i) => (
          <p key={i} className={`tm-msg ${x.who === 'you' ? 'you' : 'ai'}`}>
            {x.text}
          </p>
        ))}
        {busy === 'reply' && <p className="tm-msg ai tm-typing">…</p>}
        {failed && (
          <p className="tm3-talkfail" role="status">
            {t(`${name} can’t answer right now.`, `${name}現在沒辦法回應。`)}
            <button onClick={retry}>{t('Try again', '再試一次')}</button>
          </p>
        )}
        {sumFailed && !busy && (
          <p className="tm3-talkfail" role="status">
            {t('Couldn’t sum it up right now.', '現在沒辦法整理。')}
            <button onClick={sum}>{t('Try again', '再試一次')}</button>
          </p>
        )}
      </div>
      <div className="tm3-talkfoot">
        <textarea
          ref={field}
          rows={2}
          value={text}
          aria-label={t(`Reply to ${name}`, `回覆${name}`)}
          placeholder={t(`Reply to ${name}`, `回覆${name}`)}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => enterKey(e) && (e.preventDefault(), go())}
        />
        <div className="tm3-talkrow">
          {(canSum(talk) || busy === 'sum') && (
            <button disabled={!!busy} onClick={sum}>
              {busy === 'sum' ? t('Summing up…', '整理中…') : t('Sum it up', '整理成結論')}
            </button>
          )}
          <button className="solid tm3-talksend" disabled={!text.trim() || !!busy || failed} onClick={go}>
            {t('Send', '送出')}
          </button>
        </div>
      </div>
    </div>
  )
}
