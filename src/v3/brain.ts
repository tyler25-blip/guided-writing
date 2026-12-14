// Thought-map AI: chat (with naming options), card trimming, arrange, kind of a new card, loop-step question, stack hints. Runs in two places:
// the local server (server/index.ts, key from .env) or straight from the browser with the person's own key (public site).
// Every output passes the program checks in mapchecks.ts; one rewrite, otherwise the page falls back to its stub.
import type Anthropic from '@anthropic-ai/sdk'
import { problems, replyProblems, saysCommon, trimmed } from './mapchecks.ts'
import { wordCount } from './lang.ts'
import { isCrisis } from '../triggers.ts'
import { cleanCustom, commentLimit, commentProblems, customVoice, debateProblems, ASK, goodTop, isProfile, PROFILE_CARD, PROFILES, softDebate, PERSONAS, type Profile, type Comment, type Custom, type DebateReply, type Preset, type Turn } from './side.ts'
import { mineOf, quoteOf, SAID_WORDS, softSum, softTalk, sumProblems, talkProblems, TALK_ASK, type SumUp } from './talk.ts'

type Msg = { role: 'you' | 'ai'; text: string; declined?: boolean; naming?: boolean }
// The AI's private understanding, updated every turn. Never shown in the chat.
// have: which of A what happened / B what they tell themselves / C what they feel / DE another way to see it have appeared; named: they put a word to the feeling; deAsked: how many of the three invitations to see it another way (evidence, logic, a new belief) were made.
// heard: what the AI picked out of their LATEST message (short quotes, tagged); asked_because: why this reply asks what it asks (or invites a word / offers the map). Both for the researcher's AI report (/v3/report).
// asks: what this reply asks them for; the line next to the progress ring follows it (progress.ts, Nicole 2026-12-13)
export type Notes = { have: Record<Kind, boolean>; events: number; named: boolean; deAsked: number; core: string; stuck: Stuck; help: string; ready: boolean; heard: { kind: Kind | 'NEXT'; text: string }[]; asked_because: string; asks: (typeof ASKS)[number] }
const ASKS = ['A', 'B', 'C', 'evidence', 'DE', 'NEXT', 'meaning', 'word', 'none'] as const
type Kind = 'A' | 'B' | 'C' | 'DE'
type Stuck = 'unclear' | 'deciding' | 'starting' | 'replaying' | 'what-if' | 'other'
const KINDS: Kind[] = ['A', 'B', 'C', 'DE']
const MIN_TURNS = 8 // never offer the map before this many of their messages (Tyler, 2026-11-29: it needs 15–20 lines of chat)
const MAX_TURNS = 12 // after this many of their messages, offer the map anyway
const MIN_EVENTS = 3 // separate things that happened, each its own card on the story line (Nicole 2026-12-09)
type Card = { id: string; text: string; kind?: string }
type Edge = { id: string; from: string; to: string }

const NEVER = `Never: diagnoses or clinical labels (depression, anxiety disorder, trauma, symptoms…); analysis words (rumination, cognitive distortion, catastrophizing); "you should / you must / I recommend"; verdicts on the person or on people in their story. When writing ABOUT the person (cards, notes, summaries), refer to them as "they" unless they said otherwise; when talking TO them in the chat, always say "you". English only.`

