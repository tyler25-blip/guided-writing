// The scripted demo story (open /v3?demo): every AI step is answered from this script, so the prototype can be shown without a key.
// One story: the boss said "we need to talk tomorrow" (adapted from a real forum post, see docs/demo-story-v3.md). Eight turns.
// The person's lines contain fillers on purpose, so the delete-only trimming is visible.
import type { Msg, Notes, State } from './MapApp.tsx'
import { arrange, lay, makeCards } from './build.ts'
import type { Kind } from './place.ts'
import { draftCard, keepCard, type Comment, type Custom, type DebateReply, type Persona } from './side.ts'
import { cardSize, sizeOf } from './size.ts'
import { grid, nextTo, ringRoom } from './grid.ts'
import { LOOK } from './look.ts'
import { walkPlan, type Why } from './walk.ts'
import { t, ZH } from './lang.ts'
import { quoteOf, type SumUp } from './talk.ts'
import { CARDS_ZH, CHAT_ZH, DEBATE_ZH, DEMO_COMMENTS_ZH, DEMO_CUSTOM_ZH, MORE_ZH, NEW_ZH, NEXT_ZH, OUTCOME_ZH, SCRIPT_ZH, SIDE_ZH, SUM_ZH, TALK_ON_ZH } from './demo.zh.ts'

