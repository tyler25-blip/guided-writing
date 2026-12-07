// Side comments: the person invites an AI persona to comment on one thought/feeling and one fact on their map.
// The answer becomes a draft card (another way to see it, or a small next step) that is always marked as not the person's own words.
import { problems } from './mapchecks.ts'

// the ready-made voices, plus 'custom': a voice the person describes themselves (a name and, optionally, a line about it)
//   look=v2 / base: the first four (friend, philosopher, cat, kid) and 'custom'
//   look=v3: the four profiles only (Nicole 2026-12-07, Figma 506:339), each from one school of thought; no 'custom'
export type Old = 'friend' | 'philosopher' | 'cat' | 'kid'
export type Profile = 'adler' | 'kierkegaard' | 'seneca' | 'berg'
export type Preset = Old | Profile
export type Persona = Preset | 'custom'
export type Custom = { name: string; about: string }
export const OLD: Old[] = ['friend', 'philosopher', 'cat', 'kid']
export const PROFILES: Profile[] = ['adler', 'kierkegaard', 'seneca', 'berg']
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
}
// the v3 picker card (Figma 506:339): who it suits, who it does not, and where it comes from; the picture is in public/profiles/
export const PROFILE_CARD: Record<Profile, { good: string[]; bad: string[]; school: string }> = {
  adler: { good: ['OverthinkingOthers', 'ReplayingConversations', 'ReadingIntoTone'], bad: ['ExploringRootCauses'], school: 'AdlerianPsychology' },
  kierkegaard: { good: ['FindingWhatMatters', 'FacingAChoice', 'FeelingUncertain'], bad: ['NeedStepsRightNow'], school: 'Existentialism' },
  seneca: { good: ['WhatIfSpirals', 'FearingTheWorst', 'NeedingSolidGround'], bad: ['JustWantComfort'], school: 'Stoicism' },
  berg: { good: ['FeelingStuck', 'LosingConfidence', 'NeedingASmallWin'], bad: ['FirstTimeFacingThis'], school: 'SolutionFocusedTherapy' },
}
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
export const personaName = (p: Persona, custom?: Custom | null) => (p === 'custom' ? custom?.name || 'Your own voice' : (PERSONAS[p]?.name ?? RETIRED[p] ?? 'AI voice'))
export const sideLabel = (p: Persona, custom?: Custom | null) => `Side comment · ${personaName(p, custom)}`

export type Comment = { kind: 'DE' | 'NEXT'; text: string; trap: string }
const CLINICAL = /\b(catastroph\w*|distortion\w*|rumination|ruminat\w*|anxiety disorder|depress\w*|trauma\w*|symptom\w*|black[- ]and[- ]white thinking|all[- ]or[- ]nothing( thinking)?|mind[- ]reading|fortune[- ]telling|emotional reasoning|cognitive (bias|distortion)\w*|labell?ing|overgeneraliz\w*|personaliz\w*|overthinking)\b/i
// no orders at all, in either field: not even a bare should / must ("he should have told you", "it must be about…")
const ADVICE = /\b(should|must|ought to|you need to|you have to|i (strongly )?(recommend|suggest|advise))\b/i
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
// their own words quoted back (“he must hate me”) are not an order: the advice checks look only outside double quotation marks
const unquoted = (s: string) => s.replace(/“[^”]*”|"[^"]*"/g, '…')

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
