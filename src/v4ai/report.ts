// What the back office works out from a saved map (Report.tsx shows it): the key figures, and one timeline of what they did.
import { t } from '../v3/lang.ts'
import type { Saved, SavedMsg } from './saved.ts'

export type Line = { at: number; text: string }
const all = (s: Saved): SavedMsg[] => [...s.msgs, ...Object.values(s.chats).flat()]
const typed = (m: SavedMsg) => m.who === 'you' && !m.note
const answered = (m: SavedMsg) => m.who === 'ai' && m.id !== 'hello' && !m.dbg?.error
// the moment a proposal was answered: the message right after it, which is the button they pressed
const pressed = (list: SavedMsg[], ok: (m: SavedMsg) => boolean) => {
  const i = list.findIndex(ok)
  return i < 0 ? undefined : list[i + 1]?.at
}
// from their first message, not from opening the page
export const startOf = (s: Saved) => Math.min(...all(s).filter((m) => m.who === 'you' && m.at).map((m) => m.at!))
const min = (ms?: number) => (ms === undefined || !Number.isFinite(ms) ? '–' : t(`${Math.round(ms / 6000) / 10} min`, `${Math.round(ms / 6000) / 10} 分`))

export function figures(s: Saved): [string, string][] {
  const t0 = startOf(s)
  const from = (at?: number) => min(at === undefined ? undefined : at - t0)
  const end = Math.max(...all(s).map((m) => m.at ?? 0))
  const cards = all(s).filter((m) => m.card && m.card.state !== 'open')
  const yes = cards.filter((m) => m.card!.state === 'yes').length
  return [
    [t('Length', '總時間'), min(end - t0)],
    [t('Their messages', '他寫了幾次'), String(all(s).filter(typed).length)],
    [t('AI replies', 'AI 回覆'), String(all(s).filter(answered).length)],
    [t('Cards accepted', '按「好」的卡片'), `${yes} / ${cards.length}`],
    [t('First card', '第一張卡片'), from(pressed(s.msgs, (m) => m.card?.state === 'yes'))],
    [t('Thought confirmed', '確認最困擾的念頭'), from(pressed(s.msgs, (m) => !!m.card?.focus && m.card.state === 'yes'))],
  ]
}

const TOUR: Record<string, string> = { start: t('opening', '開場'), map: t('map', '地圖'), friend: t('characters', '角色') }
/** One line per thing they did, oldest first. Moving cards is counted, not listed. */
export function lines(s: Saved, name: (id: string) => string): Line[] {
  const names = (d = '') => d.split(/(, | → )/).map((x) => (/^(, | → )$/.test(x) ? x : name(x))).join('')
  const say: Record<string, (d?: string) => string> = {
    consent: (d) => (d === 'share' ? t('Agreed to share', '同意分享') : t('Chose not to share', '選擇不分享')),
    sharing: (d) => (d === 'on' ? t('Started sharing', '開始分享') : t('Stopped sharing', '停止分享')),
    forget: () => t('Cleared what the AI remembers', '清除了 AI 記得的事'),
    lang: (d) => t(`Switched the language to ${d}`, `語言切換成${d === 'zh' ? '中文' : '英文'}`),
    'open-main': () => t('Went back to the main chat', '回到主聊天'),
    'open-invite': () => t('Opened the characters', '打開角色一覽'),
    'open-person': (d) => t(`Opened ${names(d)}’s page`, `打開 ${names(d)} 的介紹`),
    'open-friend': (d) => t(`Opened the chat with ${names(d)}`, `打開和 ${names(d)} 的聊天`),
    friend: (d) => t(`Added ${names(d)} as a friend`, `加 ${names(d)} 為好友`),
    swap: (d) => t(`Swapped friends: ${names(d)}`, `交換好友：${names(d)}`),
    friends: (d) => t(`Changed friends: ${names(d) || 'none'}`, `調整好友：${names(d) || '沒有'}`),
    tour: (d = '') => {
      const [id, ...rest] = d.split(' ')
      const how = rest.join(' ')
      return how === 'started' ? t(`Tour: ${TOUR[id] ?? id}, started`, `導覽「${TOUR[id] ?? id}」開始`) : how === 'done' ? t(`Tour: ${TOUR[id] ?? id}, finished`, `導覽「${TOUR[id] ?? id}」看完`) : t(`Tour: ${TOUR[id] ?? id}, ${how}`, `導覽「${TOUR[id] ?? id}」跳過（${how.replace('skipped at ', '第 ').replace(' of ', '／')} 步）`)
    },
  }
  const out: Line[] = []
  for (const a of s.acts) {
    if (a.e === 'move') {
      const prev = out.at(-1) as (Line & { moves?: number }) | undefined
      if (prev?.moves) Object.assign(prev, { moves: prev.moves + 1, text: t(`Moved cards ${prev.moves + 1} times`, `拖動卡片 ${prev.moves + 1} 次`) })
      else out.push({ at: a.at, text: t('Moved a card', '拖動卡片 1 次'), moves: 1 } as Line)
    } else out.push({ at: a.at, text: say[a.e]?.(a.d) ?? `${a.e}${a.d ? ` ${a.d}` : ''}` })
  }
  const talk = (list: SavedMsg[], who: string) =>
    list.forEach((m, i) => {
      if (m.who !== 'you' || !m.at) return
      const p = list[i - 1]
      const what = p?.card?.text ?? p?.loop?.text ?? ''
      out.push({ at: m.at, text: m.note ? t(`Pressed “${m.text}”: ${what}`, `按了「${m.text}」：${what}`) : t(`Wrote to ${who}`, `寫給${who}`) })
    })
  talk(s.msgs, t('the main AI', '主 AI'))
  for (const [id, list] of Object.entries(s.chats)) talk(list, ` ${name(id)}`)
  return out.sort((a, b) => a.at - b.at)
}