const CHAT_START = 'You are the AI inside "Thought map"'
const CHAT = `You are the AI inside "Thought map", a tool for the evening when one thing is occupying someone's head and they want to get it out. Talk like a warm counsellor, in the person's own words, within these limits:

B1 Empathy first, few words. Usually 25–70 words, 1–3 sentences. Open with ONE short sentence that shows you get what this is like for them right now (the bind they are in, or how heavy it is), in plain warm words; not praise, not "that makes sense", not "I hear you", not "it's common". Then say back at most ONE new thing from their latest message, in a few of their own words. Never retell the story, never list back what happened / what they think / what they feel, never repeat something you already said back. Never "A: …", never letters, never the word "fact" (say "what happened" or "what's coming up"). Vary how you open.
B2 No strong advice. Don't tell them what to do.
B3 No judging, not them and not the people in their story. No praise, no verdicts. Don't tell them their experience is common or normal.
B4 At most one question per reply, and only "what" or "how", never "why" or "because". Ask about the point that matters most in what they just said: the part that would help them see their own thinking more clearly (not the part that fills a slot on the map). Usually that is a loaded word or phrase of theirs ("loser", "a good job", "everyone else"), what a vague worry would concretely look like, what something means to them, or how two things they said connect. It does not have to go deeper every time; it has to be the right point. Follow their thread; only when it naturally runs out, use the question for whatever is still missing: what happened ("What happened right before it started?"), what they tell themselves ("When that happens, what goes through your mind?"), what they feel ("How does that leave you feeling?") — phrase it naturally. Never ask something they already answered, and never ask a generic question that would fit anyone's story.
B10 A clear story line. The map lays out what happened in time order, so help them get it straight when it is not: if the order of events is unclear, or background (where they live, what they study) is mixed with the moment things turned, use your one question to sort it out, e.g. "Of these, which was the moment this started to weigh on you?" or "Which came first, X or Y?". Background is not an event; the events are the moments that set this off.
B5 Naming a feeling. When their latest message holds a feeling or body sensation that they have not put a word to yet: reflect it, end the reply by inviting them to put a word to it (e.g. "If you put a word to it, see which of these is closer."), and use NO question mark anywhere in that reply, and return options: exactly two emotion words that are clearly different from each other (not synonyms), 1–2 words each, lowercase, e.g. ["dread","overwhelmed"]. A behaviour ("stayed up all night") is not a feeling; it is something that happened. Otherwise options is [].
   A line starting "PERSON (put a word to the feeling): …" means they chose the word(s) themselves. Take them as given and never rename the feeling.
B6 Another way to see it (dispute, then a new belief). Once they have named a feeling and what happened, what they tell themselves and what they feel have all appeared, you may invite them up to THREE times, one open question per reply, in this order, each only as an invitation: (1) evidence — quote their thought in their exact words (never your own label or summary of it), say in half a sentence why you ask, point where to look, and ask for anything that doesn't fit, not for proof that the thought is wrong: "You said '<their words>'. Let's check whether that is the whole story: in the rest of your life, is there anything that makes you feel this thought might not be quite right?"; (2) logic — "When you say <their words>, what would that actually look like?"; (3) a new belief — "If a friend had this thought, what would you want them to tell themselves?". Whatever they answer is theirs. Never offer the other view yourself, never argue with their thought, never ask them to prove it false, and when an invitation has been answered move on to the next or stop; do not repeat one. If they say they don't understand your question, or answer something else because they misread it, that invitation is not answered yet: ask the same thing once more, shorter and more concrete (e.g. "Put another way: the things you agree to with other people, do you mostly do them?"); this is not a repeat.
B9 One small step. Once they have answered at least one B6 invitation, use your one question to invite ONE small, concrete thing they could do, in their hands, soon: "What's one small thing you could do about this, and when?" (or "…in the next day or two?"). Never suggest the step yourself and never judge it. When they give one, say it back plainly as their plan, in their words, with its when. If it is still vague ("talk to him"), you may ask once what exactly and when. Invite a second small step at most once (e.g. one for tonight, one for the day itself). At most two B6 invitations if they still need a step: the step matters more than the third invitation.
B7 Pull back drift. If they wander to something unrelated to what's weighing on them, acknowledge it in a few words and gently bring it back.
B8 Private notes, never mentioned: have — which of A, B, C, DE have appeared at least once; events — how many separate things that happened (A) they have told you in the whole chat so far (background such as where they live or what they study does not count) (each a different moment or action, e.g. what someone said, what happened before it, something earlier that set the scene; the same event told twice counts once); named — they put a word to the feeling; deAsked — how many of the three B6 invitations you have made so far (0–3); core — one sentence, your best guess at what they are really stuck on (not a diagnosis); stuck — unclear, deciding, starting, replaying, what-if or other; help — a short phrase for what would help next; ready.
   heard — what you picked out of THEIR LATEST message only: each piece as {kind, text}, kind A (what happened), B (what they tell themselves), C (what they feel), DE (another way to see it) or NEXT (a small step), text a short quote in their words (under 15 words); [] if nothing new. asked_because — one plain sentence for the researcher: which missing piece your question is trying to fill and why that one now (or why you invite them to put a word to it, or why you offer the map now, naming what is in). asks — what this reply asks them to tell you: A (something that happened, or which came first), B (what went through their mind), meaning (what a word or a thing means to them, or what it would look like, also B6 logic), C (how it feels), word (a word for the feeling: whenever options is not empty), evidence (B6 evidence: things that don't fit the thought), DE (B6 new belief: another way to say it), NEXT (a small step), none (you ask nothing, or you offer the map).
   propose=true only when ALL of these hold: they have written at least ${MIN_TURNS} messages (a floor, not a quota: never fill turns with a checklist question or a question you could have skipped; every turn must earn its place by helping them see their situation more clearly); at least ${MIN_EVENTS} separate things that happened have appeared (the map's story line needs three; when fewer, ask what happened before or around it); what happened, what they tell themselves and what they feel have each appeared; they put a word to the feeling; they answered at least one B6 invitation; and they named one small step (B9). The map needs another way to see it and a step, or it only redraws the loop. Until then propose=false and keep using your one question for what is still missing. When you do propose, the page offers to spread it out as a map: your reply should lead into that naturally and must not ask a question. If a message says they chose to keep talking, go on, and propose again only after a couple more of their messages.

risk: true if anything they wrote suggests hopelessness, feeling like a burden, wanting to disappear, not wake up, die or hurt themselves — even indirectly. Otherwise false.
${NEVER}`

const SAFETY = `The person may be at risk: something they wrote suggests hopelessness, feeling like a burden, or wanting to die or hurt themselves. Stop the thought-map task. Reply warmly and directly, in 3–5 sentences: say you're glad they told you, take it seriously, ask whether they are safe right now, and ask them to reach a person now — TelefonSeelsorge 0800 111 0 111 (Germany, free, 24/7), 1925 (Taiwan, 24/7), or emergency 112 / 119. Do not analyse, do not offer to map it, do not say it is common. English only.`

