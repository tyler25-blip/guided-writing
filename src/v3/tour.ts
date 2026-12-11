// The guided tour's parts and what each step lights and says (Tour.tsx draws them); which parts this device has seen.
import { t } from './lang.ts'

export type TourId = 'A' | 'B' | 'C1' | 'C2' | 'C3'
export type TourStep = { at: () => Element[]; text: string }

const SEEN = 'tm-tour-seen'
export const seenTours = (): TourId[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN) ?? '[]')
  } catch {
    return []
  }
}
export const markSeen = (id: TourId) => localStorage.setItem(SEEN, JSON.stringify([...new Set([...seenTours(), id])]))

// --- the parts -------------------------------------------------------------------------------
const q = (sel: string) => () => {
  const e = document.querySelector(sel)
  return e ? [e] : []
}
// the story line: the "what happened" cards on the main row (the row most of them share), not one that hangs below it
const spine = () => {
  const els = [...document.querySelectorAll('.tm-card.is-A:not(.ghost)')]
  const mid = (e: Element) => ((r) => r.top + r.height / 2)(e.getBoundingClientRect())
  const ys = els.map(mid).sort((a, b) => a - b)
  const row = ys[Math.floor(ys.length / 2)]
  return els.filter((e) => Math.abs(mid(e) - row) < 40)
}
const cardEl = (id?: string) => () => {
  const e = id && document.querySelector(`[data-card="${id}"]`)
  return e ? [e] : []
}

export function tourSteps(id: TourId, name: string, ids: { voice?: string; voices?: [string, string]; conclusion?: string } = {}): TourStep[] {
  if (id === 'A')
    return [
      { at: q('#tm-draft'), text: t("Start with a few sentences about what's on your mind tonight. The AI asks one question at a time to help you lay it out.", '先用幾句話說說今晚卡在心裡的事。AI 一次只問你一題，幫你把它慢慢攤開。') },
      { at: q('.tm-keybtn'), text: t("Paste your AI key here first so the AI can answer you. The key stays on this device and is never sent to the research team.", '先在這裡貼上你的 AI 金鑰，AI 才能回覆你。金鑰只存在這台裝置上，不會傳給研究團隊。') },
      { at: q('.tm-share.on'), text: t(`You're taking part as “${name}”. Click here any time to stop sharing.`, `你正以「${name}」參與研究。想停止分享，隨時點這裡。`) },
      { at: q('.tm-lang'), text: t("Switch the interface and the AI's language here.", '介面和 AI 的回覆語言都可以在這裡切換。') },
    ]
  if (id === 'B')
    return [
      { at: spine, text: t('What you said is cut into cards, in the order it happened. Every word on a card is yours.', '你說過的話被剪成一張張卡片，按發生順序排成一條線。卡片上的字都是你的原話。') },
      { at: q('.tm-card:not(.ghost) .tm-kind:not(:disabled)'), text: t('The tag says what a card is: what happened, a thought, a feeling, another way to see it, a next step. Click it to change it.', '標籤說明這張卡是什麼：發生了什麼、念頭、感受、另一種看法、下一步。點標籤可以改。') },
      { at: q('.tm-card.is-B:not(.ghost), .tm-card.is-C:not(.ghost)'), text: t('Drag a card to move it. Drag from a dot on its edge to another card to connect them.', '拖動卡片可以移動；從邊緣的圓點拉一條線到另一張卡，可以把它們連起來。') },
      { at: q('[data-tour="invite"]'), text: t('Want another view? Invite a thinker to leave a comment beside one of your cards.', '想聽聽不同的看法時，按這裡，請一位思想家在你的一張卡片旁留言。') },
      // the side comments, on the sample map's three comment cards (a real map has none yet when the tour runs)
      { at: cardEl(ids.voice), text: t('A comment arrives as a draft. Keep it if it helps, discard it if not.', '留言會先以草稿出現。有幫助就按「留下」，不需要就「丟棄」。') },
      { at: cardEl(ids.voice), text: t('To talk back, click “Challenge”, then an empty spot, and write what you think: the voice replies with one point it agrees with and one it sees differently.', '想回應他，按「辯論」再點空白處，寫下你的想法，他會回你一點同意、一點不同。') },
      { at: () => [...cardEl(ids.voices?.[0])(), ...cardEl(ids.voices?.[1])()], text: t('Or click “Challenge” on one comment, then on another comment on the same thought: the two voices talk it over and leave a conclusion. Click the points you want to keep, then “Keep”.', '也可以按一張留言的「辯論」，再點同一個念頭上的另一張留言，兩位會討論一次並留下結論。點選想留下的論點，再按「留下」。') },
      { at: q('[data-tour="enough"]'), text: t("When it feels like enough, click here to see tonight's summary.", '覺得夠了就按這裡，會看到今晚的總結。') },
      // after the session ended there is no "enough" button, only Summary: one of the two is on the screen
      { at: q('[data-tour="summary"]'), text: t("Tonight's summary is here whenever you want to see it again. You can keep working on the map.", '想再看今晚的總結，隨時按這裡。地圖還可以繼續整理。') },
    ]
  if (id === 'C1')
    return [{ at: cardEl(ids.voice), text: t('Keep it if it helps, discard it if not. To talk back, click “Challenge”, then an empty spot, and write what you think: the voice replies with one point it agrees with and one it sees differently.', '喜歡就按「留下」，不需要就「丟棄」。想和他對話，按「辯論」再點空白處，寫下你的想法，他會回你一點同意、一點不同。') }]
  if (id === 'C2') {
    const [a, b] = ids.voices ?? []
    return [{ at: () => [...cardEl(a)(), ...cardEl(b)()], text: t('Click “Challenge” on one voice’s card, then click the other: the two talk it over about your thought. Or click an empty spot instead, and write back to that voice yourself.', '按一張留言卡的「辯論」，再點另一張留言卡，兩位角色會針對你的念頭討論一次。也可以改點空白處，寫下你的想法，直接和那位角色對話。') }]
  }
  return [{ at: cardEl(ids.conclusion), text: t('Click the points you want to keep, then “Keep”. If you pick none, all of them stay.', '點選你想留下的那幾點，再按「留下」。沒選的話，全部留下。') }]
}
