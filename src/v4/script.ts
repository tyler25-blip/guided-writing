// The main chat's written replies (no AI in this version): one walk through the parts that are designed.
//   say what happened → the thought → "Not really / Yes" → how it feels → a character is suggested → the rest
import { t } from '../v3/lang.ts'

export type Msg = { id: string; who: 'ai' | 'you'; text: string; ask?: 'open' | 'done'; suggest?: string }
export type Step = 'event' | 'thought' | 'confirm' | 'wrong' | 'feel' | 'talk' | 'crisis'
export type Turn = { step: Step; say: Omit<Msg, 'id' | 'who'>[] }

export const HELLO: Omit<Msg, 'id' | 'who'>[] = [
  {
    text: t(
      "Hi, I'm glad you're here. We just talk first. When something is worth keeping, I'll ask if you want it as a card on the map. What brings you here today?",
      '嗨，很高興你來。我們先聊聊。聊到值得留下的地方，我會問你要不要做成卡片，放在右邊的地圖上。今天是什麼事讓你想來這裡？',
    ),
  },
]

const quoted = (s: string) => {
  const one = s.replace(/\s+/g, ' ').trim().replace(/[.。]+$/, '')
  return one.length > 80 ? `${one.slice(0, 80)}…` : one
}
const confirm = (thought: string): Turn => ({
  step: 'confirm',
  say: [{ text: t(`So the thought is "${quoted(thought)}." Want me to turn it into a card on your map?`, `所以最困擾你的是「${quoted(thought)}」。要不要把它做成卡片，放上地圖？`), ask: 'open' }],
})

// a character to suggest: the first that fits and is not a friend yet; null when all that fit are friends already
const FITS = ['adler', 'winnicott', 'berg']
export const suggestion = (friends: string[]) => FITS.find((id) => !friends.includes(id)) ?? null

export function reply(step: Step, text: string, friends: string[], nameOf: (id: string) => string): Turn {
  switch (step) {
    case 'event':
      return { step: 'thought', say: [{ text: t('What went through your mind right after?', '那時候，你腦中閃過的第一個想法是什麼？') }] }
    case 'thought':
    case 'confirm': // typed instead of pressing a button: the new words are the thought to check
    case 'wrong':
      return confirm(text)
    case 'feel': {
      const id = suggestion(friends)
      if (!id) return { step: 'talk', say: [{ text: t("Let's look at it from another side together. If a stranger wrote you exactly this, what would you ask them first?", '我們一起換個角度看。如果有個陌生人寫了一模一樣的遭遇給你，你會先問他什麼？') }] }
      const who = nameOf(id)
      return {
        step: 'talk',
        say: [
          {
            text: t(
              `Besides me, there are six people here who can look at a thought with you from another side. With this one I thought of ${who}. Want to meet them? If not, we just go on together.`,
              `除了我，這裡還有六位角色，可以陪你換個角度看一個念頭。你這一句，讓我想到 ${who}。想認識一下嗎？不想也沒關係，我們就繼續聊。`,
            ),
            suggest: id,
          },
        ],
      }
    }
    case 'crisis': // once this has come up, no more cards and no characters
      return { step: 'crisis', say: [{ text: CRISIS_REPLY }] }
    case 'talk':
      return { step: 'talk', say: [{ text: t('The written part of this demo ends here. You can still meet the six people, or add them as friends.', '示範的對話就到這裡。你還是可以去認識六位角色，或加他們好友。') }] }
  }
}

export const onYes = (): Turn => ({
  step: 'feel',
  say: [{ text: t("OK, we'll look at this one. When you say that sentence to yourself, what do you feel? (Demo: the card does not show on the map yet.)", '好，我們就看這一句。說出這句話的時候，你是什麼感覺？（示範版：卡片還不會出現在地圖上。）') }],
})
export const onNo = (): Turn => ({
  step: 'wrong',
  say: [{ text: t("Thanks for telling me. What's off about it? You can say it your way, pick another thought, or leave it for now.", '謝謝你告訴我。是哪裡不對？你可以用自己的話說，換一句，或先不要。') }],
})

export const friendHello = (name: string) => t(`This is your own chat with ${name}. Their voice comes with the next character update.`, `這裡是你和 ${name} 的私聊。${name} 的說話方式，會在下一次角色更新時加入。`)
export const friendReply = (name: string) => t(`(Demo: ${name} can't answer yet. What you write is kept here.)`, `（示範版：${name} 還不會回答。你寫的話會留在這裡。）`)
export const CRISIS_REPLY = t(
  'Thank you for telling me. I am only a demo and cannot help with this, so please talk to a person now: in Germany TelefonSeelsorge 0800 111 0 111, in Taiwan 1925, both 24 hours. If you are in danger, call 112 or 110/119. Are you safe right now?',
  '謝謝你願意告訴我。我只是示範版，幫不上這件事，請現在就找一個人說：台灣安心專線 1925，德國 TelefonSeelsorge 0800 111 0 111，都是 24 小時。如果有立即的危險，請撥 110／119 或 112。你現在安全嗎？',
)
