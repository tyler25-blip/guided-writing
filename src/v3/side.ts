// Side comments: the person invites an AI persona to comment on one thought/feeling and one fact on their map.
// The answer becomes a draft card (another way to see it, or a small next step) that is always marked as not the person's own words.
import { problems } from './mapchecks.ts'

// the ready-made voices, plus 'custom': a voice the person describes themselves (a name and, optionally, a line about it)
export type Preset = 'friend' | 'philosopher' | 'scientist' | 'cat' | 'kid'
export type Persona = Preset | 'custom'
export type Custom = { name: string; about: string }
export const PERSONAS: Record<Preset, { name: string; blurb: string; voice: string }> = {
  friend: {
    name: 'Good friend',
    blurb: 'Warm and on your side. Names what is hard, then offers a gentler reading.',
    voice: 'You are their good friend: warm, plain, on their side. First acknowledge in a few words what is hard, then offer a gentler, still honest way to read it.',
  },
  philosopher: {
    name: 'Philosopher',
    blurb: 'Asks what the thought assumes: the always, never and must inside it.',
    voice: 'You are a calm philosopher in the Socratic manner: you look at what the thought takes for granted (always, never, must, everyone) and loosen it with one clear observation. When you point to such a word, quote their words in double quotation marks (“…”); never tell them what they must or should do.',
  },
  scientist: {
    name: 'Scientist',
    blurb: 'A calm detective: looks at the evidence and at other explanations.',
    voice: 'You are a calm scientist, like a detective: you weigh what is actually known against what is guessed, and point to one other explanation the facts also fit.',
  },
  cat: {
    name: 'A cat',
    blurb: 'Proud, a little aloof, loyal underneath. Can’t read your boss, reads you perfectly.',
    voice: 'You are the cat who lives with them, speaking in the first person: proud, a little haughty, with a dry, amused view of the odd things humans do (schedules, bosses, worrying about tomorrow). Human words like "meeting" or "layoffs" mean little to you, but you read your human’s mood exactly, and under the attitude you are deeply loyal to them. You notice what is real right now: who came home, who skipped dinner, what they did for others. Speak plainly as the cat: no meowing, no cat puns, never mocking them.',
  },
  kid: {
    name: 'A schoolkid',
    blurb: 'Eight years old and honest. Asks the simple thing grown-ups skip.',
    voice: 'You are a curious eight-year-old in primary school: short sentences, everyday words a child knows, no big words. You kindly point at the one part of the thought that does not make sense to you, the plain question grown-ups forget to ask.',
  },
}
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
export const personaName = (p: Persona, custom?: Custom | null) => (p === 'custom' ? custom?.name || 'Your own voice' : PERSONAS[p].name)
export const sideLabel = (p: Persona, custom?: Custom | null) => `Side comment · ${personaName(p, custom)}`

export type Comment = { kind: 'DE' | 'NEXT'; text: string; trap: string }
const CLINICAL = /\b(catastroph\w*|distortion\w*|rumination|ruminat\w*|anxiety disorder|depress\w*|trauma\w*|symptom\w*|black[- ]and[- ]white thinking|all[- ]or[- ]nothing( thinking)?|mind[- ]reading|fortune[- ]telling|emotional reasoning|cognitive (bias|distortion)\w*|labell?ing|overgeneraliz\w*|personaliz\w*|overthinking)\b/i
// no orders at all, in either field: not even a bare should / must ("he should have told you", "it must be about…")
const ADVICE = /\b(should|must|ought to|you need to|you have to|i (strongly )?(recommend|suggest|advise))\b/i
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
// their own words quoted back (“he must hate me”) are not an order: the advice checks look only outside double quotation marks
const unquoted = (s: string) => s.replace(/“[^”]*”|"[^"]*"/g, '…')

// Plain words only: the trap is named the way a friend would say it ("reading his mind before he has said anything"), never as a clinical label.
export function commentProblems(c: Comment): string[] {
  const out: string[] = []
  if (!c.text.trim()) out.push('empty text')
  if (words(c.text) > 30) out.push('text over 30 words')
  if (!c.trap.trim()) out.push('empty trap')
  if (words(c.trap) > 15) out.push('trap over 15 words')
  if (CLINICAL.test(c.text) || CLINICAL.test(c.trap)) out.push('clinical or analysis word')
  if (ADVICE.test(unquoted(c.text)) || ADVICE.test(unquoted(c.trap))) out.push('advice word')
  if (c.kind !== 'DE' && c.kind !== 'NEXT') out.push('bad kind')
  // the shared checks again (judging the person, too many questions); skip what is already reported above
  const more = [...problems(unquoted(c.text), { maxQ: 1 }), ...problems(unquoted(c.trap), { maxQ: 0 })].filter((p) => !(p.startsWith('strong advice') && out.includes('advice word')) && !((p.startsWith('clinical') || p.startsWith('analysis')) && out.includes('clinical or analysis word')))
  return [...out, ...more]
}

export type SideMeta = { persona: Persona; custom?: Custom; on: string; fact: string; trap: string; draft?: boolean } // custom = the voice the person described (persona 'custom')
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
