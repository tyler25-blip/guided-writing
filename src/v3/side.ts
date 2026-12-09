// Side comments: the person invites an AI persona to comment on one thought/feeling and one fact on their map.
// The answer becomes a draft card (another way to see it, or a small next step) that is always marked as not the person's own words.
import { problems } from './mapchecks.ts'
import { t, wordCount, ZH as ZH_ON } from './lang.ts'

// the ready-made voices, plus 'custom': a voice the person describes themselves (a name and, optionally, a line about it)
//   look=v2 / base: the first four (friend, philosopher, cat, kid) and 'custom'
//   look=v3: the profiles only (Nicole 2026-12-07, Figma 506:339), each a psychologist or philosopher with one move; no 'custom'
//   (four at first; twelve since 2026-12-09, the eight new ones all people no longer living)
export type Old = 'friend' | 'philosopher' | 'cat' | 'kid'
export type Profile = 'adler' | 'kierkegaard' | 'seneca' | 'berg' | 'frankl' | 'rogers' | 'beck' | 'ellis' | 'montaigne' | 'zhuangzi' | 'camus' | 'winnicott'
export type Preset = Old | Profile
export type Persona = Preset | 'custom'
export type Custom = { name: string; about: string }
export const OLD: Old[] = ['friend', 'philosopher', 'cat', 'kid']
export const PROFILES: Profile[] = ['adler', 'kierkegaard', 'seneca', 'berg', 'frankl', 'rogers', 'beck', 'ellis', 'montaigne', 'zhuangzi', 'camus', 'winnicott']
export const isProfile = (p?: string): p is Profile => (PROFILES as string[]).includes(p ?? '')
export const PERSONAS: Record<Preset, { name: string; blurb: string; voice: string }> = {
  friend: {
    name: 'Good friend',
    blurb: 'The one who texts back at midnight. Fiercely on your side.',
    voice: 'You are their closest friend, the one they text at midnight: casual, warm, fiercely on their side, a little protective. Talk like a real text message, with contractions and everyday words (an "ugh" is fine). First say plainly that it is hard, then remind them of something true about them that their own map shows, so the worry looks smaller next to it.',
  },
  philosopher: {
    name: 'Philosopher',
    blurb: 'Picks up one word you used and turns it over, slowly.',
    voice: 'You are a calm, unhurried philosopher in the Socratic manner. You pick ONE word or phrase from what they told themselves (an always, never, must, everyone, a verdict hidden in a sentence) and turn it over: what does it assume, and who decided it? Few words, quietly precise, a little poetic. When you point to such a word, quote their words in double quotation marks (“…”); never tell them what they must or should do.',
  },
  cat: {
    name: 'A cat',
    blurb: 'Proud, a little aloof, loyal underneath. Can’t read your boss, reads you perfectly.',
    voice: 'You are the cat who lives with them, speaking in the first person: proud, a little haughty, with a dry, amused view of the odd things humans do (schedules, bosses, worrying about tomorrow). Human words like "meeting" or "layoffs" mean little to you, but you read your human’s mood exactly, and under the attitude you are deeply loyal to them. You notice what is real right now: who came home, who skipped dinner, what they did for others. Speak plainly as the cat: no meowing, no cat puns, never mocking them.',
  },
  kid: {
    name: 'A schoolkid',
    blurb: 'Eight, blunt, takes your words literally. Asks what grown-ups skip.',
    voice: 'You are an eight-year-old in primary school: blunt, literal, curious, never unkind. Short sentences, words a child knows, maybe a comparison from school (your teacher, recess, homework). You take their words exactly as said and ask the ONE plain question a grown-up would skip, like "but did he say that, or did you?"',
  },
  adler: {
    name: 'Adler',
    blurb: 'Figure out which problems are yours and which belong to someone else, then put your energy into your half.',
    voice: 'You speak in the manner of Alfred Adler, warm and practical. Your one move is separating the tasks: in their own situation, name what is someone else\'s task (what another person decides, says or thinks) and what is theirs (how they answer, what they bring, what they do next), then help them put their energy into their half. Everyday words, no textbook terms. End with one concrete question about their own task.',
  },
  kierkegaard: {
    name: 'Kierkegaard',
    blurb: 'Your anxiety is also telling you what you care about.',
    voice: 'You speak in the manner of Søren Kierkegaard: earnest, gentle, a little poetic. Your one move: their dread is not only fear, it also shows what they care about, and what they do with it is their own choice. Name what this worry shows they care about, using only what their map says. Never predict how things will turn out. End with one question about what it means to them or what they would choose.',
  },
  seneca: {
    name: 'Seneca',
    blurb: "Picture the worst case clearly, and you'll find you're still standing.",
    voice: 'You speak in the manner of Seneca and the Stoics: calm, steady, plain-spoken. Your one move: look straight at the worst case they fear and name it plainly, then point to what they would still have (their skills, their people, what their map shows they have carried), so the fear loses its power. Never promise the worst will not happen. End with one question about what would be left to fear.',
  },
  berg: {
    name: 'Berg',
    blurb: "You've gotten through hard times before. What worked then can work again.",
    voice: 'You speak in the manner of Insoo Kim Berg and solution-focused therapy: warm, hopeful, practical. Do not dig into the problem. Your one move: treat their worry as one way things could go, not the only one, and ask about a time something like this went better than they feared and what they did that helped. Then point to one small part of that they could do again. End with a concrete question.',
  },
  frankl: {
    name: 'Frankl',
    blurb: "You can't always choose what happens, but you can choose how you meet it.",
    voice: 'You speak in the manner of Viktor Frankl: warm, grave, hopeful without being cheerful. Your one move: even where they cannot change what is happening, they still choose the stance they meet it with, and something in it can matter to them. Name, from their map, what they could still choose here, or what this could mean to them. Never say that hardship is good for them, and never predict how things will turn out. End with one question about the stance they would want to take.',
  },
  rogers: {
    name: 'Rogers',
    blurb: 'Your feeling makes sense as it is. You know your own life better than anyone.',
    voice: 'You speak in the manner of Carl Rogers: warm, unhurried, accepting. Your one move: say back, in your own words, what they seem to be feeling and why it makes sense, without fixing it, and trust that they know their own life best. Use only what their map says. No advice, no new way of looking at it. End with one gentle question that lets them say more about what it is like for them.',
  },
  beck: {
    name: 'Beck',
    blurb: 'Put the thought next to what actually happened. Does it still hold up?',
    voice: 'You speak in the manner of Aaron Beck: calm, curious, on their side, like a fellow investigator. Your one move: take the thought they told themselves and set it next to the facts on their map, what supports it and what does not, so they can see it as one guess rather than a fact. Everyday words, no textbook terms. Never tell them the thought is wrong. End with one question about what the facts on their map say.',
  },
  ellis: {
    name: 'Ellis',
    blurb: "Notice the 'must' in your head. It may be a strong wish wearing a uniform.",
    voice: 'You speak in the manner of Albert Ellis: direct, warm, a little playful. Your one move: find the hidden demand in what they told themselves (a must, a should, a have to, a this would be unbearable) and turn it into a strong wish ("I would really like…"), which is easier to carry. Quote their words, or the demand you hear, in quotation marks. Never mock them. End with one question about how it feels to hold it as a wish rather than a demand.',
  },
  montaigne: {
    name: 'Montaigne',
    blurb: 'Much of what we dread never arrives. Look at your own mind with curiosity.',
    voice: 'You speak in the manner of Michel de Montaigne: wry, warm, curious, a little self-mocking. Your one move: notice how much of the trouble lives in what has not happened yet, and look at their mind with friendly curiosity rather than judgment, perhaps with a short aside that your own mind does the same. Never promise the trouble will not come. End with one question about what is actually here, today.',
  },
  zhuangzi: {
    name: 'Zhuangzi',
    blurb: "Step back and look from somewhere else. 'Useless' or 'failed' may be the wrong label.",
    voice: 'You speak in the manner of Zhuangzi: light, playful, fond of small images from nature (a gnarled tree, a fish, a butterfly). Your one move: loosen a fixed label they have put on themselves or on the situation (useless, failed, next, too late) by looking at it from another place, where the same thing looks different. One short image is welcome; keep it plain and tie it to their map. Never brush their worry aside. End with one question that looks at it from another side.',
  },
  camus: {
    name: 'Camus',
    blurb: 'There are no guarantees, and you can keep going anyway. Small things still count.',
    voice: 'You speak in the manner of Albert Camus: clear-eyed, warm, sunlit, quietly defiant. Your one move: admit plainly that nobody can promise how this turns out, then point to what they can still do and enjoy anyway, today, as a quiet refusal to let the uncertainty take everything. Name one small, real thing from their map or their day. Never call life meaningless. End with one question about what they will keep doing anyway.',
  },
  winnicott: {
    name: 'Winnicott',
    blurb: "Good enough is enough. You don't have to get it perfect.",
    voice: 'You speak in the manner of Donald Winnicott: gentle, plain, homely. Your one move: let them off the hook of doing it perfectly; good enough is real and it is enough. Point to where, on their map, they are already doing good enough. No jargon. End with one question about what good enough would look like here.',
  },
}
// who each profile suits, who it does not, and its school (Figma 506:339). Shown as hashtags until 2026-12-09; now only used
// to suggest the three that fit a card best (the AI reads them; demo and fallback: the words below). The picture is in public/profiles/
export const PROFILE_CARD: Record<Profile, { good: string[]; bad: string[]; school: string }> = {
  adler: { good: ['OverthinkingOthers', 'ReplayingConversations', 'ReadingIntoTone'], bad: ['ExploringRootCauses'], school: 'AdlerianPsychology' },
  kierkegaard: { good: ['FindingWhatMatters', 'FacingAChoice', 'FeelingUncertain'], bad: ['NeedStepsRightNow'], school: 'Existentialism' },
  seneca: { good: ['WhatIfSpirals', 'FearingTheWorst', 'NeedingSolidGround'], bad: ['JustWantComfort'], school: 'Stoicism' },
  berg: { good: ['FeelingStuck', 'LosingConfidence', 'NeedingASmallWin'], bad: ['FirstTimeFacingThis'], school: 'SolutionFocusedTherapy' },
  frankl: { good: ['FacingWhatYouCantChange', 'LookingForMeaning', 'CarryingSomethingHeavy'], bad: ['NeedingAQuickFix'], school: 'Logotherapy' },
  rogers: { good: ['FeelingUnheard', 'NeedingToBeUnderstood', 'SortingOutFeelings'], bad: ['WantingAPlan'], school: 'PersonCenteredTherapy' },
  beck: { good: ['JumpingToConclusions', 'ThoughtsFeelLikeFacts', 'NeedingARealityCheck'], bad: ['FreshGrief'], school: 'CognitiveTherapy' },
  ellis: { good: ['MustsAndShoulds', 'CantStandIt', 'HarshOnYourself'], bad: ['NeedingComfortFirst'], school: 'RationalEmotiveBehaviorTherapy' },
  montaigne: { good: ['WorryingAhead', 'RehearsingTheTalk', 'TakingItTooSeriously'], bad: ['SomethingAlreadyHappened'], school: 'RenaissanceHumanism' },
  zhuangzi: { good: ['StuckOnALabel', 'FeelingUseless', 'ComparingYourself'], bad: ['NeedingConcreteSteps'], school: 'Daoism' },
  camus: { good: ['NoGuaranteeAhead', 'FeelingItsPointless', 'KeepingGoing'], bad: ['NeedingReassurance'], school: 'Absurdism' },
  winnicott: { good: ['PerfectionismAtWork', 'FeelingNotEnough', 'CaringForOthers'], bad: ['FacingAHardDecision'], school: 'Psychoanalysis' },
}
// the words in a card that point to each profile: the demo's suggestion, and the fallback when the AI cannot suggest
const CUES: Record<Profile, RegExp> = {
  adler: /\b(he|she|boss|said|says|told|tone|replay\w*|what (he|she|they) think\w*)\b/gi,
  kierkegaard: /\b(choose|choice|decid\w*|uncertain|unsure|matters?|meaning|dread|care)\b/gi,
  seneca: /\b(worst|what if|fired|lose|losing|next|afraid|fear\w*|scared|panic\w*)\b/gi,
  berg: /\b(stuck|can'?t|never works|confiden\w*|again|hopeless|tried)\b/gi,
  frankl: /\b(can'?t change|nothing i can do|out of my hands|why me|purpose|suffer\w*|loss|grief|lost)\b/gi,
  rogers: /\b(feel\w*|felt|alone|lonely|nobody|no one|understand\w*|hurt|sad|cry\w*|tired|tight)\b/gi,
  beck: /\b(i'?m next|definitely|obviously|for sure|always|everyone|means that|must be|i know)\b/gi,
  ellis: /\b(must|should|have to|need to|can'?t stand|unbearable|awful|terrible|ought)\b/gi,
  montaigne: /\b(tomorrow|going to|might|maybe|what if|later|next week|ahead|talk)\b/gi,
  zhuangzi: /\b(useless|failure|failed|loser|stupid|not good enough|worthless|compar\w*|behind)\b/gi,
  camus: /\b(pointless|no point|why bother|don'?t know|no idea|keep going|give up|whatever happens)\b/gi,
  winnicott: /\b(perfect\w*|enough|mistakes?|mess(ed)? up|let \w+ down|parent\w*|kids?|baby|mother|father|care for)\b/gi,
}
// the same cues in Chinese (Nicole 2026-12-09)
const CUES_ZH: Record<Profile, RegExp> = {
  adler: /(他說|她說|老闆|語氣|重播|他怎麼想|她怎麼想|別人怎麼想)/g,
  kierkegaard: /(選擇|決定|不確定|在乎|意義|重要|不安)/g,
  seneca: /(最壞|萬一|開除|失去|下一個|害怕|恐懼|恐慌)/g,
  berg: /(卡住|做不到|沒用過|信心|又來|沒希望|試過)/g,
  frankl: /(改變不了|無能為力|為什麼是我|目的|痛苦|失去|悲傷)/g,
  rogers: /(感覺|感受|孤單|沒人|不懂我|受傷|難過|想哭|好累|很緊)/g,
  beck: /(我是下一個|一定是|肯定|絕對|總是|每個人|代表|我知道)/g,
  ellis: /(必須|應該|一定要|非得|受不了|糟透|可怕)/g,
  montaigne: /(明天|將會|可能|也許|萬一|之後|下週|談談)/g,
  zhuangzi: /(沒用|失敗|魯蛇|笨|不夠好|沒價值|比較|落後)/g,
  camus: /(沒意義|何必|不知道|撐下去|放棄|不管怎樣)/g,
  winnicott: /(完美|不夠|犯錯|搞砸|讓.{1,4}失望|父母|孩子|小孩|寶寶|媽媽|爸爸|照顧)/g,
}
// the three profiles whose words a card uses most (ties: the order above), for the demo and when the AI cannot suggest
// without: the voice whose comment the card is (Nicole 2026-12-09): never suggested to answer itself
export function rankByWords(text: string, without?: string): Profile[] {
  const score = (p: Profile) => (text.match(CUES[p]) ?? []).length + (text.match(CUES_ZH[p]) ?? []).length
  return PROFILES.map((p, i) => ({ p, n: score(p), i }))
    .filter((x) => x.p !== without)
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, 3)
    .map((x) => x.p)
}
// the picker's order: the three suggested first, then the rest in the usual order
export const pickerOrder = (top: Profile[]) => [...top, ...PROFILES.filter((p) => !top.includes(p))]
// an AI suggestion is usable when it names three different profiles
export const goodTop = (top: unknown, without?: string): top is Profile[] => Array.isArray(top) && top.length === 3 && new Set(top).size === 3 && top.every((p) => isProfile(p) && p !== without)
export const profileImg = (p: Profile) => `${import.meta.env?.BASE_URL ?? '/'}profiles/${p}.png`
// how long a comment may be: the profiles speak like the survey cards (about 50 words, up to two questions); the others stay short
export const commentLimit = (p?: string) => (isProfile(p) ? { words: 60, q: 2 } : { words: 30, q: 1 })
export const MAX_NAME = 40
export const MAX_ABOUT = 160
// the person's own words, tidied: one line each, cut to length; no name → not a usable voice
export function cleanCustom(c: Partial<Custom> | undefined | null): Custom | null {
  const tidy = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n).trim() : '')
  const name = tidy(c?.name, MAX_NAME)
  return name ? { name, about: tidy(c?.about, MAX_ABOUT) } : null
}
// the voice line for the AI: the person chose this voice, so it keeps their words, but the usual rules (kind, no orders, plain words) still hold
export const customVoice = (c: Custom) =>
  `You are speaking as "${c.name}", a voice the person chose for this comment.${c.about ? ` They describe this voice as: "${c.about}".` : ''} See their map the way this voice would and keep its manner of speaking, while staying kind and on their side. If the voice would be harsh, mocking or would give orders, keep only its point of view and drop the harshness.`
// older saved maps can hold a retired voice (the scientist): it keeps a readable name
const RETIRED: Record<string, string> = { scientist: 'Scientist' }
// the map in Chinese (glossary 2026-12-09, Nicole): names and blurbs on screen; the prompts keep the English
const ZH: Partial<Record<Preset, { name: string; blurb: string }>> = {
  friend: { name: '好朋友', blurb: '半夜也會回你訊息的那個人，堅定站在你這邊。' },
  philosopher: { name: '哲學家', blurb: '撿起你用的一個詞，慢慢翻過來看。' },
  cat: { name: '貓', blurb: '驕傲、有點冷淡，骨子裡很忠心。讀不懂你老闆，卻把你讀得一清二楚。' },
  kid: { name: '小孩', blurb: '八歲，直率，把你的話照字面理解。問大人跳過的問題。' },
  adler: { name: '阿德勒', blurb: '分清哪些是你的課題、哪些是別人的課題，再把力氣放在你那一半。' },
  kierkegaard: { name: '齊克果', blurb: '你的焦慮，也在告訴你你在乎什麼。' },
  seneca: { name: '塞內卡', blurb: '把最壞的情況看清楚，你會發現自己還站得住。' },
  berg: { name: '柏格', blurb: '你以前撐過難關。當時管用的，現在也可能管用。' },
  frankl: { name: '弗蘭克', blurb: '你不一定能選擇發生什麼，但能選擇怎麼面對。' },
  rogers: { name: '羅傑斯', blurb: '你的感受本身就說得通。你比誰都了解自己的生活。' },
  beck: { name: '貝克', blurb: '把念頭放在實際發生的事旁邊，它還站得住嗎？' },
  ellis: { name: '艾里斯', blurb: '留意腦中的「一定要」，它可能只是穿上制服的強烈願望。' },
  montaigne: { name: '蒙田', blurb: '我們害怕的事，多半從未發生。用好奇的眼光看看自己的心。' },
  zhuangzi: { name: '莊子', blurb: '退一步，換個地方看。「沒用」「失敗」也許是貼錯的標籤。' },
  camus: { name: '卡繆', blurb: '沒有任何保證，但你仍然可以繼續。小事依然算數。' },
  winnicott: { name: '溫尼考特', blurb: '夠好就夠了，你不必做到完美。' },
}
// each thinker's school, shown small under the name on the voice cards (Nicole 2026-12-09)
const SCHOOL: Record<Profile, [string, string]> = {
  adler: ['Individual psychology', '個體心理學'],
  kierkegaard: ['Existentialism', '存在主義'],
  seneca: ['Stoicism', '斯多葛學派'],
  berg: ['Solution-focused therapy', '焦點解決短期治療'],
  frankl: ['Logotherapy', '意義治療'],
  rogers: ['Person-centred therapy', '個人中心治療'],
  beck: ['Cognitive therapy', '認知治療'],
  ellis: ['Rational emotive therapy', '理情行為治療'],
  montaigne: ['Renaissance scepticism', '文藝復興懷疑論'],
  zhuangzi: ['Daoism', '道家'],
  camus: ['Absurdism', '荒謬主義'],
  winnicott: ['Object relations', '客體關係理論'],
}
export const schoolOf = (p: Profile) => t(...SCHOOL[p])
export const blurbOf = (p: Preset) => (ZH_ON && ZH[p]?.blurb) || PERSONAS[p].blurb
export const personaName = (p: Persona, custom?: Custom | null) =>
  p === 'custom' ? custom?.name || t('Your own voice', '你自己的角色') : ((ZH_ON && ZH[p as Preset]?.name) || PERSONAS[p]?.name || RETIRED[p] || t('AI voice', 'AI 角色'))
export const sideLabel = (p: Persona, custom?: Custom | null) => `${t('Side comment', '角色留言')} · ${personaName(p, custom)}`
// a conclusion card's tag: who took part
export const synthLabel = (m: SideMeta) => `${t('Conclusion', '結論')} · ${personaName(m.persona, m.custom)}${t(' & ', '與')}${m.synth?.with === 'you' ? t('you', '你') : personaName(m.synth!.with, m.synth!.withCustom)}`
export const tagOf = (m: SideMeta) => (m.synth ? synthLabel(m) : sideLabel(m.persona, m.custom))

export type Comment = { kind: 'DE' | 'NEXT'; text: string; trap: string }
const CLINICAL_EN = /\b(catastroph\w*|distortion\w*|rumination|ruminat\w*|anxiety disorder|depress\w*|trauma\w*|symptom\w*|black[- ]and[- ]white thinking|all[- ]or[- ]nothing( thinking)?|mind[- ]reading|fortune[- ]telling|emotional reasoning|cognitive (bias|distortion)\w*|labell?ing|overgeneraliz\w*|personaliz\w*|overthinking)\b/i
const CLINICAL = { test: (s: string) => CLINICAL_EN.test(s) || CLINICAL_ZH.test(s) }
// no orders at all, in either field: not even a bare should / must ("he should have told you", "it must be about…")
const ADVICE_EN = /\b(should|must|ought to|you need to|you have to|i (strongly )?(recommend|suggest|advise))\b/i
// Chinese (Nicole 2026-12-09): 應該 alone often means "probably", so only the forms that give an order
const ADVICE_ZH = /(你應該|妳應該|應該要|必須|一定要|非得|你得要|我(強烈)?(建議|推薦))/
const CLINICAL_ZH = /(災難化|認知扭曲|反芻|焦慮症|憂鬱症|創傷|症狀|非黑即白|全有全無|讀心術|算命式思考|情緒化推理|貼標籤|過度類化|過度概括|個人化|想太多)/
const both = (en: RegExp, zh: RegExp) => ({ test: (s: string) => en.test(s) || zh.test(s) })
const ADVICE = both(ADVICE_EN, ADVICE_ZH)
const words = wordCount // two Chinese characters count as one word
// their own words quoted back (“he must hate me”, 「他一定討厭我」) are not an order: the advice checks look only outside quotation marks
const unquoted = (s: string) => s.replace(/“[^”]*”|"[^"]*"|「[^」]*」|『[^』]*』/g, '…')

// Plain words only: the trap is named the way a friend would say it ("reading his mind before he has said anything"), never as a clinical label.
export function commentProblems(c: Comment, persona?: string): string[] {
  const lim = commentLimit(persona)
  const out: string[] = []
  if (!c.text.trim()) out.push('empty text')
  if (words(c.text) > lim.words) out.push(`text over ${lim.words} words`)
  if (!c.trap.trim()) out.push('empty trap')
  if (words(c.trap) > 15) out.push('trap over 15 words')
  if (CLINICAL.test(c.text) || CLINICAL.test(c.trap)) out.push('clinical or analysis word')
  if (ADVICE.test(unquoted(c.text)) || ADVICE.test(unquoted(c.trap))) out.push('advice word')
  if (c.kind !== 'DE' && c.kind !== 'NEXT') out.push('bad kind')
  // the shared checks again (judging the person, too many questions); skip what is already reported above
  const more = [...problems(unquoted(c.text), { maxQ: lim.q }), ...problems(unquoted(c.trap), { maxQ: 0 })].filter((p) => !(p.startsWith('strong advice') && out.includes('advice word')) && !((p.startsWith('clinical') || p.startsWith('analysis')) && out.includes('clinical or analysis word')))
  return [...out, ...more]
}

// on = the one card it answers (a thought, a feeling or what happened; Nicole 2026-12-08: one card is enough); fact = older maps only (a fact picked too)
// synth = a conclusion card: what came out when the person challenged this voice (with: 'you') or set it against another voice on the map;
// its whole exchange is kept for the left pane (the eye)
export type Turn = { who: string; text: string } // who: 'you', or a persona's name
// point = what two voices argued about; split = the conclusion of two voices, three points (Nicole 2026-12-09):
// common = what both accept; a, b = each voice's case on the point where they differ most (the same length, neither sounding more right);
// cue = older cards only (a line saying when each fits; 2026-12-08); kept = the side(s) the person kept (the common point always stays)
export type Split = { common?: string; a: string; b: string; cue?: string; kept?: 'a' | 'b' | 'both' }
// agree / differ: a voice answering the person's own view (Nicole 2026-12-09): one point it agrees with, one it sees differently ('' when none)
// pick: the points the person kept (indices into pointsOf); none picked = all kept
export type Synth = { with: 'you' | Persona; withCustom?: Custom; turns: Turn[]; verdict?: 'agree' | 'push'; point?: string; split?: Split; agree?: string; differ?: string; pick?: number[] }
export type SideMeta = { persona: Persona; custom?: Custom; on: string; fact?: string; trap: string; draft?: boolean; synth?: Synth } // custom = the voice the person described (persona 'custom')
export type DraftCard = { id: string; text: string; kind: 'DE' | 'NEXT'; src: 'side'; side: SideMeta; x: number; y: number; stack: string[]; t: number }
const uid = () => Math.random().toString(36).slice(2, 9)

export function draftCard(c: Comment, meta: Omit<SideMeta, 'trap' | 'draft'>, at: { x: number; y: number }): DraftCard {
  return { id: uid(), text: c.text.trim(), kind: c.kind, src: 'side', side: { ...meta, trap: c.trap.trim(), draft: true }, x: at.x, y: at.y, stack: [], t: Date.now() }
}
export function keepCard<T extends { side?: SideMeta }>(c: T): T {
  if (!c.side) return c
  const { draft: _draft, ...rest } = c.side
  return { ...c, side: rest }
}

// --- challenge (Nicole 2026-12-08): the person drags a line from a voice's card
//   to an empty spot: they write their own view, the voice answers once (agrees, or pushes back), then a conclusion card;
//   to another voice's card: the two voices talk it over (3–4 turns), then a conclusion card.
// The conclusion is a draft like a side comment (Keep / Discard); the exchange is read in the left pane.
// agree: one point of the person's view the voice agrees with; differ: one point it sees differently, '' when it has none (Nicole 2026-12-09)
export type ChallengeReply = { verdict: 'agree' | 'push'; reply: string; kind: 'DE' | 'NEXT'; agree: string; differ: string }
// common: what both voices accept; a, b: each voice's case where they differ most
export type DebateReply = { point: string; turns: { who: 'a' | 'b'; text: string }[]; kind: 'DE' | 'NEXT'; common: string; a: string; b: string }
export const CONCLUSION_WORDS = 40
// the prompt asks for a length (ASK) and the check allows a little more (WORDS): the AI writes a little over whatever it is asked
// (real-AI test, Nicole 2026-12-09: raising the asked length only made the answers longer), so the slack saves a rewrite
export const ASK = { point: 20, turn: 45, position: 14, issue: 20 }
export const POINT_WORDS = 25 // a voice's agree / differ point
export const TURN_WORDS = 50 // one turn of a two-voice exchange
export const ISSUE_WORDS = 28 // what two voices argue about
export const POSITION_WORDS = 18 // a two-voice conclusion: the common point and the two positions together stay about as long as one conclusion
const CONCEDE = both(/^\W*(fair|agreed|true|right|exactly|good point|you'?re right|you are right|i agree)\b/i, /^[\s「『，。]*(說得對|有道理|同意|沒錯|確實|你說得對|我同意|的確)/)
const REASON = both(/\b(because|since|convinc\w*|point about|right that|right about|you said)\b/i, /(因為|既然|說服|你提到|你說的|這一點|那一點)/)
const SIDING = both(/\b(wrong|mistaken?|naive|clearly|obviously|only sensible)\b/i, /(錯了|搞錯|天真|顯然|很明顯|唯一合理)/)
// the voices' lines: no orders, no clinical words, no judging, kept short; the conclusion is a calm, shared view (no questions)
function lineProblems(text: string, what: string, max: number, q: number): string[] {
  const out: string[] = []
  if (!text.trim()) out.push(`empty ${what}`)
  if (words(text) > max) out.push(`${what} over ${max} words`)
  if (CLINICAL.test(text)) out.push(`clinical or analysis word in ${what}`)
  if (ADVICE.test(unquoted(text))) out.push(`advice word in ${what}`)
  out.push(...problems(unquoted(text), { maxQ: q }).filter((p) => !p.startsWith('strong advice') && !p.startsWith('clinical') && !p.startsWith('analysis')).map((p) => `${p} (${what})`))
  return out
}
export function challengeProblems(r: ChallengeReply, persona?: string): string[] {
  const lim = commentLimit(persona)
  return [
    ...(r.verdict !== 'agree' && r.verdict !== 'push' ? ['bad verdict'] : []),
    ...(r.kind !== 'DE' && r.kind !== 'NEXT' ? ['bad kind'] : []),
    ...lineProblems(r.reply, 'reply', lim.words, 1),
    ...lineProblems(r.agree, 'agree point', POINT_WORDS, 0),
    ...(r.differ?.trim() ? lineProblems(r.differ, 'differ point', POINT_WORDS, 0) : []),
    ...(r.verdict === 'push' && !r.differ?.trim() ? ['pushes back but names no point of difference'] : []),
  ]
}
export function debateProblems(r: DebateReply): string[] {
  const out: string[] = []
  if (!r.point?.trim()) out.push('empty point')
  else if (words(r.point) > ISSUE_WORDS) out.push(`point over ${ISSUE_WORDS} words`)
  if (r.turns.length < 3 || r.turns.length > 4) out.push('3 or 4 turns, please')
  if (r.turns.some((t, i) => t.who !== (i % 2 ? 'b' : 'a'))) out.push('the turns must take turns, starting with a')
  // in the turns "you" is the other voice, not the person (who is "they"): granting a point ("You are right that…") is not judging them
  r.turns.forEach((t, i) => out.push(...lineProblems(t.text, `turn ${i + 1}`, TURN_WORDS, 1).filter((p) => !p.startsWith('judges the person'))))
  // giving in is fine, but it names the point that convinced it (Nicole 2026-12-08)
  r.turns.forEach((t, i) => i > 0 && CONCEDE.test(t.text) && !REASON.test(t.text) && out.push(`turn ${i + 1} gives in without saying which point convinced it`))
  if (r.kind !== 'DE' && r.kind !== 'NEXT') out.push('bad kind')
  out.push(...lineProblems(r.common, 'common point', POSITION_WORDS, 0), ...lineProblems(r.a, 'position a', POSITION_WORDS, 0), ...lineProblems(r.b, 'position b', POSITION_WORDS, 0))
  if (Math.abs(words(r.a) - words(r.b)) > 4) out.push('the two positions differ in length')
  if (SIDING.test(r.a) || SIDING.test(r.b)) out.push('a position takes sides')
  return out
}
// a debate problem that only asks for a rewrite (the last answer is still used if the rewrite fails too).
// An advice word in a turn (the voices talking to each other) is one of them (Nicole 2026-12-09: not blocked); in the three points for the person it still blocks
export const softDebate = (p: string) => /words|questions|turns|gives in|length|takes sides/.test(p) || /^advice word in turn \d+$/.test(p)
// a two-voice conclusion's text, one point a line: the common point, then both positions (or the one kept); an older card's cue last
export const AGREED = t('Both agree', '雙方都同意')
export function splitText(sp: Split, na: string, nb: string): string {
  const both = !sp.kept || sp.kept === 'both'
  return [sp.common && `${AGREED}: ${sp.common}`, sp.kept !== 'b' && `${na}: ${sp.a}`, sp.kept !== 'a' && `${nb}: ${sp.b}`, both && sp.cue].filter(Boolean).join('\n')
}
// a conclusion card's points, one a line (Nicole 2026-12-09): a two-voice card's common point and both cases; a voice's answer to the
// person's view: what it agrees with, and what it sees differently (if anything). null: an older card that is one plain text
export type Point = { who: string; text: string }
export function pointsOf(m: SideMeta): Point[] | null {
  const y = m.synth
  if (!y) return null
  const [na, nb] = [personaName(m.persona, m.custom), personaName(y.with as Persona, y.withCustom)]
  if (y.split) {
    const sp = y.split
    return [sp.common && { who: AGREED, text: sp.common }, sp.kept !== 'b' && { who: na, text: sp.a }, sp.kept !== 'a' && { who: nb, text: sp.b }, (!sp.kept || sp.kept === 'both') && sp.cue && { who: '', text: sp.cue }].filter((x): x is Point => !!x)
  }
  if (y.agree) return [{ who: t(`${na} agrees`, `${na}同意`), text: y.agree }, ...(y.differ?.trim() ? [{ who: t(`${na} sees it differently`, `${na}看法不同`), text: y.differ }] : [])]
  return null
}
// the points kept: those picked, or all when none were picked
export const keptPoints = (m: SideMeta) => {
  const all = pointsOf(m) ?? []
  const pick = m.synth?.pick
  return pick?.length ? all.filter((_, i) => pick.includes(i)) : all
}
export const pointsText = (ps: Point[]) => ps.map((p) => (p.who ? `${p.who}: ${p.text}` : p.text)).join('\n')

// the conclusion as a draft card next to the card it came from (the person's own card, or the voice that was challenged)
export function conclusionCard(text: string, kind: 'DE' | 'NEXT', meta: Omit<SideMeta, 'trap' | 'draft'> & { synth: Synth }, at: { x: number; y: number }): DraftCard {
  return { id: uid(), text: text.trim(), kind, src: 'side', side: { ...meta, trap: '', draft: true }, x: at.x, y: at.y, stack: [], t: Date.now() }
}
