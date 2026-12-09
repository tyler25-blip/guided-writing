// look=v3 only: what a card says as the map zooms out (Nicole 2026-12-07: two levels).
//   near (z >= SHORT_Z): the whole sentence, as always
//   far  (z < SHORT_Z): a shorter version of the sentence, bigger on screen
// The text always stays inside the card: MapApp shrinks the font until every short version fits, then gives them all that one size.
// The demo story's cards are written by hand (in the person's own words); any other card falls back to a rule.
// A next step keeps the whole action (Nicole 2026-12-07: "Ask first, bring my list" said too little to understand): what to do, and when / with what.
import { SHORT_ZH as SHORT_DEMO_ZH } from './demo.zh.ts'

export const SHORT_Z = 0.6

export type Zoom = 'near' | 'far'
export const zoomLevel = (z: number): Zoom => (z < SHORT_Z ? 'far' : 'near')

// the on-screen size a short version aims for, px (MapApp divides by the zoom, then shrinks to fit)
export const SHORT_FONT = 13

// the demo story (src/v3/demo.ts), keyed by the card's full text
const DEMO: Record<string, string> = {
  'my boss stopped by my desk on his way out tonight and said we need to talk tomorrow': 'Boss: "we need to talk tomorrow"',
  "I'm next": "I'm next",
  'Four people got laid off in March': 'Four laid off in March',
  "Anna quit last week, so I've been doing her work too": 'Anna quit, I do her work too',
  'My chest has been tight all evening': 'Chest tight all evening',
  'I keep replaying how he said it': 'Replaying how he said it',
  'Two weeks ago I told him my wife is having a baby in October': 'Told him: baby in October',
  'a baby means my insurance costs them more': 'A baby costs them more',
  "Lately he keeps asking what I'm working on": "He keeps asking what I'm on",
  "he's building a case": "He's building a case",
  'when people were laid off in March, nobody got a heads-up': 'March: nobody got a heads-up',
  "he did say last month that I'm the only one who knows the billing system": 'Only I know the billing system',
  '"we need to talk" isn\'t a verdict': '"We need to talk" isn\'t a verdict',
  "ask him first thing what it's about, and bring a list of what I've covered since Anna left": "Ask him first what it's about; bring a list of my work",
  // look=v3's four profiles (the survey's cards, src/v3/demo.ts)
  "Let's separate the tasks. What your boss says tomorrow is his task. How you answer, and how you explain the work you have taken on since Anna left, is yours. All evening you have been replaying how he said it. So let's focus on your own task: which part can you start on tonight?": 'What he says is his task; how you answer is yours. Which part can you start tonight?',
  "Your dread is not only fear. It also shows you what you care about. Nobody's chest goes tight over a job that means nothing to them. So before tomorrow's talk, ask yourself: what does this work mean to you, and what would you choose to do with it?": 'Your dread shows how much this work matters to you',
  'Let us look straight at the worst case, so it loses its power over you. Suppose tomorrow he does let you go. You would still have your skills, and you have just shown you can carry the work of two people. What, exactly, would be left for you to fear?': 'Even if he lets you go, you keep your skills',
  // the eight profiles added 2026-12-09
  'You cannot decide what he says tomorrow. You can decide how you walk in: as someone who has carried two people’s work since Anna left, and knows it. That stance is yours whatever the talk holds. How would you want to look back on the way you met it?': 'He decides what he says; you decide how you walk in',
  'It sounds like one sentence has held the whole evening, and your chest has been carrying it. That makes sense: you have given a lot to this job since Anna left, and not knowing where you stand is hard. What is the hardest part of tonight for you?': 'One sentence has held the whole evening',
  'Let’s set “I’m next” next to what is on your map. He said “we need to talk”. He did not say why. You also know the billing system, and you have done Anna’s work as well. Which of these facts points to “I’m next”, and which points somewhere else?': '"I\'m next" next to the facts on your map',
  'I hear a quiet demand in there: “I have to know tonight that my job is safe.” Nobody gets that guarantee, so the demand keeps you up. Try it as a wish: “I would really like to know it is safe.” What changes in your chest when it is a wish rather than a demand?': '"I have to know tonight" as a wish, not a demand',
  'My own mind does this too: it holds whole meetings that never take place. Tonight you have already had tomorrow’s talk a dozen times, each one worse than the last. But the talk has not happened yet. What is actually here this evening, apart from the rehearsal?': 'The talk has not happened yet',
  '“Next” is a curious label. The gnarled tree nobody wanted for timber is the one that lived longest. You are the one who knows the billing system nobody else knows. From the other side of his desk, which label fits better: next, or needed?': 'Next, or needed?',
  'Nobody can promise you how tomorrow goes, and that is hard to sit with. But this evening is still yours: dinner, a walk, someone you like to talk to. Not letting the talk take tonight as well is its own quiet win. What will you keep doing tonight anyway?': 'Tomorrow is unknown; tonight is still yours',
  'You have been doing two people’s work since Anna left. It does not have to be perfect to count; good enough has kept the billing going all this time. Tomorrow does not need a flawless answer either. What would a good enough version of the talk look like?': 'Good enough has kept the billing going',
  '"I\'m next" is one way tomorrow could go, not the only one. Think of a time a hard talk at work went better than you feared. What did you do before or during it that helped? Which small part of that could you do again tomorrow morning?': 'A hard talk that went better before: what helped? Do one part of it again tomorrow',
  'You humans. He makes one noise on his way out and you forget dinner. I don’t speak boss. I know you: when Anna left, you stayed.': 'When Anna left, you stayed',
}

const SHORT_WORDS = 6
const NEXT_WORDS = 14 // a next step: the whole action, up to fourteen words

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

// the rule for cards nobody wrote a short version for: the first clause, at most six words; a next step: the whole sentence, at most fourteen words
// Chinese: the first clause, at most twelve characters (a next step: the first sentence, at most twenty-eight)
const SHORT_ZH = 12
const NEXT_ZH = 28

export function shortOf(text: string, kind?: string): string {
  const t = text.trim()
  if (DEMO[t]) return DEMO[t]
  if (SHORT_DEMO_ZH[t]) return SHORT_DEMO_ZH[t]
  const next = kind === 'NEXT'
  if (/\p{Script=Han}/u.test(t)) {
    const first = (next ? t.split(/(?<=[。！？])/)[0] : t.split(/[，、；：。！？—]/)[0]).replace(/[。！？]+$/, '')
    const chars = [...first]
    const n = next ? NEXT_ZH : SHORT_ZH
    return chars.length > n ? chars.slice(0, n).join('') + '…' : first
  }
  const first = next ? t.split(/(?<=[.!?])\s/)[0] : t.split(/[,;:.!?—–]\s/)[0]
  const words = first.replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean)
  const n = next ? NEXT_WORDS : SHORT_WORDS
  return cap(words.slice(0, n).join(' ')) + (words.length > n ? '…' : '')
}