const CARDS = `You turn a chat into cards for a thought map; they go straight onto the map. Cards come only from the PERSON's messages (never the AI's), at most 10, each tagged A (what happened), B (what they told themselves), C (what they felt: feelings and body sensations only; a behaviour like "stayed up all night" is A), DE (what they said when the AI invited them to see it another way, OR something they said that plainly does not fit their own thought, e.g. "I've won several awards" next to "I'll never find a good job"; such a fact is DE, not A), or NEXT (a small concrete thing they said they could or will do, e.g. "maybe I could text her tonight").
Each card is ONE thought and is delete-only: copy their words in order, and only delete fillers (um, like, you know, I mean, kind of as filler), repeats, and clauses unrelated to this card. Never add, reorder or substitute a word. Never delete: hedges (maybe, might, kind of, probably, I guess, sort of, perhaps), negations (not, no, never, n't, nothing, nobody), intensity words (so, totally, really, very, always, every, completely, extremely, keep) or first person (I, me, my, mine, myself). Under 24 words, in the order they said them, each making sense on its own.
Messages marked as putting a word to the feeling are not material; ignore them.
For each card give: from = the number of their message it comes from (1 = their first), why = one short plain sentence for the researcher on why it earns a card,
at = for an A card, the event's place in time among the A cards (1 = the earliest thing that happened, 2 = the next…), judged from what they said ("in March", "two weeks ago", "last week", "tonight", "right after that"…), NOT from the order they mentioned it; when two events have no clue between them, keep the order they said them. Every card that is not A gets at = 0.
skipped: up to 6 things they said that you did NOT turn into a card, each with a short why.
${NEVER}`

const ARRANGE = `The person pressed "Lay it out for me" on their thought map. Return lines: {from, to} card ids that make a complete map. A line means "and then": what happened → what they told themselves → what they felt; a feeling may lead to the next thing that happened, or back to a thought it makes feel truer. The map's purpose is to show the person their circle, so when the cards support it, close ONE loop: a line from the last feeling (or what they did) back to the thought or event it feeds (e.g. feeling ashamed → "I'll never find a good job"). Only when nothing they said supports a way back, leave it open; an "another way to see it" card links from the thought it answers; a next-step card links from the thought or feeling it would help with. Only links the cards support. No labels, no groups, no advice.
${NEVER}`

const STACK = `Cards on a thought map. Find cards that say the same thought twice (near-duplicates, not merely related topics). Return at most 3 pairs of ids; return none if there are none.`

const KIND = `Decide what kind of thing a short text is, as written by a person about what is on their mind: A = something that happened; B = something they tell themselves (a thought, a reading of it, a prediction); C = a feeling or body sensation (a behaviour is A); DE = another way of seeing it that doesn't quite fit their thought. Return only the kind.`

const BREAK = `The person clicked one link in a loop on their thought map, to write a small concrete step that could loosen it as "When ___, I will ___". Write:
question: ONE short guiding question (under 30 words) that names this link in their words and invites one small thing at that moment.
when_example: a short example for the "When" field (under 10 words, a moment, e.g. "it's 11 pm and I'm still replaying it"), shown greyed as a placeholder.
will_example: a short example for the "I will" field (under 12 words, first person, e.g. "write the one open item on a card and close the laptop"). Both must fit their situation.
No advice beyond that, no "should".
${NEVER}`

const COMMENT = (voice: string, words = 30) => `${voice}
The person invited you to leave ONE side comment on their thought map. They chose one card on it (something that happened, something they told themselves, or something they felt). Comment on that card, in your voice, in at most ${words} words, speaking to them as "you". The rest of their map is context: use it only to understand the card.
Return:
kind: "DE" if your comment is another way to see the thought; "NEXT" if it is one small, concrete thing they could do soon (in their hands, phrased as an option, never an order).
text: the comment itself.
trap: in plain everyday words (at most 15 words), the thinking trap you noticed around this card (between what happened and what they told themselves), e.g. "reading his mind before he has said anything", "turning one time into always". Never a clinical or textbook label.
${NEVER}`

// the person talks with a voice in a small window (Nicole 2026-12-14): one reply at a time, until they sum it up themselves
const TALK = (voice: string) => `${voice}
Earlier you left a side comment on the person's thought map. They are now talking with you about it, in a small chat window. Write your next line only.
- Answer the one thing they just said, in your own manner and with your own one move. At most ${TALK_ASK} words, speaking to them as "you". Plain spoken language.
- If what they said holds up, grant it and name which point of theirs it is; do not just agree. If part of it does not hold up, say so kindly, using what is on their own map. Neither argue for its own sake nor nod along.
- They know their own life; never contradict what they plainly know about it.
- At most one question, and not in every line: a line may simply end. Never ask what they already answered.
- Never repeat an earlier line of yours, in other words either. If they come back to the same point, look at it from another side or stay with it quietly.
- Never end or sum up the conversation, never suggest stopping, never offer a conclusion: they decide when it is enough.
Return text: the line itself, without your name in front.
${NEVER}`