// think: the AI's private notes for the AI report (/v3/report): why it asks what it asks, its guess at the core, how they're stuck, what would help; afterThink: the same for the reply after naming
type Think = { asked: string; core: string; stuck: string; help: string }
export type Step = { p: string; ai: string; options?: string[]; after?: string; propose?: boolean; why?: Why; afterWhy?: Why; think: Think; afterThink?: Think }
// p = the person's line (pre-filled in the box), ai = the scripted reply; after = what the AI says once the person has named the feeling
const SCRIPT_EN: Step[] = [
  {
    p: "Um, so my boss stopped by my desk on his way out tonight and said we need to talk tomorrow. He didn't say about what.",
    ai: 'Hearing that on his way out, with no hint of what it’s about, leaves a whole night to fill in the blanks. When he said it, what went through your mind?',
    why: { what: 'A concrete event first: tonight, on his way out, the boss said they need to talk tomorrow.', mech: 'A collected. Now looking for B: what went through their mind.', ai: 'Opened with what tonight is like for them, then asked for the thought. Did not retell, did not guess the reason, did not comfort.', got: ['A'] },
    think: { asked: 'Only what happened is in (the talk tomorrow). The thought behind the worry is missing, so it asks what went through their mind.', core: 'Not knowing what tomorrow’s talk is about.', stuck: 'what-if', help: 'hear the thought behind the worry' },
  },
  {
    p: "Honestly, that I'm next. Four people got laid off in March, and like, Anna quit last week, so I've been doing her work too.",
    ai: 'That’s a heavy thing to carry home, on top of already doing Anna’s work as well as your own. How is it sitting with you tonight?',
    why: { what: 'One message, a thought and two things that happened: “I’m next”, the March layoffs, Anna leaving.', mech: 'B collected, and more A. Not listed back: the map will separate the thought from what happened.', ai: 'Named how heavy it is and said back one thing (Anna’s work). Did not judge the thought. Asked how it leaves them feeling.', got: ['B'] },
    think: { asked: 'What happened and the thought (“I’m next”) are in, but nothing they feel yet, so it asks how it leaves them feeling.', core: 'They expect the talk is about letting them go, after the March layoffs.', stuck: 'what-if', help: 'find the feeling' },
  },
  {
    p: "My chest has been tight all evening. I keep replaying how he said it.",
    ai: 'That sounds exhausting, like your body hasn’t been allowed to clock out tonight. If you put a word to it, see which of these is closer.',
    options: ['dread', 'panic'],
    why: { what: 'A body sensation, and something they keep doing.', mech: 'C · name the feeling. The tight chest is a feeling (C); replaying how he said it is something they do (A).', ai: 'One line for how tiring this is, then two different words to choose from. No question mark, no retelling.' },
    after: '{names}. That’s a hard one to sit with all evening. Has anything else in the past few weeks been feeding it?',
    afterWhy: { what: 'They wrote their own word instead of picking one.', mech: 'C collected, in their word. Now looking for what else fed it.', ai: 'Asked what else in the past weeks fed the feeling. Did not guess.', got: ['C'] },
    think: { asked: 'They described a body sensation without a word for it, so instead of a question it offers two clearly different words to choose from.', core: 'Fear of being let go, kept alive by replaying how he said it.', stuck: 'replaying', help: 'put a word to the feeling' },
    afterThink: { asked: 'What happened, the thought and the feeling are in, in their own word. It asks what else fed the feeling, to see the rest of the story before inviting another view.', core: 'Fear of being let go, kept alive by replaying how he said it.', stuck: 'replaying', help: 'see what else feeds it' },
  },
  {
    p: 'Two weeks ago I told him my wife is having a baby in October. And I mean, a baby means my insurance costs them more.',
    ai: 'A baby on the way should be happy news, and instead it’s turned into one more worry. Looking at these last weeks at work, what else stands out?',
    why: { what: 'Another event, two weeks ago: they told him about the baby. And a thought with it.', mech: 'A and B again. The story line reaches further back in time.', ai: 'Named the bind (happy news turned into worry) instead of retelling. Asked what else stands out.' },
    think: { asked: 'A new event and a thought came in (the baby, the cost). It asks what else stands out, to collect the rest of these weeks at work.', core: 'They think the company now sees them as a cost.', stuck: 'what-if', help: 'collect the rest of the story' },
  },
  {
    p: "Lately he keeps asking what I'm working on. Like he's building a case.",
    ai: 'When you’re already braced for bad news, every question from him can sound like evidence. Is there anything about these weeks that doesn’t quite fit the thought that you’re next?',
    why: { what: 'An event (he keeps asking) and how they read it (building a case).', mech: 'A, B and C are all in. Now inviting D: anything that does not fit the thought.', ai: 'Said why his questions feel like evidence, without agreeing they are. Asked for anything that does not fit. It asks for evidence, never supplies it.' },
    think: { asked: 'Everything is in and the feeling has a word, so it makes the first invitation to see it another way: anything that doesn’t fit “I’m next”.', core: 'Reading his questions and the talk as proof that they are next.', stuck: 'what-if', help: 'look for what doesn’t fit' },
  },
  {
    p: "Well, when people were laid off in March, nobody got a heads-up. It was just a nine o'clock meeting with HR. And he did say last month that I'm the only one who knows the billing system.",
    ai: 'Even with all this weighing on you, you found two things that don’t fit “I’m next”. If a friend heard “we need to talk” from their boss, what would you want them to tell themselves?',
    why: { what: 'Evidence, from them: nobody got a heads-up in March; last month he called them the only one who knows the billing system.', mech: 'DE · D, questioning the thought.', ai: 'Pointed out it came from them. Did not look for evidence itself. Invited a new way to say it: “what would you tell a friend?”', got: ['DE'] },
    think: { asked: 'They found two things that don’t fit, on their own. It skips the “what would that look like” question and invites a new sentence (what would you tell a friend), so there is room left for a step.', core: 'The thought “I’m next” is louder than what they actually know.', stuck: 'what-if', help: 'a steadier sentence of their own' },
  },
  {
    p: 'Probably that "we need to talk" isn\'t a verdict. It could just be about Anna\'s work.',
    ai: 'That sounds like a little more room to breathe tonight, and it came from you. What’s one small thing you could do before or during the talk?',
    why: { what: 'A new sentence, in their words.', mech: 'DE · E, the new belief. Not positive thinking: more accurate.', ai: 'Moved on to one small step.' },
    think: { asked: 'They gave a steadier sentence of their own, so it moves on and invites one small step for before or during the talk.', core: 'Not knowing what the talk is about; they now hold it as a question.', stuck: 'what-if', help: 'one small step for tomorrow' },
  },
  {
    p: "I could, um, ask him first thing what it's about, and bring a list of what I've covered since Anna left.",
    ai: 'That way you walk in with your own question, instead of waiting for a verdict. Want to spread all of this out as a map?',
    propose: true,
    why: { what: 'A concrete step: ask first thing, and bring a list.', mech: 'Next step collected: specific, in their hands, soon. A, B and C are all in, so the map is offered.', ai: 'Offers to lay it out as a map. They can say “talk a bit more”.', got: ['NEXT'] },
    think: { asked: 'What happened, the thought and the feeling have all appeared (plus another way to see it and a step), so instead of another question it offers to spread it out as a map.', core: 'They want to walk in tomorrow knowing what to ask, not waiting for a verdict.', stuck: 'what-if', help: 'spread it out as a map' },
  },
]
// the map in Chinese tells the same story (demo.zh.ts); the AI's private notes stay in English
export const SCRIPT: Step[] = ZH ? SCRIPT_EN.map((s, i) => ({ ...s, ...SCRIPT_ZH[i] })) : SCRIPT_EN
export const MORE = ZH ? MORE_ZH : 'Of course. What else is on your mind about tomorrow?'
export const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
// the AI's reply after the person put a word to the feeling (the options step it answers is found by its text)
export const afterNaming = (lastAi: string, names: string[]) => {
  const i = SCRIPT.findIndex((s) => s.ai === lastAi)
  const joined = names.join(t(' and ', '、'))
  return i < 0 || !SCRIPT[i].after ? null : { text: SCRIPT[i].after!.replace('{names}', joined.charAt(0).toUpperCase() + joined.slice(1)), why: whyNamed(SCRIPT[i], names), notes: demoNotes(i, names), next: i + 1 }
}

