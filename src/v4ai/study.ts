// The user test of v4 (/v4/test → /v4/report): consent, sending a map (what goes in it: saved.ts), and the tour's parts.
// Same backend as v3 (worker/): with consent, each map is uploaded about 2 s after a change, under the nickname they chose.
import { removeAll, upload, V4_ID, type Consent } from '../v3/cloud.ts'
import type { TourStep } from '../v3/tour.ts'
import { t } from '../v3/lang.ts'
import type { Saved } from './saved.ts'

export const newSid = () => V4_ID + crypto.randomUUID()

// --- consent (its own, not v3's: what is shared is not the same) --------------------------------
const CONSENT = 'thought-map-v4-consent'
export const getConsent = (): Consent | null => {
  try {
    const c = JSON.parse(localStorage.getItem(CONSENT) ?? 'null')
    return c && typeof c.name === 'string' && Array.isArray(c.sids) ? c : null
  } catch {
    return null
  }
}
export const saveConsent = (c: Consent) => {
  try {
    localStorage.setItem(CONSENT, JSON.stringify(c))
  } catch {
    /* private window: this visit only */
  }
}

let stopped = false // while sharing is being stopped nothing new may go out, or it would come back after the delete
let last: Promise<unknown> = Promise.resolve()
export const send = (sid: string, name: string, s: Saved) => {
  if (!stopped) last = last.then(() => (stopped ? null : upload(sid, name, s)))
}
export async function stopSharing(sids: string[]) {
  stopped = true
  await last
  const ok = await removeAll(sids)
  if (!ok) stopped = false
  return ok
}
export const startSharing = () => void (stopped = false)

// --- the tour --------------------------------------------------------------------------------
export type StudyTour = 'start' | 'map' | 'friend'
const SEEN = 'thought-map-v4-tour-seen'
export const seenTours = (): StudyTour[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '[]')
  } catch {
    return []
  }
}
export const markSeen = (id: StudyTour) => {
  try {
    localStorage.setItem(SEEN, JSON.stringify([...new Set([...seenTours(), id])]))
  } catch {
    /* private window: shown again next time */
  }
}
const at = (sel: string) => () => {
  const e = document.querySelector(sel)
  return e ? [e] : []
}
export function tourSteps(id: StudyTour, name: string): TourStep[] {
  if (id === 'start')
    return [
      { at: at('.v4-composer'), text: t('Start with a few sentences about something on your mind lately. The AI listens first, then asks what you hope to get out of today.', '先用幾句話說說最近放在心上的事。AI 會先聽你說，再問你今天聊完想得到什麼。') },
      { at: () => [...document.querySelectorAll('.v4-empty h2, .v4-empty p')], text: t('When something is worth keeping, the AI asks if you want it as a card. It only appears here when you press “Yes”.', '聊到值得留下的地方，AI 會問你要不要做成卡片。你按「好」，卡片才會出現在這裡。') },
      { at: at('[data-tour="invite"]'), text: t('Want to see it another way? Meet the six characters here. Add one as a friend to talk with them on their own.', '想換個角度看時，按這裡認識六位角色。加為好友後，就能單獨跟他聊。') },
      { at: at('[data-tour="share"].is-on'), text: t(`You're taking part as “${name}”. Click here any time to stop sharing.`, `你正以「${name}」參與研究。想停止分享，隨時按這裡。`) },
      { at: at('[data-tour="lang"]'), text: t("Switch the interface and the AI's language here.", '介面和 AI 的回覆語言都可以在這裡切換。') },
    ]
  if (id === 'map')
    return [
      { at: at('.ai-card'), text: t('Here is the card you said yes to. Drag it to move it. If something on it is off, just tell the AI on the left.', '這是你同意放上來的卡片，拖動就能移動。內容不對的話，直接在左邊跟 AI 說。') },
      { at: at('.v4-zoom'), text: t('Zoom in and out here. “Fit” brings every card into view.', '在這裡放大縮小。按「全覽」可以看到所有卡片。') },
    ]
  return [{ at: at('.ai-card'), text: t('Click a card on the map to talk with them about that card.', '點地圖上的一張卡片，就能跟他聊那張卡片。') }]
}
