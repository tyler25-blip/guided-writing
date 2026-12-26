// The /v4/ai map: src/v4/Map.tsx (same board, scroll, pinch and zoom buttons) with the cards and their lines inside.
import { useEffect, useRef, useState, type Dispatch, type PointerEvent, type ReactNode, type SetStateAction } from 'react'
import { fitView, zoomAt, type View } from '../v3/place.ts'
import { t } from '../v3/lang.ts'
import { type Card, type Loop } from '../../sandbox/brain-v4.ts'
import { KIND } from './kinds.ts'
import { boxes, edges, layout, timeline, W, type Placed } from './layout.ts'

type Box = { x: number; y: number; h: number }
const R = 10 // corner radius

// subway style: leave the card straight, turn early, run across, then go straight into the next card
function route(a: Box, b: Box) {
  const [ax, bx] = [a.x + W / 2, b.x + W / 2]
  if (b.y + b.h < a.y - 8 || b.y > a.y + a.h + 8) {
    const upward = b.y < a.y
    const [y1, y2] = upward ? [a.y, b.y + b.h] : [a.y + a.h, b.y]
    const turn = y1 + (upward ? -1 : 1) * Math.min(24, Math.abs(y2 - y1) / 2)
    const dx = bx - ax
    if (Math.abs(dx) < 1) return { d: `M${ax},${y1} L${bx},${y2}`, lx: bx, ly: (turn + y2) / 2 }
    const r = Math.min(R, Math.abs(dx) / 2, Math.abs(turn - y1), Math.abs(y2 - turn))
    const sy = upward ? -1 : 1
    const sx = Math.sign(dx)
    return {
      d: `M${ax},${y1} L${ax},${turn - sy * r} Q${ax},${turn} ${ax + sx * r},${turn} L${bx - sx * r},${turn} Q${bx},${turn} ${bx},${turn + sy * r} L${bx},${y2}`,
      lx: bx,
      ly: (turn + y2) / 2,
    }
  }
  // side by side: edge to edge, with one step if they are not level
  const right = b.x > a.x
  const [x1, x2] = right ? [a.x + W, b.x] : [a.x, b.x + W]
  const [y1, y2] = [a.y + a.h / 2, b.y + b.h / 2]
  const mx = (x1 + x2) / 2
  if (Math.abs(y2 - y1) < 1) return { d: `M${x1},${y1} L${x2},${y2}`, lx: mx, ly: y1 - 6 }
  const r = Math.min(R, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2)
  const sx = right ? 1 : -1
  const sy = Math.sign(y2 - y1)
  return { d: `M${x1},${y1} L${mx - sx * r},${y1} Q${mx},${y1} ${mx},${y1 + sy * r} L${mx},${y2 - sy * r} Q${mx},${y2} ${mx + sx * r},${y2} L${x2},${y2}`, lx: mx, ly: (y1 + y2) / 2 }
}

// a loop: an arc that leaves one card and comes back into the other, bulging away from the timeline
function arc(a: Box, b: Box) {
  const [ac, bc] = [a.x + W / 2, b.x + W / 2]
  if (Math.abs(ac - bc) < W) {
    // one above the other: round the right side
    const x = Math.max(a.x, b.x) + W
    const [y1, y2] = [a.y + a.h / 2, b.y + b.h / 2]
    const out = x + 70
    return { d: `M${x},${y1} C${out},${y1} ${out},${y2} ${x},${y2}`, lx: x + 58, ly: (y1 + y2) / 2, anchor: 'start' as const }
  }
  // side by side: over the top
  const top = Math.min(a.y, b.y)
  const peak = top - 70
  return { d: `M${ac},${a.y} C${ac},${peak} ${bc},${peak} ${bc},${b.y}`, lx: (ac + bc) / 2, ly: peak + 8, anchor: 'middle' as const }
}

