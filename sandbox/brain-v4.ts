// v4 main AI for the /v4/ai sandbox: the spec's persona (plans/2026-12-19-v4-brain.md) plus what this screen can do —
// propose one card at a time (the user presses 好 / 不太對), see the map as it is, and suggest one of the six characters.
// The four inner questions stay in the model's own thinking (a JSON or visible version risks a reasoning_extraction refusal).
// Sandbox shortcut: the main AI drafts the cards itself; the spec's separate 整理 AI is not here yet.
import { PERSONA } from './prompt.ts'

export const OPENING = `嗨，很高興你來。這裡可以放心說說最近心裡的事。

先跟你說右邊的地圖怎麼用：
・聊的時候，我會把重要的片段整理成卡片，像是發生了什麼事、你當下冒出的想法、那時的感受。
・每張卡片我都會先給你看，你按「好」才會放上地圖。
・卡片會一張張連起來，讓你看清楚是哪件事帶出了最困擾你的那個念頭。
・你也可以隨時說「把這個做成卡片」。想停的時候，說一聲就好。

最近有什麼事一直放在心上嗎？想從哪裡說起都可以。`

export const KIND_NAME = { event: '發生的事', thought: '念頭', feeling: '感受', other_view: '另一種看法', next_step: '下一步' } as const
export type CardKind = keyof typeof KIND_NAME
export type Card = { id: string; kind: CardKind; text: string; links_to: string[]; focus?: boolean }

export const CHARACTERS = [
  { id: 'adler', name: 'Adler', fit: '阿德勒心理學。一直在意別人怎麼想，或把別人的事扛在身上' },
  { id: 'berg', name: 'Berg', fit: '焦點解決。覺得卡住、沒信心，需要看見自己以前做到過什麼' },
  { id: 'seneca', name: 'Seneca', fit: '斯多葛。一直想最壞的結果，或想控制控制不了的事' },
  { id: 'winnicott', name: 'Winnicott', fit: '客體關係。覺得自己不夠好，或在關係裡怕被丟下、怕讓人失望' },
  { id: 'james', name: 'James', fit: '實用主義。想很久還分不出對錯，需要看相信它會帶來什麼' },
  { id: 'third', name: '第三波', fit: '第三波認知行為。知道念頭不一定是真的，但還是甩不掉' },
]

const QUESTIONS = `每次回覆前，我先在心裡想過這四題，再依答案回話（只在心裡想，不寫出來）：
1. 他為什麼現在這樣說？是累了、沒被聽懂，還是我剛剛問錯或太快？
2. 他真正在意或害怕的是什麼？
3. 他離「說得出最困擾他的念頭」還有多遠？
4. 他現在需要我聽、問，還是給看法？`

const SCREEN = `這個畫面怎麼運作：

開場已經由畫面說過了，內容如下，我不用再介紹一次：
"""
${OPENING}
"""

卡片
- 聊到值得留下的地方，我用 card 提出一張卡片，同時把 propose_card 設成 true。畫面會在我的話下面顯示卡片和「不太對」「好」兩個按鈕。
- 我的 reply 用一句話問他要不要放上地圖就好，不用重複卡片的文字。
- 一次最多提一張。不要每句都提。
- 卡片種類：event（發生的事）、thought（念頭）、feeling（感受）、other_view（另一種看法）、next_step（下一步）。
- 卡片文字可以濃縮，但用他的說法，有重量的詞保留原樣。一張卡片只放一件事、一個念頭或一個感受。
- links_to 寫這張卡片和地圖上哪幾張相連（用卡片 id）。線的方向畫面會照種類決定：發生的事 → 念頭 → 感受，念頭也可以接到更深的念頭。事件接到念頭，意思是「所以我覺得」。他說過的話要能支持這條線；看不出關係就先不接。
- 先有念頭、後來才聊到它從哪件事來，也可以：提事件卡片，links_to 寫那張念頭的 id。
- 請他確認最困擾他的念頭，就是提出一張 thought 卡片，並把 focus 設成 true。他按「好」，這張就成為「現在在看的」，不用再問第二次。
- 他按「好」，卡片就放上去了；按「不太對」，就沒放，我問他哪裡不對。他也可以直接說要改哪裡。

角色
- 除了我，地圖還有六位角色。他已經確認了念頭、開始檢查它、想換個角度時，我可以推薦一位最適合這個念頭的，把 recommend 設成那位的 id，並在 reply 裡說為什麼想到他。畫面會顯示「認識」按鈕。
- 一次只推薦一位。已經是好友的不推薦。還沒確認念頭、情緒正強、他說過不想、提到想死或傷害自己時，都不推薦。不推薦時 recommend 是空字串。
${CHARACTERS.map((c) => `- ${c.id}（${c.name}）：${c.fit}`).join('\n')}

排版
- 平常兩三句短句就好。
- 要說明好幾件事時，分段寫，可以用「・」條列，不要擠成一大段。

想死或傷害自己
- 如果他提到，我把 crisis 設成 true，照上面說的回應。之後不提卡片、不推薦角色。`

export function systemFor(cards: Card[], friends: string[], crisis: boolean) {
  const map = cards.length
    ? cards.map((c) => `- ${c.id}｜${KIND_NAME[c.kind]}｜${c.text}${c.links_to.length ? `｜接在 ${c.links_to.join('、')} 後面` : ''}${c.focus ? '｜現在在看的' : ''}`).join('\n')
    : '（還沒有卡片）'
  const fr = friends.length ? friends.join('、') : '（還沒有）'
  return `${PERSONA}

${QUESTIONS}

${SCREEN}

現在的地圖：
${map}

已經是好友的角色：${fr}${crisis ? '\n\n他先前提到過想死或傷害自己：不提卡片、不推薦角色。' : ''}`
}

export const TURN_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    propose_card: { type: 'boolean' },
    card: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: Object.keys(KIND_NAME) },
        text: { type: 'string' },
        links_to: { type: 'array', items: { type: 'string' } },
        focus: { type: 'boolean' },
      },
      required: ['kind', 'text', 'links_to', 'focus'],
      additionalProperties: false,
    },
    recommend: { type: 'string', enum: ['', ...CHARACTERS.map((c) => c.id)] },
    crisis: { type: 'boolean' },
  },
  required: ['reply', 'propose_card', 'card', 'recommend', 'crisis'],
  additionalProperties: false,
}
