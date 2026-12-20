// The overview: four friend places on top (they stay put), everyone else below. A click opens someone's page.
// Press and hold a person to start moving, like the apps on an iPhone: drag to change the order, or onto someone to swap.
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react'
import { t } from '../v3/lang.ts'
import { drop, MAX_FRIENDS } from './friends.ts'
import { Face, Name } from './parts.tsx'
import { PEOPLE, person } from './people.ts'

const HOLD = 450 // ms before moving starts
const SLIP = 8 // px the pointer may wander while holding; more is a scroll

type Over = { slot: number } | { person: string } | null
type Drag = { id: string; x: number; y: number; over: Over }

const same = (a: Over, b: Over) => JSON.stringify(a) === JSON.stringify(b)
function under(x: number, y: number): Over {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot],[data-person]')
  if (!el) return null
  return el.dataset.slot !== undefined ? { slot: Number(el.dataset.slot) } : { person: el.dataset.person! }
}

export function Invite({ friends, onFriends, onOpen }: { friends: string[]; onFriends: (f: string[]) => void; onOpen: (id: string) => void }) {
  const [moving, setMoving] = useState(false)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [said, setSaid] = useState('')
  const dragged = useRef(false) // this press was a hold or a drag: the click that follows it does nothing
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])
  useEffect(() => {
    if (!moving) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setMoving(false)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [moving])

  const press = (e: RPointer, id: string) => {
    if (e.button !== 0) return
    stop.current?.()
    const from = { x: e.clientX, y: e.clientY }
    const pointer = e.pointerId
    let held = false
    let at = from
    const lift = () => {
      held = true
      dragged.current = true
      setMoving(true)
      setDrag({ id, ...at, over: null })
    }
    const timer = moving ? 0 : window.setTimeout(lift, HOLD)
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return
      at = { x: ev.clientX, y: ev.clientY }
      const far = Math.hypot(at.x - from.x, at.y - from.y)
      if (!held) {
        if (moving && far > 4) lift()
        else if (!moving && far > SLIP) return end()
        else return
      }
      const over = under(at.x, at.y)
      setDrag({ id, ...at, over })
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return
      if (held) {
        const next = drop(friends, id, under(ev.clientX, ev.clientY))
        if (next.join() !== friends.join()) {
          onFriends(next)
          setSaid(t(`Your friends: ${next.map((f) => person(f)!.name).join(', ')}`, `你的好友：${next.map((f) => person(f)!.name).join('、')}`))
        }
      }
      end()
    }
    const hold = (ev: TouchEvent) => held && ev.preventDefault() // the list must not scroll under a dragged person
    const end = () => {
      clearTimeout(timer)
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', end)
      removeEventListener('touchmove', hold)
      stop.current = null
      setDrag(null)
    }
    stop.current = end
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', end)
    addEventListener('touchmove', hold, { passive: false })
  }
  const item = (id: string) => ({
    onPointerDown: (e: RPointer) => press(e, id),
    onClick: () => !moving && !dragged.current && onOpen(id),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(), // a long touch is ours
  })

  // a place lights up only when letting go there would change something
  const over = drag && drop(friends, drag.id, drag.over).join() !== friends.join() ? drag.over : null
  const mark = (id: string, o: Over) => `${drag?.id === id ? ' is-lifted' : ''}${over && same(over, o) ? ' is-over' : ''}`
  const others = PEOPLE.filter((p) => !friends.includes(p.id))
  const held = drag && person(drag.id)

  return (
    <div
      className={`v4-invite${moving ? ' is-moving' : ''}${drag ? ' is-dragging' : ''}`}
      onPointerDownCapture={() => (dragged.current = false)}
      onClick={(e) => moving && !dragged.current && !(e.target as Element).closest('button') && setMoving(false)}
    >
      <div className="v4-head">
        <h1>{moving ? t('Move or swap friends', '移動或交換好友') : t('Invite people to see it another way', '邀請他們陪你換個角度看')}</h1> {/* short while moving, so nothing jumps under the pointer */}
        {moving && <button className="v4-btn" onClick={() => setMoving(false)}>{t('Done', '完成')}</button>}
      </div>

      <section aria-label={t('Your friends', '你的好友')}>
        <h3>
          {t('Your friends', '你的好友')} {friends.length}/{MAX_FRIENDS}
          <small>{moving ? t('Drag onto someone to swap', '拖到另一位身上，就能交換') : t('Press and hold to move', '長按可以移動')}</small>
        </h3>
        <div className="v4-slots">
          {Array.from({ length: MAX_FRIENDS }, (_, i) => {
            const p = person(friends[i] ?? '')
            if (!p) return <div key={i} data-slot={i} className={`v4-slot is-empty${over && same(over, { slot: i }) ? ' is-over' : ''}`}>{t('Empty', '空位')}</div>
            return (
              <button key={p.id} data-slot={i} className={`v4-slot${mark(p.id, { slot: i })}`} {...item(p.id)}>
                <Face p={p} size={54} />
                <b>{p.name}</b>
              </button>
            )
          })}
        </div>
      </section>

      <h3>{t('Everyone else', '其他角色')}</h3>
      <div className="v4-others">
        {others.map((p) => (
          <button key={p.id} data-person={p.id} className={`v4-mini v4-glass${mark(p.id, { person: p.id })}`} {...item(p.id)}>
            <Face p={p} size={75} />
            <span>
              <Name text={p.name} max={172} />
              <small>{p.tagline ?? <span className="v4-later">{t('Introduction to come', '一句話介紹待補')}</span>}</small>
            </span>
          </button>
        ))}
      </div>

      {drag && held && (
        <div className="v4-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <Face p={held} size={54} />
          <b>{held.name}</b>
        </div>
      )}
      <p className="v4-sr" role="status">{said}</p>
    </div>
  )
}