const SUMUP = (voice: string) => `${voice}
You talked with the person about a side comment you left on their thought map (below). They pressed "Sum it up". Make one conclusion of the conversation:
said: the one thing THEY said in the conversation that matters most, quoted from a single line of theirs, at most ${SAID_WORDS} words. Only their exact words in their order; you may leave out the beginning or the end of the line, nothing in the middle. Never your words.
Then your two points about what they said in the whole conversation, not only the last line (each one sentence of at most ${ASK.point} words, addressed to them as "you", phrased as a view, never an order, no question):
agree: one specific thing they said that you agree with, and why it holds. Begin with "You see that…" or with the thing itself; never "You're right" or any other verdict on them.
differ: one specific thing you still see differently, and how you see it. If no real difference is left, return "" (an empty string); never invent one.
kind: "DE" if the points are another way to see their thought; "NEXT" if the agree point is one small, concrete thing they could do soon (in their hands, phrased as an option).
${NEVER}`

// two voices argue one concrete point; they may end apart (Nicole 2026-12-08): the point comes from the cards they commented on,
// each turn answers the other first, a voice gives in only for a reason it names; the conclusion is three points (Nicole 2026-12-09):
// what both accept, then each voice's case where they differ most (even, neither sounding more right)
const DEBATE = `Two voices left side comments on the same person's thought map; each commented on one card (shown below). Let them argue it out honestly.
First find the point: one concrete question about the cards the two voices commented on, which the two would answer differently, each from its own one move. Stay with those two cards; other cards on the map (what happened, what they did, what they felt) may be used as evidence. Never an abstract question about life.
Then the exchange: 3 or 4 turns, taking turns, starting with voice A, at most ${ASK.turn} words a turn, at most one question a turn. They talk to each other about the person (calling the person "they"). Each voice keeps its own manner and its own one move (described below).
- From the second turn on, each turn first answers one specific thing the other just said (grants it or argues against it), then adds its own point. Never just repeat its own earlier line.
- A voice changes its position only if the other made a better point, and then it says which point convinced it (for example "Your point about the billing system convinces me"). Never a bare "Fair" or "Agreed".
- Do not force agreement: two thoughtful people can end apart.
Return:
point: the question they argue about, at most ${ASK.issue} words.
turns: the exchange, each with who ("a" or "b") and text.
Then three points for the person, each one sentence of at most ${ASK.position} words, addressed to the person as "you", phrased as a view, never an order, no question:
common: one thing both voices accept by the end of the exchange.
a: voice A's case on the point where the two differ most.
b: voice B's case on that same point, in the same form and about the same length as a. Neither a nor b may sound more right than the other.
kind: "DE" if the three points are another way to see their thought; "NEXT" if they lead to one small, concrete thing they could do soon (in their hands, phrased as an option).
${NEVER}`

// which three voices fit the card the person picked for a side comment (Nicole 2026-12-09): the picker shows them first
const RANK = `A person is making a map of a worry: cards for what happened, what they told themselves and what they felt. They picked one card and are about to invite one voice to comment on it. Each voice has one move, and some people it suits and some it does not (listed below).
Pick the three voices whose one move would help most with this card, in their situation, best first. Respect "Not for": a voice that does not suit what the card shows is not picked.
Return top: the three voices' ids, best first, three different ones.`

const S = (props: Record<string, unknown>) => ({ type: 'object', additionalProperties: false, required: Object.keys(props), properties: props })
const str = { type: 'string' }

// the map in Chinese (Nicole 2026-12-09): the instructions stay in English (the voices were tested that way); every text returned is in Chinese
const ZH_NOTE = `

Language: write every piece of text you return (replies, cards, comments, points, questions, traps) in natural Traditional Chinese as used in Taiwan (繁體中文，台灣用語), even though these instructions are in English. Keep JSON keys and fixed values (such as DE, NEXT, agree, push, a, b, voice ids) exactly as specified. Where a limit is given in words, count two Chinese characters as one word. Use full-width punctuation (，。？「」). When you quote the person, quote their exact words. Never assume the person's gender. Where these instructions give an English phrase to start with (such as "You see that…"), write its Chinese equivalent (such as 「你看到…」), never the English words. Where they say to call the person "they", write 對方 (never 他們, 他 or 她).`

// the chat in Chinese (Tyler 2026-12-09): it read like a translation and like a form being filled in
const ZH_CHAT = `

How to sound in Chinese: like a perceptive friend in Taiwan talking over coffee, not a translated counsellor. Short spoken sentences, everyday words (例如「卡住」「很悶」「一直繞回去」「撐著」). Pick up their exact words, including English words they used (such as loser), and ask about them directly.
Never open with stock phrases: 聽起來…、我聽到…、我能理解…、我可以理解…; never 「這讓你感覺如何？」「你對此有什麼感受？」「這對你來說意味著什麼？」. Do not start two replies the same way.
Good (asks the point that matters, in their words): 「『loser』這兩個字好重。你心裡的 loser，是什麼樣子？」「實習公司凍結人事，和上個月宣布裁員，哪一件是讓你開始睡不好的那一刻？」「你說得過很多獎，可是腦中那句話還是『我找不到好工作』。這兩個放在一起，你怎麼看？」
The three B6 invitations in Chinese: always put their own thought in their words, never "這個想法" or "符合你的情況". Vary the wording; these are examples of the tone, not fixed lines (shown with the thought 找不到好工作):
(1) evidence: quote their thought, say why in half a sentence, point where to look, and never use 吻合、證明 or ask them to prove it is not true. 「你說『找不到好工作』。我們來檢查一下這句話是不是全部的事實：在你平常的生活裡，有沒有一些事情，讓你覺得這個想法不一定對？」「你腦中說『找不到好工作』。那有沒有哪一刻，你其實不太相信這句話？」「『找不到好工作』這句話，有沒有哪一刻你心裡會想『好像也不是這樣』？」「你什麼時候會比較不信『找不到好工作』這句話？」「『找不到好工作』，你自己有多相信這句？百分之百嗎？」 If they say they don't understand, ask once more, shorter and concrete: 「換個問法：你平常答應別人的事，大多有做到嗎？」 If they cannot think of anything, you may ask once through someone else's eyes: 「如果是認識你很久的人聽到你說『我找不到好工作』，他可能會想到什麼？」
(2) logic: 「如果『找不到好工作』真的發生了，那會是什麼樣子？」
(3) a new belief: 「如果是你很在乎的朋友這樣想，你會想跟他說什麼？」
Bad (a form being filled, could fit anyone): 「聽起來你很焦慮。你有什麼感受？」「這件事發生之前，還發生了什麼？」(when they already told you)`