// the scripted AI's private notes after step i's reply (names: the reply after they put a word to the feeling).
// heard = the cards the script cuts from that line; have = everything cut so far; deAsked counts the invitations to see it another way
const DE_ASKED = [0, 0, 0, 0, 1, 2, 2, 2]
const ASKS = ['B', 'C', 'word', 'A', 'evidence', 'DE', 'NEXT', 'none'] // what each reply asks for; after the word it asks what else happened
export function demoNotes(i: number, names?: string[]): Notes {
  const st = SCRIPT[i]
  const t = (names && st.afterThink) || st.think
  const upto = CARDS.filter((c) => c.step <= i)
  return {
    have: Object.fromEntries(['A', 'B', 'C', 'DE'].map((k) => [k, upto.some((c) => c.kind === k)])),
    events: upto.filter((c) => c.kind === 'A').length,
    named: !!names || i > SCRIPT.findIndex((x) => x.options),
    deAsked: DE_ASKED[i] ?? 0,
    core: t.core,
    stuck: t.stuck,
    help: t.help,
    ready: !!st.propose,
    heard: names ? [{ kind: 'C', text: names.join(', ') }] : CARDS.filter((c) => c.step === i).map((c) => ({ kind: c.kind, text: c.text })),
    asked_because: t.asked,
    asks: names ? 'A' : (ASKS[i] ?? 'none'),
  }
}

// the popup after naming says whether they picked one of the two words or wrote their own
const whyNamed = (st: Step, names: string[]): Why | undefined =>
  st.afterWhy && (names.every((n) => st.options?.includes(n)) ? { ...st.afterWhy, what: t(`They picked “${names.join('” and “')}” from the two words offered.`, `對方從兩個選項中選了「${names.join('」和「')}」。`), mech: st.afterWhy.mech.replace(', in their word', '') } : st.afterWhy)

