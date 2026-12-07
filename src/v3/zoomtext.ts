// look=v3 only: what a card says as the map zooms out (Nicole 2026-12-07: two levels).
//   near (z >= SHORT_Z): the whole sentence, as always
//   far  (z < SHORT_Z): a shorter version of the sentence, bigger on screen
// The text always stays inside the card: MapApp shrinks the font until every short version fits, then gives them all that one size.
// The demo story's cards are written by hand (in the person's own words); any other card falls back to a rule.
// A next step keeps the whole action (Nicole 2026-12-07: "Ask first, bring my list" said too little to understand): what to do, and when / with what.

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
  '"I\'m next" is one way tomorrow could go, not the only one. Think of a time a hard talk at work went better than you feared. What did you do before or during it that helped? Which small part of that could you do again tomorrow morning?': 'A hard talk that went better before: what helped? Do one part of it again tomorrow',
  'You humans. He makes one noise on his way out and you forget dinner. I don’t speak boss. I know you: when Anna left, you stayed.': 'When Anna left, you stayed',
}

const SHORT_WORDS = 6
const NEXT_WORDS = 14 // a next step: the whole action, up to fourteen words

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

// the rule for cards nobody wrote a short version for: the first clause, at most six words; a next step: the whole sentence, at most fourteen words
export function shortOf(text: string, kind?: string): string {
  const t = text.trim()
  if (DEMO[t]) return DEMO[t]
  const next = kind === 'NEXT'
  const first = next ? t.split(/(?<=[.!?])\s/)[0] : t.split(/[,;:.!?—–]\s/)[0]
  const words = first.replace(/[.!?]+$/, '').split(/\s+/).filter(Boolean)
  const n = next ? NEXT_WORDS : SHORT_WORDS
  return cap(words.slice(0, n).join(' ')) + (words.length > n ? '…' : '')
}