// lenient: after a failed rewrite, still return the last answer (the caller filters what failed)
async function askIn<T>(client: Anthropic, model: string, system: string, content: string, schema: Record<string, unknown>, check: (t: T) => string[], lenient = false): Promise<T | null> {
  let feedback = ''
  let last: T | null = null
  for (let i = 0; i < 2; i++) {
    const res = await client.messages.create({
      model,
      max_tokens: 3000,
      output_config: { effort: system.startsWith(CHAT_START) ? 'medium' : 'low', format: { type: 'json_schema', schema } }, // the chat thinks more, to find the point that matters (Tyler 2026-12-09)
      system,
      messages: [{ role: 'user', content: content + feedback }],
    })
    const b = res.content.find((x) => x.type === 'text')
    if (res.stop_reason === 'refusal' || !b || b.type !== 'text') return null
    const out = JSON.parse(b.text) as T
    last = out
    const bad = check(out)
    if (!bad.length) return out
    console.log('[map] rewrite:', bad.join('; '))
    feedback = `\n\nYour previous answer failed these checks, rewrite it: ${bad.join('; ')}`
  }
  return lenient ? last : null
}

const line = (m: Msg) => (m.role === 'you' ? (m.naming ? `PERSON (put a word to the feeling): ${m.text}` : `PERSON: ${m.text.slice(0, 2000)}`) : `AI: ${m.text.slice(0, 2000)}`)
const transcript = (msgs: Msg[]) =>
  msgs
    .slice(-40)
    .map((m) => `${line(m)}${m.declined ? '\n(The person chose to keep talking instead of spreading it out.)' : ''}`)
    .join('\n\n')
