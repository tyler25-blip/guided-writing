// The guided tour (the study, Nicole 2026-12-09; docs/superpowers/specs/2026-12-09-study-tour.md): the screen dims, one part
// stays lit with a blue ring, and a card beside it explains it. Shown in parts, each once: A at the start of the chat, B the
// first time the map is free to use, C1–C3 the first time a voice's card, two kept voices or a conclusion card appear.
// While a tour is open nothing behind it can be clicked. → or Enter: next; Esc: skip. "?" replays the part for this screen.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { act } from './acts.ts'
import { t } from './lang.ts'
import { markSeen, type TourId, type TourStep } from './tour.ts'
type Rect = { x: number; y: number; w: number; h: number }

const PAD = 6 // the lit area reaches this far past the part
const GAP = 14 // between the lit area and the card
const CARD_W = 320

// the box around every element a step lights, kept inside the window
const rectOf = (els: Element[]): Rect | null => {
  const rs = els.map((e) => e.getBoundingClientRect()).filter((r) => r.width || r.height)
  if (!rs.length) return null
  const x0 = Math.max(4, Math.min(...rs.map((r) => r.left)) - PAD)
  const y0 = Math.max(4, Math.min(...rs.map((r) => r.top)) - PAD)
  const x1 = Math.min(innerWidth - 4, Math.max(...rs.map((r) => r.right)) + PAD)
  const y1 = Math.min(innerHeight - 4, Math.max(...rs.map((r) => r.bottom)) + PAD)
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
}

export function Tour<T extends string = TourId>({ id, steps, close, seen }: { id: T; steps: TourStep[]; close: () => void; seen?: (id: T) => void }) {
  // steps whose part is not on the screen are left out (e.g. the sharing label when they chose not to share)
  const [list] = useState(() => steps.filter((s) => s.at().length))
  const [i, setI] = useState(0)
  const [r, setR] = useState<Rect | null>(null)
  const card = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(150)
  const step = list[i]
  // the lit part follows the layout (the map fits its view, a panel opens): measured now and every 250 ms
  useLayoutEffect(() => {
    if (!step) return
    const measure = () => setR((old) => {
      const n = rectOf(step.at())
      return n && old && n.x === old.x && n.y === old.y && n.w === old.w && n.h === old.h ? old : n
    })
    measure()
    const iv = setInterval(measure, 250)
    addEventListener('resize', measure)
    return () => (clearInterval(iv), removeEventListener('resize', measure))
  }, [step])
  useEffect(() => {
    const el = card.current
    if (!el) return
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const end = (how: 'done' | 'skip') => {
    if (seen) seen(id)
    else markSeen(id as unknown as TourId)
    act('tour', how === 'done' ? `${id} done` : `${id} skipped at ${i + 1} of ${list.length}`)
    close()
  }
  const next = () => (i + 1 < list.length ? setI(i + 1) : end('done'))
  const started = useRef(false) // React's dev mode runs this twice: the timeline gets one "started"
  useEffect(() => {
    if (started.current) return
    started.current = true
    if (!list.length) return end('done')
    act('tour', `${id} started`)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault()
        next()
      }
      if (e.key === 'Escape') end(list.length > 1 ? 'skip' : 'done')
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  if (!step) return null
  // the card goes below the lit part when it fits there, else above, else over the middle of the screen
  const W = Math.min(CARD_W, innerWidth - 24)
  const below = r && r.y + r.h + GAP + cardH <= innerHeight - 12
  const above = r && r.y - GAP - cardH >= 12
  const top = !r ? (innerHeight - cardH) / 2 : below ? r.y + r.h + GAP : above ? r.y - GAP - cardH : Math.max(12, (innerHeight - cardH) / 2)
  const left = Math.min(Math.max(12, r ? r.x + r.w / 2 - W / 2 : (innerWidth - W) / 2), innerWidth - W - 12)
  const single = list.length === 1
  return (
    <div className="tm-tour" role="dialog" aria-modal="true" aria-label={t('Guided tour', '功能導覽')}>
      <div className="tm-tour-block" />
      {r ? <div className="tm-tour-hole" style={{ left: r.x, top: r.y, width: r.w, height: r.h }} /> : <div className="tm-tour-dim" />}
      <div ref={card} className="tm-tour-card" style={{ left, top, width: W }}>
        {!single && <span className="tm-tour-count">{i + 1} / {list.length}</span>}
        <p>{step.text}</p>
        <span className="tm-tour-btns">
          {!single && (
            <button className="tm-quiet" onClick={() => end('skip')}>
              {t('Skip the tour', '跳過導覽')}
            </button>
          )}
          <button className="solid" autoFocus onClick={next}>
            {single ? t('Got it', '知道了') : i + 1 < list.length ? t('Next', '下一步') : t('Start', '開始')}
          </button>
        </span>
      </div>
    </div>
  )
}
