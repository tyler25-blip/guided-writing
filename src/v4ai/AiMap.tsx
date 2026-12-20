// The /v4/ai map: src/v4/Map.tsx (same board, scroll, pinch and zoom buttons) with the cards and their lines inside.
import { useEffect, useRef, type Dispatch, type PointerEvent, type ReactNode, type SetStateAction } from 'react'
import { fitView, zoomAt, type View } from '../v3/place.ts'
import { KIND_NAME, type Card } from '../../sandbox/brain-v4.ts'
import { boxes, layout, RANK, W, type Placed } from './layout.ts'


// a line from one card to the next: up or down inside a column, sideways between columns
function line(a: Placed, b: Placed, all: Placed[]) {
  if (a.x === b.x) {
    const down = b.y > a.y
    const [lo, hi] = down ? [a.y + a.h, b.y] : [b.y + b.h, a.y]
    // another card sits between them in the column: go round it on the right instead of through it
    if (all.some((c) => c !== a && c !== b && c.x === a.x && c.y < hi && c.y + c.h > lo)) {
      const x1 = a.x + W
      const x2 = x1 + 36
      const [y1, y2] = [a.y + a.h / 2, b.y + b.h / 2]
      return { d: `M${x1},${y1} L${x2 - 12},${y1} Q${x2},${y1} ${x2},${y1 + (y2 > y1 ? 12 : -12)} L${x2},${y2 + (y2 > y1 ? -12 : 12)} Q${x2},${y2} ${x2 - 12},${y2} L${x1},${y2}`, mx: x2, my: (y1 + y2) / 2 }
    }
    const x = a.x + W / 2
    return { d: down ? `M${x},${a.y + a.h} L${x},${b.y}` : `M${x},${a.y} L${x},${b.y + b.h}`, mx: x, my: down ? (a.y + a.h + b.y) / 2 : (a.y + b.y + b.h) / 2 }
  }
  const right = b.x > a.x
  const [x1, y1] = [right ? a.x + W : a.x, a.y + a.h / 2]
  const [x2, y2] = [right ? b.x : b.x + W, b.y + b.h / 2]
  const mx = (x1 + x2) / 2
  return { d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`, mx, my: (y1 + y2) / 2 }
}

export function AiMap({ view, setView, cards, onPick, left, right }: { view: View; setView: Dispatch<SetStateAction<View>>; cards: Card[]; onPick?: (c: Card) => void; left: ReactNode; right: ReactNode }) {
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

  const placed = layout(cards)
  const byId = new Map(placed.map((c) => [c.id, c]))
  const links = placed.flatMap((c) =>
    c.links_to.flatMap((id) => {
      const d = byId.get(id)
      if (!d) return []
      return RANK[c.kind] < RANK[d.kind] ? [{ a: c, b: d }] : [{ a: d, b: c }]
    }),
  )
  return (
    <main className="v4-map" ref={board} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <i className="v4-glow is-sky" />
      <i className="v4-glow is-lime" />
      <div className="v4-layer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg className="ai-lines" aria-hidden="true">
          <defs>
            <marker id="ai-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="#8a94a3" />
            </marker>
          </defs>
          {links.map(({ a, b }) => {
            const l = line(a, b, placed)
            const so = a.kind === 'event' && b.kind === 'thought'
            return (
              <g key={a.id + b.id}>
                <path d={l.d} markerEnd="url(#ai-arrow)" />
                {so && (
                  <text x={l.mx + 8} y={l.my + 4}>
                    所以我覺得
                  </text>
                )}
              </g>
            )
          })}
        </svg>
        {placed.map((c) => {
          const body = (
            <>
              {c.focus && <span className="ai-focus">現在在看的</span>}
              <small>{c.by ? `${KIND_NAME[c.kind]} · ${c.by} 陪你想的` : KIND_NAME[c.kind]}</small>
              <p>{c.text}</p>
            </>
          )
          const cls = `ai-card is-${c.kind}${c.focus ? ' is-focus' : ''}`
          const style = { left: c.x, top: c.y, width: W, minHeight: c.h - 8 }
          // in a character's chat, a card is a button: click it to talk about it
          return onPick ? (
            <button key={c.id} className={`${cls} is-pickable`} style={style} onClick={() => onPick(c)} title="點一下，跟角色聊這張卡片">
              {body}
            </button>
          ) : (
            <article key={c.id} className={cls} style={style}>
              {body}
            </article>
          )
        })}
      </div>
      {!cards.length && (
        <div className="v4-empty">
          <h2>你說的話，會在這裡慢慢長成一張地圖</h2>
          <p>
            你說好，才會放上卡片。
            <br />
            哪裡不對，直接在左邊說。
          </p>
        </div>
      )}
      <div className="v4-maptop">{left}</div>
      <div className="v4-maptop is-right">{right}</div>
      <div className="v4-zoom" role="group" aria-label="縮放">
        <button onClick={() => zoomTo((z) => z / 1.25)} aria-label="縮小">−</button>
        <button className="v4-pct" onClick={() => zoomTo(() => 1)}>{Math.round(view.z * 100)}%</button>
        <button onClick={() => zoomTo((z) => z * 1.25)} aria-label="放大">+</button>
        <button onClick={fit}>全覽</button>
      </div>
    </main>
  )
}
