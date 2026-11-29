// The scripted demo story (open /v3?demo): every AI step is answered from this script, so the prototype can be shown without a key.
// One story: the boss said "we need to talk tomorrow" (adapted from a real forum post, see docs/demo-story-v3.md). Eight turns.
// The person's lines contain fillers on purpose, so the delete-only trimming is visible.
import type { Msg, State } from './MapApp.tsx'
import { arrange, lay, makeCards } from './build.ts'
import type { Kind } from './place.ts'
import type { Comment, Persona } from './side.ts'
import { walkPlan, type Why } from './walk.ts'

export type Step = { p: string; ai: string; options?: string[]; after?: string; propose?: boolean; why?: Why; afterWhy?: Why }
// p = the person's line (pre-filled in the box), ai = the scripted reply; after = what the AI says once the person has named the feeling
export const SCRIPT: Step[] = [
  {
    p: "Um, so my boss stopped by my desk on his way out tonight and said we need to talk tomorrow. He didn't say about what.",
    ai: 'So tonight, on his way out, your boss said you two need to talk tomorrow, and he didn’t say what about. When he said that, what went through your mind?',
    why: { what: 'A concrete event first: tonight, on his way out, the boss said they need to talk tomorrow.', mech: 'A collected. Now looking for B: what went through their mind.', ai: 'Said it back in their words, then asked for the thought. Did not guess the reason, did not comfort.', got: ['A'] },
  },
  {
    p: "Honestly, that I'm next. Four people got laid off in March, and like, Anna quit last week, so I've been doing her work too.",
    ai: 'So the thought is that you’re next. And there’s what actually happened: four people were let go in March, Anna left last week, and you’ve been carrying her work too. How does that leave you feeling tonight?',
    why: { what: 'One message, a thought and two things that happened: “I’m next”, the March layoffs, Anna leaving.', mech: 'B collected, and more A. The thought and the events are said back separately.', ai: 'Separated the two without saying which one is right. Asked how it leaves them feeling.', got: ['B'] },
  },
  {
    p: "My chest has been tight all evening. I keep replaying how he said it.",
    ai: 'A tight chest all evening, and the moment he said it playing again and again. If you put a word to it, see which of these is closer.',
    options: ['dread', 'panic'],
    why: { what: 'A body sensation, and something they keep doing.', mech: 'C · name the feeling. The tight chest is a feeling (C); replaying how he said it is something they do (A).', ai: 'Offered two different words to choose from. No question mark, no comfort.' },
    after: '{names}. Thank you for putting a word to it. Has anything else in the past few weeks been feeding it?',
    afterWhy: { what: 'They wrote their own word instead of picking one.', mech: 'C collected, in their word. Now looking for what else fed it.', ai: 'Asked what else in the past weeks fed the feeling. Did not guess.', got: ['C'] },
  },
  {
    p: 'Two weeks ago I told him my wife is having a baby in October. And I mean, a baby means my insurance costs them more.',
    ai: 'Two weeks ago you shared that your wife is due in October, and the thought that came with it is that a baby makes you cost them more. When you look at these last weeks at work, what else stands out?',
    why: { what: 'Another event, two weeks ago: they told him about the baby. And a thought with it.', mech: 'A and B again. The story line reaches further back in time.', ai: 'Said back the event and the thought separately. Asked what else stands out.' },
  },
  {
    p: "Lately he keeps asking what I'm working on. Like he's building a case.",
    ai: 'So lately he’s been asking what you’re working on, and you read it as him building a case. Is there anything about these weeks that doesn’t quite fit the thought that you’re next?',
    why: { what: 'An event (he keeps asking) and how they read it (building a case).', mech: 'A, B and C are all in. Now inviting D: anything that does not fit the thought.', ai: 'Asked for anything that does not fit the thought. It asks for evidence, never supplies it.' },
  },
  {
    p: "Well, when people were laid off in March, nobody got a heads-up. It was just a nine o'clock meeting with HR. And he did say last month that I'm the only one who knows the billing system.",
    ai: 'That doesn’t quite fit the thought, and it came from you. If a friend heard “we need to talk” from their boss, what would you want them to tell themselves?',
    why: { what: 'Evidence, from them: nobody got a heads-up in March; last month he called them the only one who knows the billing system.', mech: 'DE · D, questioning the thought.', ai: 'Pointed out it came from them. Did not look for evidence itself. Invited a new way to say it: “what would you tell a friend?”', got: ['DE'] },
  },
  {
    p: 'Probably that "we need to talk" isn\'t a verdict. It could just be about Anna\'s work.',
    ai: 'That’s a steadier way to hold it, and it’s yours. What’s one small thing you could do before or during the talk?',
    why: { what: 'A new sentence, in their words.', mech: 'DE · E, the new belief. Not positive thinking: more accurate.', ai: 'Moved on to one small step.' },
  },
  {
    p: "I could, um, ask him first thing what it's about, and bring a list of what I've covered since Anna left.",
    ai: 'So your plan: first thing tomorrow, ask him what the talk is about, and bring a list of what you’ve covered since Anna left. Want to spread all of this out as a map?',
    propose: true,
    why: { what: 'A concrete step: ask first thing, and bring a list.', mech: 'Next step collected: specific, in their hands, soon. A, B and C are all in, so the map is offered.', ai: 'Offers to lay it out as a map. They can say “talk a bit more”.', got: ['NEXT'] },
  },
]
export const MORE = 'Of course. What else is on your mind about tomorrow?'
export const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
// the AI's reply after the person put a word to the feeling (the options step it answers is found by its text)
export const afterNaming = (lastAi: string, names: string[]) => {
  const i = SCRIPT.findIndex((s) => s.ai === lastAi)
  const joined = names.join(' and ')
  return i < 0 || !SCRIPT[i].after ? null : { text: SCRIPT[i].after!.replace('{names}', joined.charAt(0).toUpperCase() + joined.slice(1)), why: whyNamed(SCRIPT[i], names), next: i + 1 }
}

