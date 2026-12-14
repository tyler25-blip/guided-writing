// The ring at the bottom right of the chat's input, with one short line next to it. A click opens what has come up so far (Nicole 2026-12-13).
// The line says the same thing the AI is asking, so the person never has two questions to answer (the words are Nicole's, 2026-12-14).
import { useEffect, useRef, useState } from 'react'
import { act } from './acts.ts'
import { t } from './lang.ts'
import { EVENTS, progressOf, type Cue } from './progress.ts'

// each line names the one thing the AI's last reply is asking for, as something they can add; one row on a computer, at most two on a phone
// no line for 'word': the words to pick from are already on screen
const CUE: Record<Exclude<Cue, 'word'>, string> = {
  A: t('More details, or something else that happened', '可以再多說說事件的細節，或其他發生的事'),
  B: t('More of what you think about this', '還可以多說說你針對這件事產生的想法'),
  meaning: t('More of what this word means to you', '還可以多說說這個詞對你代表的意義'),
  C: t('How it felt at the time', '還可以說說當時的感受'),
  evidence: t('Is there anything that doesn’t fit this thought?', '有沒有其他和這個想法不符合的推論或事實呢'),
  DE: t('Could this be seen from another angle?', '這件事能不能從另一個角度去理解呢'),
  NEXT: t('One small thing you can do', '還可以說說做得到的小事'),
  none: t('Add anything you like', '還想補充的都可以說'),
}

function Ring({ size, width, value }: { size: number; width: number; value: number }) {
  const r = (size - width) / 2
  const round = 2 * Math.PI * r
  return (
    <svg className="tm-prog-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" strokeWidth={width} aria-hidden="true">
      <circle className="tm-prog-track" cx={size / 2} cy={size / 2} r={r} />
      {value > 0 && <circle className="tm-prog-arc" cx={size / 2} cy={size / 2} r={r} strokeDasharray={`${round * value} ${round}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
      {value >= 1 && <path className="tm-prog-tick" d={`M${size * 0.31} ${size * 0.52}l${size * 0.13} ${size * 0.13}l${size * 0.25} ${-size * 0.27}`} strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

export function ChatProgress({ msgs }: { msgs: Parameters<typeof progressOf>[0] }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  // a click anywhere else, or Escape, closes the list
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  const { parts, told, pct, cue, late } = progressOf(msgs)
  // all five from the start, so they know what a whole map is made of (Nicole 2026-12-14)
  const rows: [string, number][] = [
    [t('What happened', '發生了什麼') + (told > 0 && told < EVENTS ? ` ${told}/${EVENTS}` : ''), parts.events],
    [t('Thoughts', '念頭'), parts.thought],
    [t('Feelings', '感受'), parts.feeling],
    [t('Another way to see it', '另一種看法'), parts.view],
    [t('Next step', '下一步'), parts.step],
  ]
  return (
    <div className="tm-prog" ref={box}>
      <button
        className="tm-prog-line"
        aria-expanded={open}
        onClick={() => {
          if (!open) act('progress', `opened at ${Math.round(pct * 100)}%`)
          setOpen(!open)
        }}
      >
        <span aria-live="polite">{late && cue !== 'word' && CUE[cue]}</span>
        <span role="progressbar" aria-label={t('How far the chat has come', '對話進度')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct * 100)}>
          <Ring size={20} width={3} value={pct} />
        </span>
      </button>
      {open && (
        <ul className="tm-prog-more">
          {rows.map(([name, v]) => (
            <li key={name}>
              <Ring size={16} width={2} value={v} />
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