export function AiMap({ view, setView, cards, loops, onMove, onPick, left, right, locked }: { view: View; setView: Dispatch<SetStateAction<View>>; cards: Card[]; loops: Loop[]; onMove: (id: string, pos: { x: number; y: number }) => void; onPick?: (c: Card) => void; left: ReactNode; right: ReactNode; locked?: boolean }) {
  const board = useRef<HTMLElement>(null)
  useEffect(() => {
    const el = board.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) setView((v) => zoomAt(v, v.z * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top))
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [setView])

  const held = useRef<{ x: number; y: number } | null>(null)
  const down = (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return
    held.current = { x: e.clientX, y: e.clientY }
    board.current!.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const from = held.current
    if (!from) return
    held.current = { x: e.clientX, y: e.clientY }
    setView((v) => ({ ...v, x: v.x + e.clientX - from.x, y: v.y + e.clientY - from.y }))
  }
  const up = () => (held.current = null)
  const zoomTo = (z: (now: number) => number) => setView((v) => zoomAt(v, z(v.z), board.current!.clientWidth / 2, board.current!.clientHeight / 2))
  const fit = () => setView(fitView(boxes(cards), board.current!.clientWidth, board.current!.clientHeight, 80, 1))

  // dragging a card: it follows the pointer; on release it keeps that place. A press that hardly moves is a click.
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null)
  const grab = useRef<{ id: string; px: number; py: number; x: number; y: number; moved: boolean } | null>(null)
  const clicked = useRef(false)
  const press = (c: Placed) => (e: PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    grab.current = { id: c.id, px: e.clientX, py: e.clientY, x: c.x, y: c.y, moved: false }
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  }
  const pull = (e: PointerEvent) => {
    const g = grab.current
    if (!g) return
    const [dx, dy] = [(e.clientX - g.px) / view.z, (e.clientY - g.py) / view.z]
    if (!g.moved && Math.hypot(dx, dy) * view.z < 4) return
    g.moved = true
    setDrag({ id: g.id, x: Math.round(g.x + dx), y: Math.round(g.y + dy) })
  }
  const drop = (c: Placed) => () => {
    const g = grab.current
    grab.current = null
    if (g?.moved && drag) onMove(c.id, { x: drag.x, y: drag.y })
    else clicked.current = true
    setDrag(null)
  }

  const placed = layout(cards).map((c) => (drag?.id === c.id ? { ...c, x: drag.x, y: drag.y } : c))
  const byId = new Map(placed.map((c) => [c.id, c]))
  const spine = timeline(cards).map((c) => byId.get(c.id)!).filter(Boolean)
  const links = edges(cards).flatMap(({ from, to }) => {
    const [a, b] = [byId.get(from), byId.get(to)]
    return a && b ? [{ a, b, main: b.parent === a.id }] : []
  })
  const looped = loops.flatMap((l) => {
    const [a, b] = [byId.get(l.from), byId.get(l.to)]
    return a && b ? [{ l, a, b }] : []
  })
  return (
    <main className="v4-map" ref={board} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <i className="v4-glow is-sky" />
      <i className="v4-glow is-lime" />
      <div className="v4-layer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg className="ai-lines" aria-hidden="true">
          <defs>
            {['main', 'side'].map((k) => (
              <marker key={k} id={`ai-arrow-${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M1,1 L8.5,5 L1,9" className={`is-${k}`} />
              </marker>
            ))}
          </defs>
          {spine.slice(1).map((b, i) => (
            <path key={'t' + b.id} className="is-main" d={route(spine[i], b).d} markerEnd="url(#ai-arrow-main)" />
          ))}
          {links.map(({ a, b, main }) => {
            const l = route(a, b)
            return (
              <g key={a.id + b.id}>
                <path className={main ? 'is-main' : 'is-side'} d={l.d} markerEnd={`url(#ai-arrow-${main ? 'main' : 'side'})`} />
                {a.kind === 'event' && b.kind === 'thought' && (
                  <text x={l.lx + 8} y={l.ly + 4}>
                    {t('so I think', '所以我覺得')}
                  </text>
                )}
              </g>
            )
          })}
          {looped.map(({ l, a, b }) => {
            const r = arc(a, b)
            return (
              <g key={l.id}>
                <path className="is-loop" d={r.d} markerEnd="url(#ai-arrow-main)" />
                <text className="is-loop" x={r.lx} y={r.ly} textAnchor={r.anchor}>
                  {t('Loop: ', '循環：')}
                  {l.text}
                </text>
              </g>
            )
          })}
        </svg>
        {placed.map((c) => {
          const tag = c.by ? t(`${KIND[c.kind]} · with ${c.by}`, `${KIND[c.kind]} · ${c.by} 陪你想的`) : KIND[c.kind]
          const cls = `ai-card is-${c.kind}${c.focus ? ' is-focus' : ''}${drag?.id === c.id ? ' is-dragging' : ''}${onPick ? ' is-pickable' : ''}`
          const handlers = { 'data-card': c.id, ...(locked ? {} : { onPointerDown: press(c), onPointerMove: pull, onPointerUp: drop(c), onPointerCancel: drop(c) }) }
          const style = { left: c.x, top: c.y, width: W, minHeight: c.h }
          const body = (
            <>
              <span className="ai-tags">
                <span className="ai-tag">{tag}</span>
                {c.focus && <span className="ai-tag is-focus">{t('Looking at now', '現在在看的')}</span>}
              </span>
              <p>{c.text}</p>
            </>
          )
          // in a character's chat, a card is also a button: click it to talk about it (a drag is not a click)
          return onPick ? (
            <button
              key={c.id}
              className={cls}
              style={style}
              {...handlers}
              onClick={() => {
                if (clicked.current || locked) onPick(c)
                clicked.current = false
              }}
              title={locked ? t('Click to see where in the chat it came from', '點一下，看它從哪句對話來') : t('Click to talk about this card; hold to drag', '點一下，跟角色聊這張卡片；按住可以拖')}
            >
              {body}
            </button>
          ) : (
            <article key={c.id} className={cls} style={style} {...handlers}>
              {body}
            </article>
          )
        })}
      </div>
      {!cards.length && (
        <div className="v4-empty">
          <h2>{t('What you share will grow into a map here', '你說的話，會在這裡慢慢長成一張地圖')}</h2>
          <p>
            {t('A card only goes up when you say yes.', '你說好，才會放上卡片。')}
            <br />
            {t('If something is off, just say so on the left.', '哪裡不對，直接在左邊說。')}
          </p>
        </div>
      )}
      <div className="v4-maptop">{left}</div>
      <div className="v4-maptop is-right">{right}</div>
      <div className="v4-zoom" role="group" aria-label={t('Zoom', '縮放')}>
        <button onClick={() => zoomTo((z) => z / 1.25)} aria-label={t('Zoom out', '縮小')}>−</button>
        <button className="v4-pct" onClick={() => zoomTo(() => 1)}>{Math.round(view.z * 100)}%</button>
        <button onClick={() => zoomTo((z) => z * 1.25)} aria-label={t('Zoom in', '放大')}>+</button>
        <button onClick={fit}>{t('Fit', '全覽')}</button>
      </div>
    </main>
  )
}