// the popup after naming says whether they picked one of the two words or wrote their own
const whyNamed = (st: Step, names: string[]): Why | undefined =>
  st.afterWhy && (names.every((n) => st.options?.includes(n)) ? { ...st.afterWhy, what: `They picked “${names.join('” and “')}” from the two words offered.`, mech: st.afterWhy.mech.replace(', in their word', '') } : st.afterWhy)

export type StoryCard = { key: string; text: string; kind: Kind; step: number; at?: number }
// the scripted "AI cut": delete-only trims of the lines above (checked by trimmed() in demo.check.ts); at = a fact's place in story time (1 = earliest)
export const CARDS: StoryCard[] = [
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
export const NEXT = { when: 'I start replaying how he said it', will: 'write down what I’ll ask him first thing' }
// closing the circle, "somewhere new": what the presenter can add between "replaying how he said it" and "I'm next" (pre-filled in the box)
export const NEW: { text: string; kind: Kind } = { text: "if I'm not useful they'll let me go", kind: 'B' }
// a card the presenter can add beside the one being placed (pre-filled once): the second thing in the same message, which the cut left out
export const SIDE: Record<string, string> = { A_talk: "He didn't say about what" }
export const demoSide = (of: string, cards: { text: string }[]) => {
  const t = SIDE[CARDS.find((c) => c.text === of)?.key ?? ''] ?? ''
  return cards.some((c) => norm(c.text) === norm(t)) ? '' : t
}
export const demoNewKind = (text: string): Kind | undefined => (norm(text) === norm(NEW.text) ? NEW.kind : undefined)

// Side comments (Part 2): one scripted answer per persona, for "I'm next" + "my boss stopped by my desk…"
export const DEMO_COMMENTS: Record<Persona, Comment> = {
  friend: { kind: 'DE', text: 'Of course your chest is tight; you have been carrying two jobs. “We need to talk” after that could just as easily be about the extra work.', trap: 'filling the silence with the worst ending' },
  philosopher: { kind: 'DE', text: '“I’m next” treats one sentence as a verdict. A talk is a question that has not been asked yet.', trap: 'turning “we need to talk” into “you’re fired”' },
  scientist: { kind: 'NEXT', text: 'You could test it: write down what you know for sure about the talk, and ask him the topic first thing.', trap: 'treating a guess about his reasons as a fact' },
}
export const demoComment = (p: Persona) => DEMO_COMMENTS[p]
// the real ending of the forum thread this story is adapted from, in his words (used by the check-in demo)
export const DEMO_OUTCOME = { answer: 'yes' as const, note: 'I asked him first thing. He said it’s been a hard year, but he wants to keep me long term, and he’s giving me a raise.' }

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
export const demoBreak = (from: string, to: string) => ({ question: `Between “${from}” and “${to}”, what is one small thing you could do at that moment?`, when_example: NEXT.when, will_example: NEXT.will })

// the whole chat as the presenter would play it (the feeling named with one of the two words: dread)
export function demoMsgs(): Msg[] {
  return SCRIPT.flatMap((s): Msg[] => {
    const out: Msg[] = [{ role: 'you', text: s.p }, { role: 'ai', text: s.ai, options: s.options, propose: s.propose, why: s.why }]
    const an = s.after ? afterNaming(s.ai, ['dread'])! : null
    return an ? [...out, { role: 'you', text: 'dread', naming: true }, { role: 'ai', text: an.text, why: an.why }] : out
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
  return arrange({ ...st, edges: st.edges.map((e) => ({ ...e, by: undefined, cut: e.id === cut || undefined })), ended: true }) // the circle is closed and cut at the thought
}