export type StoryCard = { key: string; text: string; kind: Kind; step: number; at?: number }
// the scripted "AI cut": delete-only trims of the lines above (checked by trimmed() in demo.check.ts); at = a fact's place in story time (1 = earliest)
const CARDS_EN: StoryCard[] = [
  { key: 'A_talk', text: 'my boss stopped by my desk on his way out tonight and said we need to talk tomorrow', kind: 'A', step: 0, at: 5 },
  { key: 'B_next', text: "I'm next", kind: 'B', step: 1 },
  { key: 'A_mar', text: 'Four people got laid off in March', kind: 'A', step: 1, at: 1 },
  { key: 'A_anna', text: "Anna quit last week, so I've been doing her work too", kind: 'A', step: 1, at: 4 },
  { key: 'C_chest', text: 'My chest has been tight all evening', kind: 'C', step: 2 },
  { key: 'A_replay', text: 'I keep replaying how he said it', kind: 'A', step: 2, at: 6 },
  { key: 'A_baby', text: 'Two weeks ago I told him my wife is having a baby in October', kind: 'A', step: 3, at: 2 },
  { key: 'B_cost', text: 'a baby means my insurance costs them more', kind: 'B', step: 3 },
  { key: 'A_asks', text: "Lately he keeps asking what I'm working on", kind: 'A', step: 4, at: 3 },
  { key: 'B_case', text: "he's building a case", kind: 'B', step: 4 },
  { key: 'DE_mar', text: 'when people were laid off in March, nobody got a heads-up', kind: 'DE', step: 5 },
  { key: 'DE_bill', text: "he did say last month that I'm the only one who knows the billing system", kind: 'DE', step: 5 },
  { key: 'DE_verdict', text: '"we need to talk" isn\'t a verdict', kind: 'DE', step: 6 },
  { key: 'NX', text: "ask him first thing what it's about, and bring a list of what I've covered since Anna left", kind: 'NEXT', step: 7 },
]
// the circle: the talk tonight → I'm next → dread → replaying how he said it → (it feels even truer) → I'm next.
// The talk is the way in (it is the first line, so the walk enters there); March feeds the thought too; Anna's work came before the talk.
const LINES = [
  ['A_talk', 'B_next'], ['B_next', 'C_chest'], ['C_chest', 'A_replay'], ['A_replay', 'B_next'],
  ['A_mar', 'B_next'], ['A_baby', 'B_cost'], ['A_asks', 'B_case'], ['A_anna', 'A_talk'],
  ['B_next', 'DE_mar'], ['B_next', 'DE_bill'], ['B_next', 'DE_verdict'], ['A_replay', 'NX'],
]
export const CARDS: StoryCard[] = ZH ? CARDS_EN.map((c) => ({ ...c, text: CARDS_ZH[c.key] })) : CARDS_EN
export const NEXT = ZH ? NEXT_ZH : { when: 'I start replaying how he said it', will: 'write down what I’ll ask him first thing' }
// closing the circle, "somewhere new": what the presenter can add between "replaying how he said it" and "I'm next" (pre-filled in the box)
export const NEW: { text: string; kind: Kind } = ZH ? NEW_ZH : { text: "if I'm not useful they'll let me go", kind: 'B' }
// a card the presenter can add beside the one being placed (pre-filled once): the second thing in the same message, which the cut left out
export const SIDE: Record<string, string> = ZH ? SIDE_ZH : { A_talk: "He didn't say about what" }
export const demoSide = (of: string, cards: { text: string }[]) => {
  const t = SIDE[CARDS.find((c) => c.text === of)?.key ?? ''] ?? ''
  return cards.some((c) => norm(c.text) === norm(t)) ? '' : t
}
export const demoNewKind = (text: string): Kind | undefined => (norm(text) === norm(NEW.text) ? NEW.kind : undefined)

