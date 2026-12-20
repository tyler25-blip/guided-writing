// The map: an empty board for now. Two-finger scroll or dragging moves it, pinch (or ⌘/Ctrl + scroll) zooms, the numbers are bottom right as in v3.
// Cards will go inside .v4-layer, in canvas coordinates.
import { useEffect, useRef, type Dispatch, type PointerEvent, type ReactNode, type SetStateAction } from 'react'
import { t } from '../v3/lang.ts'
import { fitView, zoomAt, type View } from '../v3/place.ts'

export function Map({ view, setView, left, right }: { view: View; setView: Dispatch<SetStateAction<View>>; left: ReactNode; right: ReactNode }) {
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
  return (
    <main className="v4-map" ref={board} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <i className="v4-glow is-sky" />
      <i className="v4-glow is-lime" />
      <div className="v4-layer" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <div className="v4-empty">
          <h2>{t('What you share will grow into a map here', '你說的話，會在這裡慢慢長成一張地圖')}</h2>
          <p>
            {t('A card only goes up when you say yes.', '你說好，才會放上卡片。')}
            <br />
            {t('If something is off, just say so on the left.', '哪裡不對，直接在左邊說。')}
          </p>
        </div>
      </div>
      <div className="v4-maptop">{left}</div>
      <div className="v4-maptop is-right">{right}</div>
      <div className="v4-zoom" role="group" aria-label={t('Zoom', '縮放')}>
        <button onClick={() => zoomTo((z) => z / 1.25)} aria-label={t('Zoom out', '縮小')}>−</button>
        <button className="v4-pct" onClick={() => zoomTo(() => 1)} aria-label={t(`Zoom ${Math.round(view.z * 100)}%. Back to 100%`, `縮放 ${Math.round(view.z * 100)}%。回到 100%`)}>{Math.round(view.z * 100)}%</button>
        <button onClick={() => zoomTo((z) => z * 1.25)} aria-label={t('Zoom in', '放大')}>+</button>
        <button onClick={() => setView(fitView([], 0, 0))}>{t('Fit', '全覽')}</button>
      </div>
    </main>
  )
}
