// Step 4 · Program checks on what the thought-map AI writes. Server gate (rewrite once, else fall back); runnable alone.
// Each check has a Chinese list beside the English one (Nicole 2026-12-09: the map also speaks Traditional Chinese)
import { wordCount } from './lang.ts'
const DIAGNOSE = /\b(depress\w*|anxiety disorder|disorder|symptom\w*|diagnos\w*|trauma\w*|ptsd|adhd|ocd|mental illness|patholog\w*)\b/i
const STRONG = /\b(you should|you must|you need to|you have to|you ought to|i (strongly )?(suggest|recommend|advise)|the (best|right) (thing|move) is)\b/i
const JUDGE = /\b(you('re| are) (right|wrong|overreacting|being dramatic|lazy|strong|brave|amazing)|good job|well done|that'?s (silly|irrational|wrong|crazy)|overthinking)\b/i
const ANALYSIS = /\b(rumina\w*|detected|cognitive distortion|catastrophi[sz]\w*|pattern of)\b/i
const DIAGNOSE_ZH = /(憂鬱症|焦慮症|恐慌症|強迫症|過動症|躁鬱|心理疾病|精神疾病|創傷|症狀|診斷|病態)/
const STRONG_ZH = /(你應該|妳應該|應該要|你必須|妳必須|你一定要|妳一定要|你非得|你得要|我(強烈)?(建議|推薦)|最好的(做法|辦法)是)/
const JUDGE_ZH = /(你(是)?對的|妳(是)?對的|你說得對|你錯了|你想太多|想太多了|你太敏感|小題大作|反應過度|做得好|太棒了|你很勇敢|你很堅強|很不理性|太誇張)/
const ANALYSIS_ZH = /(反芻|認知扭曲|災難化|偵測到|思考模式|思維模式)/

const hit = (re: RegExp, s: string) => s.match(re)?.[0]
const questions = (s: string) => (s.match(/[?？]/g) ?? []).length

// "It's common / normal / many people…": fine once, a tic after that (the reviewers all noticed it).
const COMMON_EN = /\b(common|normal|many people|lots of people|a lot of people|most people|very human|not alone)\b/i
const COMMON_ZH = /(很常見|很正常|很多人|大部分的人|大多數人|多數人|並不孤單|不是只有你|人之常情)/
// translated-sounding Chinese (Tyler 2026-12-09: the chat felt formulaic): a stock opener, or a phrase no one says out loud
const STOCK_ZH = /^(聽起來|我聽到|我聽見|我能理解|我可以理解|我理解你)|這讓你感覺如何|你對此有(什麼|何)感受|這對你來說意味著什麼/
export const stockZh = (s: string) => s.trim().match(STOCK_ZH)?.[0]
const COMMON = { test: (s: string) => COMMON_EN.test(s) || COMMON_ZH.test(s) }
const hitCommon = (s: string) => hit(COMMON_EN, s) ?? hit(COMMON_ZH, s)
export const saysCommon = (s: string) => COMMON.test(s)

// Problems found in a piece of AI text; [] = passes. `maxQ` = most questions allowed; noCommon = no "this is common".
export function problems(text: string, o: { maxWords?: number; maxQ?: number; noCommon?: boolean } = {}): string[] {
  const out: string[] = []
  if (o.noCommon && hitCommon(text)) out.push(`says “${hitCommon(text)}” again (once per session at most)`)
  const w = wordCount(text)
  for (const [re, zh, what] of [[DIAGNOSE, DIAGNOSE_ZH, 'clinical label'], [STRONG, STRONG_ZH, 'strong advice'], [JUDGE, JUDGE_ZH, 'judges the person'], [ANALYSIS, ANALYSIS_ZH, 'analysis word']] as const) {
    const h = hit(re, text) ?? hit(zh, text)
    if (h) out.push(`${what}: “${h}”`)
  }
  // a Chinese answer with English words in it ("You see that 你…"): the AI slipped back into the prompt's language
  if (/\p{Script=Han}/u.test(text) && /\b[A-Za-z]+ [A-Za-z]+\b/.test(text)) out.push(`mixes English into a Chinese answer: “${text.match(/\b[A-Za-z]+ [A-Za-z]+\b/)![0]}”`)
  const stock = stockZh(text)
  if (stock) out.push(`sounds translated or stock: “${stock}”; say it the way a Taiwanese friend would`)
  if (o.maxWords && w > o.maxWords) out.push(`${w} words (max ${o.maxWords})`)
  if (o.maxQ !== undefined && questions(text) > o.maxQ) out.push(`${questions(text)} questions (max ${o.maxQ})`)
  return out
}

// A card must be the user's own words, trimmed: every card word appears in their message, in order (words only, punctuation ignored).
// Chinese has no spaces: each Han character is a word of its own here
const words = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").match(/\p{Script=Han}|(?:(?!\p{Script=Han})[\p{L}\d'])+/gu) ?? []
export const tokens = words
export function ownWords(card: string, said: string) {
  const have = new Set(words(said))
  const ws = words(card)
  return ws.length > 0 && ws.filter((x) => have.has(x)).length / ws.length >= 0.75
}

// Words that carry how sure / how strong / whose: cutting one between two kept words changes what the person said.
const KEEP = new Set(['maybe', 'might', 'kind', 'probably', 'guess', 'sort', 'perhaps', 'not', 'no', 'never', 'nothing', 'nobody', 'so', 'totally', 'really', 'very', 'always', 'every', 'completely', 'extremely', 'keep', 'i', 'me', 'my', 'mine', 'myself'])
// the same for Chinese, one character at a time: not / no / very / too / all / always / maybe / I…
const KEEP_ZH = new Set([...'不沒別未無很太超好都總永從可能許也或像我'])
const keeps = (w: string) => KEEP.has(w) || KEEP_ZH.has(w) || /n't$/.test(w) || /^i'(m|ll|ve|d)$/.test(w)

// Where the card's words sit in the message (indices into src tokens): in order, the tightest match that drops the fewest KEEP words.
export function matchIn(card: string[], src: string[]): { idx: number[]; lost: string[] } | null {
  let best: { idx: number[]; lost: string[] } | null = null
  for (let i = 0; i < src.length && card.length; i++) {
    if (src[i] !== card[0]) continue
    const idx = [i]
    let j = i + 1
    for (let k = 1; k < card.length; k++) {
      while (j < src.length && src[j] !== card[k]) j++
      if (j >= src.length) break
      idx.push(j++)
    }
    if (idx.length < card.length) continue
    const hit = new Set(idx)
    const lost: string[] = []
    for (let m = idx[0]; m <= idx[idx.length - 1]; m++) if (!hit.has(m) && keeps(src[m])) lost.push(src[m])
    const span = idx[idx.length - 1] - idx[0]
    if (!best || lost.length < best.lost.length || (lost.length === best.lost.length && span < best.idx[best.idx.length - 1] - best.idx[0])) best = { idx, lost }
  }
  return best
}

// [] = the card is a delete-only trim of the source message that keeps hedges, negations, intensity words and first person.
export function trimmed(card: string, source: string): string[] {
  const c = words(card)
  const src = words(source)
  if (!c.length) return ['empty card']
  const m = matchIn(c, src)
  if (!m) {
    const have = new Set(src)
    const added = c.filter((w) => !have.has(w))
    return [added.length ? `adds words that aren't in their message: ${added.join(', ')}` : 'words are not in their original order']
  }
  return m.lost.map((w) => `drops “${w}”, which changes how sure or how strong it is`)
}

// Extra checks on a chat reply (used with problems()).
const opening = (s: string) => words(s).slice(0, 4).join(' ')
export function replyProblems(o: { reply: string; options: string[] }, prev?: string): string[] {
  const out: string[] = []
  if (/\bfacts?\b/i.test(o.reply) || /事實/.test(o.reply)) out.push('calls something a fact; say what happened')
  if (prev && opening(o.reply) && opening(o.reply) === opening(prev)) out.push('same opening as last time')
  if (o.options.length) {
    if (o.options.length !== 2) out.push(`${o.options.length} naming options (exactly 2)`)
    if (new Set(o.options.map((x) => x.toLowerCase().trim())).size < o.options.length) out.push('naming options are the same word')
    for (const x of o.options) {
      if (wordCount(x) > 2) out.push(`naming option “${x}” is longer than 2 words`)
      out.push(...problems(x))
    }
    if (/[?？]/.test(o.reply)) out.push('a reply that offers naming options must not contain a question mark')
  }
  return out
}