// Side comments (Part 2): one scripted answer per persona, for "I'm next" + "my boss stopped by my desk…"
const DEMO_COMMENTS_EN: Record<Persona, Comment> = {
  friend: { kind: 'DE', text: 'Ugh, of course your chest is tight. You’ve been doing two people’s jobs since Anna left. “We need to talk” could easily be about that.', trap: 'filling his silence with the worst ending' },
  philosopher: { kind: 'DE', text: '“I’m next” treats one sentence as a verdict. A talk is a question that has not been asked yet.', trap: 'turning “we need to talk” into “you’re fired”' },
  cat: { kind: 'DE', text: 'You humans. He makes one noise on his way out and you forget dinner. I don’t speak boss. I know you: when Anna left, you stayed.', trap: 'hearing one sentence and filling in the whole ending' },
  kid: { kind: 'DE', text: 'But he didn’t say it was bad. My teacher says “we need to talk” when she wants help. Did he say the bad part, or did you?', trap: 'deciding what he meant before he says it' },
  // "your own voice": the scripted answer comes from the voice the demo offers (DEMO_CUSTOM)
  // look=v3's four profiles: the survey's cards, word for word (docs: ~/Downloads/thoughtmap_deck_v4/side_comment_survey.md, PHI-STO / PHI-EXI / PSY-ADL / PSY-SFT); the trap lines are new
  adler: { kind: 'NEXT', text: "Let's separate the tasks. What your boss says tomorrow is his task. How you answer, and how you explain the work you have taken on since Anna left, is yours. All evening you have been replaying how he said it. So let's focus on your own task: which part can you start on tonight?", trap: 'carrying his part of tomorrow as well as your own' },
  kierkegaard: { kind: 'DE', text: "Your dread is not only fear. It also shows you what you care about. Nobody's chest goes tight over a job that means nothing to them. So before tomorrow's talk, ask yourself: what does this work mean to you, and what would you choose to do with it?", trap: 'hearing the dread only as danger, not as caring' },
  seneca: { kind: 'DE', text: 'Let us look straight at the worst case, so it loses its power over you. Suppose tomorrow he does let you go. You would still have your skills, and you have just shown you can carry the work of two people. What, exactly, would be left for you to fear?', trap: 'leaving the worst case vague, so it feels bigger' },
  berg: { kind: 'NEXT', text: '"I\'m next" is one way tomorrow could go, not the only one. Think of a time a hard talk at work went better than you feared. What did you do before or during it that helped? Which small part of that could you do again tomorrow morning?', trap: 'treating one possible ending as the only one' },
  // the eight profiles added 2026-12-09 (written for this story; not from the survey)
  frankl: { kind: 'DE', text: 'You cannot decide what he says tomorrow. You can decide how you walk in: as someone who has carried two people’s work since Anna left, and knows it. That stance is yours whatever the talk holds. How would you want to look back on the way you met it?', trap: 'treating tomorrow as something done to you, with no part of it left yours' },
  rogers: { kind: 'DE', text: 'It sounds like one sentence has held the whole evening, and your chest has been carrying it. That makes sense: you have given a lot to this job since Anna left, and not knowing where you stand is hard. What is the hardest part of tonight for you?', trap: 'carrying the not-knowing alone all evening' },
  beck: { kind: 'DE', text: 'Let’s set “I’m next” next to what is on your map. He said “we need to talk”. He did not say why. You also know the billing system, and you have done Anna’s work as well. Which of these facts points to “I’m next”, and which points somewhere else?', trap: 'treating a guess about his reason as a fact' },
  ellis: { kind: 'DE', text: 'I hear a quiet demand in there: “I have to know tonight that my job is safe.” Nobody gets that guarantee, so the demand keeps you up. Try it as a wish: “I would really like to know it is safe.” What changes in your chest when it is a wish rather than a demand?', trap: 'turning a strong wish for certainty into a demand' },
  montaigne: { kind: 'DE', text: 'My own mind does this too: it holds whole meetings that never take place. Tonight you have already had tomorrow’s talk a dozen times, each one worse than the last. But the talk has not happened yet. What is actually here this evening, apart from the rehearsal?', trap: 'living tomorrow’s talk many times before it happens' },
  zhuangzi: { kind: 'DE', text: '“Next” is a curious label. The gnarled tree nobody wanted for timber is the one that lived longest. You are the one who knows the billing system nobody else knows. From the other side of his desk, which label fits better: next, or needed?', trap: 'fixing one label on yourself and seeing only that' },
  camus: { kind: 'NEXT', text: 'Nobody can promise you how tomorrow goes, and that is hard to sit with. But this evening is still yours: dinner, a walk, someone you like to talk to. Not letting the talk take tonight as well is its own quiet win. What will you keep doing tonight anyway?', trap: 'letting an uncertain tomorrow take tonight as well' },
  winnicott: { kind: 'NEXT', text: 'You have been doing two people’s work since Anna left. It does not have to be perfect to count; good enough has kept the billing going all this time. Tomorrow does not need a flawless answer either. What would a good enough version of the talk look like?', trap: 'holding yourself to doing it perfectly' },
  custom: { kind: 'NEXT', text: 'Love, I’ve sat through worse talks than this. You could write down what you’ve done since Anna left and take it in with you.', trap: 'waiting for a verdict instead of asking for the facts' },
}
// the voice the demo offers under "Your own voice" (pre-filled; the presenter can change it, the scripted answer stays the same)
export const DEMO_COMMENTS: Record<Persona, Comment> = ZH ? DEMO_COMMENTS_ZH : DEMO_COMMENTS_EN
export const DEMO_CUSTOM: Custom = ZH ? DEMO_CUSTOM_ZH : { name: 'My grandma', about: 'Raised five kids, has seen worse, says it straight but kindly' }
export const demoComment = (p: Persona) => DEMO_COMMENTS[p]
// talking with a voice (demo; every voice answers alike): two scripted exchanges, the person's lines filled in (they can be changed),
// then one line that keeps it open; summing up quotes the person's first line
const CHAT_EN = [
  { you: 'But whether I keep my job is his decision', ai: 'That decision really is in his hands. And all evening you have been replaying how he said it. Does the replaying change what he decides?' },
  { you: 'No, but I can’t stop', ai: 'It keeps coming back because this work matters to you. That care can stay. Besides the replaying, what is within your reach tonight?' },
]
export const DEMO_TALK = ZH ? CHAT_ZH : CHAT_EN
export const demoTalk = (n: number): string => DEMO_TALK[n]?.ai ?? (ZH ? TALK_ON_ZH : 'I will stay with that for a moment. Tell me a little more about it.')
export const demoSumUp = (mine: string[]): SumUp => ({
  said: quoteOf(mine.slice(0, 1)),
  ...(ZH ? SUM_ZH : { agree: 'That decision is in his hands, and nobody can know it tonight.', differ: 'How this evening goes is still yours; replaying it does not change what he decides.', kind: 'DE' as const }),
})
// two voices argue it out (demo): a fixed exchange that fits the story, then the three points: what both accept and each one's case
export function demoDebate(): DebateReply {
  if (ZH) return DEBATE_ZH
  return {
    point: 'Tonight, should they look at the worst case first, or put the evening into what they will bring tomorrow?',
    turns: [
      { who: 'a', text: 'They keep replaying how he said it, and that is his part. Their part is tomorrow: what they bring and how they answer. Tonight belongs there.' },
      { who: 'b', text: 'But “their part” assumes a clear head. “I’m next” is filling the whole evening, chest tight. Until they look at that fear once, it will crowd out any preparing.' },
      { who: 'a', text: 'You are right that the fear is loud; the tight chest shows it. But looking at the worst case can become one more replay. Why not let preparing quiet it?' },
      { who: 'b', text: 'Because a fear left vague keeps growing. One full look: if he lets them go, they still know the billing system no one else knows. Then preparing has room.' },
    ],
    kind: 'DE',
    common: 'The fear is loud tonight, and what you bring tomorrow still matters.',
    a: 'Tonight is for your half: what you bring tomorrow and how you answer.',
    b: 'Tonight is for one full look at the worst case, before any preparing.',
  }
}
// the real ending of the forum thread this story is adapted from, in his words (used by the check-in demo)
export const DEMO_OUTCOME = ZH ? OUTCOME_ZH : { answer: 'yes' as const, note: 'I asked him first thing. He said it’s been a hard year, but he wants to keep me long term, and he’s giving me a raise.' }

