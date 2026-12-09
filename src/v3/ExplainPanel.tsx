import { useState } from 'react'
import { t } from './lang.ts'
import type { Kind } from './place.ts'
import type { Why } from './walk.ts'

const LABELS: { k: Kind; text: string; tag: string }[] = [
  { k: 'A', text: 'A', tag: t('What happened', '發生了什麼') },
  { k: 'B', text: 'B', tag: t('Thought', '念頭') },
  { k: 'C', text: 'C', tag: t('Felt', '感受') },
  { k: 'DE', text: 'DE', tag: t('Another way', '另一種看法') },
  { k: 'NEXT', text: t('Next step', '下一步'), tag: t('Next step', '下一步') },
]

// The demo presenter's explanation: always on screen, follows the current step, never blocks anything.
// `current` is the step on screen (key changes with every reply / map step); when a step has no text, the last one stays.
export function ExplainPanel({ collected, current }: { collected: Set<Kind>; current: { key: string; why: Why } | null }) {
  const [last, setLast] = useState(current)
  if (current && current.key !== last?.key) setLast(current) // adjusting state while rendering: keeps the previous text when a step has none
  const why = current ?? last
  return (
    <aside className="tm-xp" aria-label={t("Demo explanation", "示範說明")}>
      <span className="tm-xp-tab">{t("Demo explanation only", "僅供示範說明")}</span>
      <ol className="tm-xp-labels" aria-label={t("Collected so far", "目前收集到的")}>
        {LABELS.map((l) => (
          <li key={l.k} className={`k-${l.k}${collected.has(l.k) ? ' on' : ''}`} title={l.tag}>
            <b>{l.text}</b>
            {l.k === 'NEXT' ? '' : l.tag}
          </li>
        ))}
      </ol>
      {why ? (
        <div className="tm-xp-body" aria-live="polite">
          <span className="tm-tag">{t("What just happened", "剛剛發生了什麼")}</span>
          <p>{why.why.what}</p>
          <span className="tm-tag">{t("Mechanism", "機制")}</span>
          <p>{why.why.mech}</p>
          <span className="tm-tag">{t("What the AI did, and didn’t", "AI 做了什麼、沒做什麼")}</span>
          <p>{why.why.ai}</p>
        </div>
      ) : (
        <p className="tm-xp-empty">{t("Send a message and this panel will explain what the program just did.", "送出一則訊息，這個面板會說明程式剛剛做了什麼。")}</p>
      )}
    </aside>
  )
}