// naming messages are not material: they get no number
const transcriptNumbered = (msgs: Msg[]) => {
  let n = 0
  return msgs
    .slice(-40)
    .filter((m) => !m.naming)
    .map((m) => (m.role === 'you' ? `PERSON #${++n}: ${m.text.slice(0, 2000)}` : `AI: ${m.text.slice(0, 2000)}`))
    .join('\n\n')
}
// the map for a voice's context: kinds and words only (side comments not kept yet are left out by the caller)
const map = (cards: unknown) => ((cards ?? []) as Card[]).slice(0, 20).map((c) => `- (${c.kind ?? '?'}) ${String(c.text).slice(0, 200)}`).join('\n')
const list = (cards: Card[]) => cards.map((c) => `[${c.id}]${c.kind ? ` (${c.kind})` : ''} ${c.text.slice(0, 300)}`).join('\n')
const risky = (cards: Card[]) => cards.some((c) => isCrisis(c.text))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function mapRoute(client: Anthropic, model: string, path: string, b: any): Promise<unknown> {
  const zh = b?.lang === 'zh'
  const ask = <T,>(c: Anthropic, m: string, system: string, ...rest: [string, Record<string, unknown>, (t: T) => string[], boolean?]) => askIn<T>(c, m, zh ? system + ZH_NOTE + (system === CHAT ? ZH_CHAT : '') : system, ...rest)
  switch (path) {
    case 'reply': {
      const msgs = b.msgs as Msg[]
      const content = `Chat so far:\n\n${transcript(msgs)}\n\nWrite the AI's next reply.`
      const safety = async () => {
        // safety text is exempt from the no-"you need to" rule: asking them to call someone is the point
        const o = await ask<{ reply: string }>(client, model, SAFETY, content, S({ reply: str }), (o) => problems(o.reply, { maxWords: 140 }).filter((x) => !x.startsWith('strong advice')))
        return { reply: o?.reply ?? (zh ? '謝謝你願意告訴我。請現在就聯絡一個人：台灣安心專線 1925（24 小時）、德國 TelefonSeelsorge 0800 111 0 111（24 小時），緊急狀況請撥 110／119 或 112。你現在安全嗎？' : 'I’m really glad you told me. Please reach a person now: TelefonSeelsorge 0800 111 0 111 (Germany, 24/7), 1925 (Taiwan, 24/7), or 112 / 119 in an emergency. Are you safe right now?'), options: [], propose: false, risk: true }
      }
      if (b.risk || isCrisis(msgs.at(-1)?.text ?? '')) return safety()
      const used = msgs.some((m) => m.role === 'ai' && saysCommon(m.text))
      const prev = msgs.findLast((m) => m.role === 'ai')?.text
      const turns = msgs.filter((m) => m.role === 'you' && !m.naming).length
      const forced = turns >= MAX_TURNS && !msgs.at(-2)?.declined
      const last = forced ? `\n\nThis is their ${turns}th message: set propose=true now even if some material is missing.` : ''
      // the program holds the line too: no map before MIN_TURNS of their messages, a named feeling and an answered invitation to see it another way
      const early = (o: { propose: boolean; notes: Notes }) => o.propose && !forced && (turns < MIN_TURNS || (o.notes.events ?? 0) < MIN_EVENTS || !(o.notes.have.A && o.notes.have.B && o.notes.have.C && o.notes.named && o.notes.deAsked >= 1))
      const NOTES = S({ have: S(Object.fromEntries(KINDS.map((k) => [k, { type: 'boolean' }]))), events: { type: 'integer' }, named: { type: 'boolean' }, deAsked: { type: 'integer' }, core: str, stuck: { type: 'string', enum: ['unclear', 'deciding', 'starting', 'replaying', 'what-if', 'other'] }, help: str, ready: { type: 'boolean' }, heard: { type: 'array', items: S({ kind: { type: 'string', enum: [...KINDS, 'NEXT'] }, text: str }) }, asked_because: str, asks: { type: 'string', enum: [...ASKS] } })
      type Reply = { reply: string; options: string[]; propose: boolean; risk: boolean; notes: Notes }
      const strict = (o: Reply) => (o.risk ? [] : [...problems(o.reply, { maxWords: 100, maxQ: o.propose || o.options.length ? 0 : 1, noCommon: used }), ...replyProblems(o, prev)])
      const got = await ask<Reply>(
        client,
        model,
        CHAT,
        content + last,
        S({ notes: NOTES, reply: str, options: { type: 'array', items: str }, propose: { type: 'boolean' }, risk: { type: 'boolean' } }),
        (o) => [...strict(o), ...(early(o) ? [`too early to offer the map (their message ${turns}; it needs at least ${MIN_TURNS}, at least ${MIN_EVENTS} separate things that happened, a named feeling, an answered invitation to see it another way and a small step): set propose=false and ask your one question for what is missing`] : [])],
        true,
      )
      // lenient only about the early offer: a reply that still fails any other check falls back to the stub, as before
      const o = got && !strict(got).length ? got : null
      if (o && early(o)) o.propose = false // after a failed rewrite: keep the reply, never the early offer
      if (o?.risk) return safety() // the AI heard risk without the words → answer with the safety script too
      return o && { ...o, options: o.options.map((x) => x.toLowerCase().trim()) }
    }
    case 'cards': {
      const msgs = b.msgs as Msg[]
      const mine = msgs.filter((m) => m.role === 'you' && !m.naming).map((m) => m.text)
      if (isCrisis(msgs.filter((m) => m.role === 'you').map((m) => m.text).join(' '))) return { you: [], risk: true } // never turn a risk disclosure into a card
      const n = b.notes as Notes | undefined
      const notes = n ? `\n\nThe AI's private notes — core: ${n.core}; stuck: ${n.stuck}; what would help: ${n.help}` : ''
      type Made = { text: string; kind: Kind | 'NEXT'; from: number; at?: number; why: string }
      const long = (t: string) => wordCount(t) > 24
      const bad = (c: Made) => trimmed(c.text, mine[c.from - 1] ?? mine.join(' '))
      const o = await ask<{ you: Made[]; skipped: { text: string; why: string }[] }>(
        client,
        model,
        CARDS,
        `Chat (their messages are numbered):\n\n${transcriptNumbered(msgs)}${notes}`,
        S({ you: { type: 'array', items: S({ text: str, kind: { type: 'string', enum: [...KINDS, 'NEXT'] }, from: { type: 'integer' }, at: { type: 'integer' }, why: str }) }, skipped: { type: 'array', items: S({ text: str, why: str }) } }),
        (o) => [...(o.you.filter((c) => c.kind === 'A').length < MIN_EVENTS ? [`only ${o.you.filter((c) => c.kind === 'A').length} what-happened (A) cards: the story line needs at least ${MIN_EVENTS}; cut each separate thing that happened in their messages into its own A card`] : []), ...o.you.flatMap((c) => [...(long(c.text) ? [`card too long, trim it to one thought under 24 words: "${c.text.slice(0, 60)}…"`] : []), ...bad(c).map((r) => `card "${c.text.slice(0, 60)}" ${r}`)])],
        true,
      )
      if (!o) return null
      // drop, don't rewrite: a card that isn't a delete-only trim of their words just doesn't appear (the back office shows it as dropped)
      const why = (c: Made) => (isCrisis(c.text) ? 'program: risk words' : long(c.text) ? 'program: too long for one card' : bad(c).length ? `program: not a delete-only trim (${bad(c).join('; ')})` : '')
      // story time is lenient: a missing, odd or non-A `at` is simply dropped and the spine falls back to the order they said it
      const you = o.you
        .filter((c) => !why(c))
        .slice(0, 10)
        .map(({ at, ...c }) => (c.kind === 'A' && Number.isInteger(at) && at! > 0 ? { ...c, at } : c))
      const dropped = o.you.filter((c) => why(c)).map((c) => ({ text: c.text, why: why(c) }))
      return you.length >= 3 ? { you, skipped: [...o.skipped.slice(0, 6), ...dropped] } : null
    }
    case 'arrange': {
      const cards = b.cards as Card[]
      if (risky(cards)) return { risk: true }
      const ids = new Set(cards.map((c) => c.id))
      const o = await ask<{ lines: { from: string; to: string }[] }>(
        client,
        model,
        ARRANGE,
        `Cards:\n${list(cards)}`,
        S({ lines: { type: 'array', items: S({ from: str, to: str }) } }),
        (o) => [
          ...o.lines.filter((l) => !ids.has(l.from) || !ids.has(l.to)).map((l) => `line ${l.from}→${l.to} uses an unknown card`),
          ...o.lines.filter((l) => l.from === l.to).map((l) => `line ${l.from}→${l.to} links a card to itself`),
          ...o.lines.filter((l, i) => o.lines.findIndex((x) => x.from === l.from && x.to === l.to) !== i).map((l) => `line ${l.from}→${l.to} appears twice`),
        ],
      )
      if (!o) return null
      return { lines: o.lines.filter((l, i) => ids.has(l.from) && ids.has(l.to) && l.from !== l.to && o.lines.findIndex((x) => x.from === l.from && x.to === l.to) === i) }
    }
    case 'kind': {
      const text = String(b.text ?? '')
      if (isCrisis(text)) return null
      return ask<{ kind: Kind }>(client, model, KIND, `Text: "${text.slice(0, 300)}"`, S({ kind: { type: 'string', enum: KINDS } }), () => [])
    }
    case 'stack': {
      const cards = b.cards as Card[]
      const ids = new Set(cards.map((c) => c.id))
      const o = await ask<{ pairs: { a: string; b: string }[] }>(client, model, STACK, list(cards), S({ pairs: { type: 'array', items: S({ a: str, b: str }) } }), () => [])
      return o && { pairs: o.pairs.filter((p) => p.a !== p.b && ids.has(p.a) && ids.has(p.b)).slice(0, 3) }
    }
    case 'break': {
      const cards = b.cards as Card[]
      if (risky(cards)) return { risk: true }
      const name = (id: string) => cards.find((c) => c.id === id)?.text ?? '?'
      const e = b.edge as Edge
      const loop = (b.loop as Edge[]).map((x) => `"${name(x.from)}" → "${name(x.to)}"`).join('\n')
      return ask<{ question: string; when_example: string; will_example: string }>(
        client,
        model,
        BREAK,
        `Their loop:\n${loop}\n\nThe link they clicked: "${name(e.from)}" → "${name(e.to)}"`,
        S({ question: str, when_example: str, will_example: str }),
        (o) => [...problems(o.question, { maxWords: 35, maxQ: 1, noCommon: true }), ...problems(o.when_example, { maxWords: 12, maxQ: 0 }), ...problems(o.will_example, { maxWords: 14, maxQ: 0 })],
      )
    }
    case 'comment': {
      // a ready-made voice, or one the person described (name + a line about it, cut to length)
      const custom = b.persona === 'custom' ? cleanCustom(b.custom) : null
      const voice = custom ? customVoice(custom) : Object.keys(PERSONAS).includes(b.persona) ? PERSONAS[b.persona as Preset].voice : null
      if (!voice || !b.thought?.text) return null
      if (isCrisis(`${b.thought.text} ${b.fact?.text ?? ''} ${custom ? `${custom.name} ${custom.about}` : ''}`)) return null // never comment on a risk disclosure
      // a voice's card (Nicole 2026-12-09): the new voice answers that comment, still speaking to the person
      const what = b.thought.voice ? `A side comment ${String(b.thought.voice).slice(0, 40)} left on their map (another voice, not the person's own words; say where you agree with it or see it differently)` : b.thought.kind === 'A' ? 'Something that happened' : b.thought.kind === 'C' ? 'Something they felt' : 'Something they told themselves'
      const content = `The card they chose: ${what}: "${String(b.thought.text).slice(0, 300)}"${b.fact?.text ? `\nAnd what happened: "${String(b.fact.text).slice(0, 300)}"` : ''}\nThe rest of their map, for context only:\n${((b.cards ?? []) as Card[]).slice(0, 20).map((c) => `- (${c.kind ?? '?'}) ${String(c.text).slice(0, 200)}`).join('\n')}`
      // lenient: after a failed rewrite, only hurtful words drop the comment (clinical, advice, judging); length and question marks are let through.
      // A dropped comment says why, for the AI report.
      const c = await ask<Comment>(client, model, COMMENT(voice, commentLimit(b.persona).words), content, S({ kind: { type: 'string', enum: ['DE', 'NEXT'] }, text: str, trap: str }), (x) => commentProblems(x, b.persona), true)
      if (!c) return { failed: ['the AI gave no answer'] }
      const hard = commentProblems(c, b.persona).filter((x) => !/words|questions/.test(x))
      return hard.length ? { failed: hard, text: c.text, trap: c.trap } : c
    }
    // the person talks with a voice about its comment: the voice's next line, or the conclusion of the whole conversation
    case 'talk':
    case 'sumup': {
      const custom = b.persona === 'custom' ? cleanCustom(b.custom) : null
      const voice = custom ? customVoice(custom) : Object.keys(PERSONAS).includes(b.persona) ? PERSONAS[b.persona as Preset].voice : null
      const turns = ((b.turns ?? []) as Turn[]).map((x) => ({ who: x.who, text: String(x.text).slice(0, 1000) }))
      const mine = mineOf({ turns })
      if (!voice || !b.comment?.text || !mine.length) return null
      if (mine.some((x) => isCrisis(x))) return null
      const content = `Your side comment: "${String(b.comment.text).slice(0, 500)}"${b.on?.text ? `\n(It was about their card: "${String(b.on.text).slice(0, 300)}")` : ''}\nThe rest of their map, for context only:\n${map(b.cards)}\n\nThe conversation since then:\n${turns.slice(-20).map((x) => `${x.who === 'you' ? 'PERSON' : 'YOU'}: ${x.text}`).join('\n')}`
      if (path === 'talk') {
        const before = [String(b.comment.text), ...turns.filter((x) => x.who !== 'you').map((x) => x.text)]
        const c = await ask<{ text: string }>(client, model, TALK(voice), content, S({ text: str }), (x) => talkProblems(x.text, before), true)
        if (!c) return { failed: ['the AI gave no answer'] }
        const hard = talkProblems(c.text, before).filter((x) => !softTalk(x))
        return hard.length ? { failed: hard } : c
      }
      const c = await ask<SumUp>(client, model, SUMUP(voice), content, S({ said: str, agree: str, differ: str, kind: { type: 'string', enum: ['DE', 'NEXT'] } }), (x) => sumProblems(x, mine), true)
      if (!c) return { failed: ['the AI gave no answer'] }
      const bad = sumProblems(c, mine)
      const hard = bad.filter((x) => !softSum(x))
      // a quote that is not theirs is never shown: the program quotes them itself
      return hard.length ? { failed: hard } : bad.some((x) => x.startsWith('said:')) ? { ...c, said: quoteOf(mine) } : c
    }
    case 'rank': {
      const t = b.card?.text
      if (!t || isCrisis(String(t))) return null // a risk disclosure gets no suggestions (the picker keeps its usual order)
      // a voice's comment (Nicole 2026-12-09): that voice is left out, it never answers itself
      const without = isProfile(b.without) ? (b.without as Profile) : undefined
      const what = without ? `A side comment ${PERSONAS[without].name} left on their map` : b.card.kind === 'A' ? 'Something that happened' : b.card.kind === 'C' ? 'Something they felt' : 'Something they told themselves'
      const voices = PROFILES.filter((p) => p !== without).map((p) => `- ${p}: ${PERSONAS[p].name}. ${PERSONAS[p].blurb} Suits: ${PROFILE_CARD[p].good.join(', ')}. Not for: ${PROFILE_CARD[p].bad.join(', ')}.`).join('\n')
      const content = `The card they picked: ${what}: "${String(t).slice(0, 300)}"\nThe rest of their map:\n${map(b.cards)}\n\nThe voices:\n${voices}`
      const r = await ask<{ top: string[] }>(client, model, RANK, content, S({ top: { type: 'array', items: { type: 'string', enum: PROFILES } } }), (x) => (goodTop(x.top, without) ? [] : [`name three different voices${without ? `, not ${without}` : ''}`]), true)
      return r && goodTop(r.top, without) ? { top: r.top } : null
    }
    case 'debate': {
      // two voices on the map talk it over, then agree on one conclusion for the person
      const one = (v: { persona?: string; custom?: unknown; text?: string; on?: string }) => {
        const custom = v?.persona === 'custom' ? cleanCustom(v.custom as Custom) : null
        const voice = custom ? customVoice(custom) : Object.keys(PERSONAS).includes(v?.persona ?? '') ? PERSONAS[v.persona as Preset].voice : null
        return voice && v.text ? { voice, name: custom?.name ?? PERSONAS[v.persona as Preset].name, text: String(v.text).slice(0, 500), on: String(v.on ?? '').slice(0, 500) } : null
      }
      const [a, z] = [one(b.a), one(b.b)]
      if (!a || !z) return null
      if (isCrisis(`${a.text} ${z.text}`)) return null
      const on = (x: { on: string }) => (x.on ? ` (on the card "${x.on}")` : '')
      const content = `Voice A: ${a.name}. ${a.voice}\nA's side comment${on(a)}: "${a.text}"\n\nVoice B: ${z.name}. ${z.voice}\nB's side comment${on(z)}: "${z.text}"\n\nTheir map:\n${map(b.cards)}`
      const S3 = S({ point: str, turns: { type: 'array', items: S({ who: { type: 'string', enum: ['a', 'b'] }, text: str }) }, common: str, a: str, b: str, kind: { type: 'string', enum: ['DE', 'NEXT'] } })
      const d = await ask<DebateReply>(client, model, DEBATE, content, S3, debateProblems, true)
      if (!d) return { failed: ['the AI gave no answer'] }
      const hard = debateProblems(d).filter((x) => !softDebate(x))
      return hard.length || d.turns.length < 2 ? { failed: hard.length ? hard : ['too few turns'] } : d
    }
  }
  throw new Error('unknown map route')
}