// cards for the messages the person actually sent (from = their message number); fewer than 3 → the caller uses the program stubs
export function demoMade(msgs: Msg[]) {
  const mine = msgs.filter((m) => m.role === 'you' && !m.naming)
  return CARDS.flatMap((c) => {
    const i = mine.findIndex((m) => norm(m.text) === norm(SCRIPT[c.step].p))
    return i < 0 ? [] : [{ text: c.text, kind: c.kind as string, from: i + 1, at: c.at, why: 'demo script: the scripted cut of this line' }]
  })
}
const keyOf = (text: string) => CARDS.find((c) => c.text === text)?.key
// the scripted lines between the cards that exist
export function demoLines(cards: { id: string; text: string }[]) {
  const id = (k: string) => cards.find((c) => keyOf(c.text) === k)?.id
  return LINES.flatMap(([a, b]) => (id(a) && id(b) ? [{ from: id(a)!, to: id(b)! }] : []))
}
// no two cards in this story say the same thought
export const demoPair = (_cards: { id: string; text: string }[]): { a: string; b: string }[] => []
export const demoBreak = (from: string, to: string) => ({ question: t(`Between “${from}” and “${to}”, what is one small thing you could do at that moment?`, `在「${from}」和「${to}」之間，那個當下你可以做的一件小事是什麼？`), when_example: NEXT.when, will_example: NEXT.will })

