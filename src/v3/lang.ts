// Which language the map speaks (Nicole 2026-12-09): English or Traditional Chinese (Taiwan).
// The interface and the AI's replies both follow it. Read once on load: the 中 / EN button stores the choice and reloads the page
// (the map itself is saved in localStorage, so nothing is lost). First visit: the browser's language decides.
export type Lang = 'en' | 'zh'
export const LANG_KEY = 'tm-lang'

export function langFrom(stored: string | null, browser: string): Lang {
  if (stored === 'en' || stored === 'zh') return stored
  return /^zh\b/i.test(browser) ? 'zh' : 'en'
}

const read = (): Lang => {
  if (/\/v4\/demo\/?$/.test(location.pathname)) return 'en' // the v4 demo page plays the English run, whatever was chosen elsewhere
  try {
    return langFrom(localStorage.getItem(LANG_KEY), navigator.language ?? '')
  } catch {
    return 'en'
  }
}
export const LANG: Lang = typeof window !== 'undefined' ? read() : 'en'
export const ZH = LANG === 'zh'

// the same text in both languages, side by side in the source
export const t = (en: string, zh: string) => (ZH ? zh : en)

export function setLang(l: Lang) {
  try {
    localStorage.setItem(LANG_KEY, l)
  } catch {
    /* private window: only this page load switches */
  }
  location.reload()
}

// Chinese has no spaces: about two characters carry what one English word does, so limits written in words count Han characters as half a word
export const HAN = /\p{Script=Han}/gu
export function wordCount(s: string): number {
  const han = (s.match(HAN) ?? []).length
  const rest = s.replace(HAN, ' ').trim().split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length
  return rest + Math.ceil(han / 2)
}

if (typeof document !== 'undefined') document.documentElement.lang = ZH ? 'zh-Hant-TW' : 'en'
// (HAN is global for match / replace; test with this one, a global regex remembers where it stopped)
export const hasHan = (s: string) => /\p{Script=Han}/u.test(s)
