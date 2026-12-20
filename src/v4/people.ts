// The six characters (Nicole 2026-12-19). What is still missing (taglines, quotes, signatures, voices) is left out
// on purpose and shown as "to come"; it arrives with the character update.
import { t } from '../v3/lang.ts'

const BASE = import.meta.env.BASE_URL
export const V4 = `${BASE}v4/`

export type Person = {
  id: string
  name: string
  school: string
  she?: true // 她 instead of 他 in Chinese
  face?: { src: string; w: number; h: number } // the small line drawing, its size inside a 32 px icon
  picture?: string
  tagline?: string
  quote?: string
  signature?: string // one line of their own, shown when the pointer is on their face in the rail
}

// every face is drawn to Adler's measures: same frame, same head size, same line width
const face = (id: string) => ({ src: `${V4}${id}.svg`, w: 27.21, h: 34 })

export const PEOPLE: Person[] = [
  {
    id: 'adler',
    name: 'Adler',
    school: t('Adlerian Psychology', '阿德勒心理學'),
    face: face('adler'),
    picture: `${V4}adler-full.jpg`,
    tagline: t('Helps you separate your problems from theirs.', '幫你分清楚，哪些是你的事，哪些是別人的事。'),
    quote: t('"You can\'t control what your boss says tomorrow. What part can you prepare tonight?"', '「明天老闆要說什麼，你決定不了。今晚有哪一部分是你可以準備的？」'),
  },
  { id: 'berg', name: 'Berg', she: true, school: t('Solution-Focused Therapy', '焦點解決'), face: face('berg'), picture: `${V4}berg-full.svg` },
  { id: 'seneca', name: 'Seneca', school: t('Stoicism', '斯多葛'), face: face('seneca'), picture: `${V4}seneca-full.svg` },
  { id: 'winnicott', name: 'Winnicott', school: t('Object Relations', '客體關係'), face: face('winnicott'), picture: `${V4}winnicott-full.png` },
  { id: 'james', name: 'James', school: t('Pragmatism', '實用主義'), face: face('james'), picture: `${V4}james-full.svg` },
  // who stands for this school is not decided yet
  { id: 'third', name: t('Third wave', '第三波'), she: true, school: t('Third-Wave CBT', '第三波認知行為'), face: face('third'), picture: `${V4}third-full.png` },
]
export const person = (id: string) => PEOPLE.find((p) => p.id === id)