// the whole chat as the presenter would play it (the feeling named with one of the two words: dread)
export function demoMsgs(): Msg[] {
  return SCRIPT.flatMap((s, i): Msg[] => {
    const out: Msg[] = [{ role: 'you', text: s.p }, { role: 'ai', text: s.ai, options: s.options, propose: s.propose, why: s.why, notes: demoNotes(i) }]
    const word = ZH ? '恐懼' : 'dread'
    const an = s.after ? afterNaming(s.ai, [word])! : null
    return an ? [...out, { role: 'you', text: word, naming: true }, { role: 'ai', text: an.text, why: an.why, notes: an.notes }] : out
  })
}
// states for the demo menu's jump buttons: the chat from the start, the map at the start of the guided walk, the map after it (summary open)
export function demoState(to: 'chat' | 'laid' | 'summary', size = { w: innerWidth, h: innerHeight }): State {
  const base: State = { phase: 'chat', msgs: [], cards: [], edges: [], ended: false, demo: true, demoStep: 0 }
  if (to === 'chat') return base
  const msgs = demoMsgs()
  const cards = makeCards(msgs, demoMade(msgs))
  const st: State = { ...base, phase: 'map', msgs, ...lay(cards, demoLines(cards), size), mode: 'auto', demoStep: SCRIPT.length, spreadAt: msgs.length }
  if (to === 'laid') return { ...st, walk: { step: 0 } }
  // after the walk: every line kept, the person chose to see the thought another way
  const cut = walkPlan(st.cards, st.edges).options.find((o) => o.kind === 'DE')?.edge
  const done = arrange({ ...st, edges: st.edges.map((e) => ({ ...e, by: undefined, cut: e.id === cut || undefined })), ended: true }) // the circle is closed and cut at the thought
  return withSide(done)
}
// the side comment the presenter invites live after the walk (the cat, on "I'm next" + the talk), already kept: so the summary jump shows it too.
// look=v3 has no cat (Nicole 2026-12-07): its summary jump holds no side comment.
export const DEMO_SIDE_PERSONA: Persona = 'cat'
function withSide(st: State): State {
  if (LOOK === 'v3') return st
  const on = st.cards.find((c) => c.text === "I'm next")
  const fact = st.cards.find((c) => c.text === CARDS[0].text)
  if (!on || !fact) return st
  const c = DEMO_COMMENTS[DEMO_SIDE_PERSONA]
  const { w, h } = cardSize(c.text, c.kind, LOOK, true)
  const ow = cardSize(on.text, on.kind).w
  // look=v2: touching the thought where there is room, clear of the circle; otherwise straight above the thought, clear of the circle's arcs
  const at = LOOK === 'v2'
    ? nextTo(st.cards.map((x) => ({ x: x.x, y: x.y, ...sizeOf(x) })), { x: on.x, y: on.y, ...sizeOf(on) }, { w, h }, c.kind, ringRoom(grid(st.cards, st.edges, (x) => sizeOf(x)).ring))
    : { x: on.x + ow / 2 - w / 2, y: Math.min(...st.cards.map((x) => x.y)) - h - 50 - 120 }
  const card = { ...keepCard(draftCard(c, { persona: DEMO_SIDE_PERSONA, on: on.id, fact: fact.id }, at)), t: 0 }
  return { ...st, cards: [...st.cards, card], edges: [...st.edges, { id: `side-${card.id}`, from: on.id, to: card.id }] }
}

// The map tour runs on this sample map, before the person's own map (Tyler 2026-12-09): the finished demo story plus three side comments,
// one still a draft (Keep / Discard / Challenge) and two kept (two voices can talk it over), so every part of the tour has something to light.
export function tourDemoState(size = { w: innerWidth, h: innerHeight }): State {
  const st = demoState('summary', size)
  const base: State = { ...st, ended: false, walk: undefined, tourDemo: true, cards: st.cards.filter((c) => !c.side), edges: st.edges.filter((e) => !e.id.startsWith('side-')) }
  const on = base.cards.find((c) => c.kind === 'B')
  const fact = base.cards.find((c) => c.kind === 'A')
  if (!on || !fact) return base
  const top = Math.min(...base.cards.map((c) => c.y))
  const voices: [Persona, boolean][] = [['rogers', true], ['beck', false], ['ellis', false]]
  let x = on.x
  const side = voices.map(([persona, draft]) => {
    const c = DEMO_COMMENTS[persona]
    const { w, h } = cardSize(c.text, c.kind, LOOK, true)
    const card = draftCard(c, { persona, on: on.id, fact: fact.id }, { x, y: top - h - 170 })
    x += w + 40
    return draft ? card : keepCard(card)
  })
  return { ...base, cards: [...base.cards, ...side], edges: [...base.edges, ...side.map((c) => ({ id: `side-${c.id}`, from: on.id, to: c.id }))] }
}
