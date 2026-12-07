// Which look the map wears, read once from the address: /v3?look=v2 (dark, shaped cards) or /v3?look=v3 (liquid glass).
// Nothing is stored: a tester switches by editing the address. No (or an unknown) value = v3, the default since 2026-12-07 (Nicole); ?look=base = the old look.
export type Look = 'base' | 'v2' | 'v3'

export function lookFrom(search: string): Look {
  const v = new URLSearchParams(search).get('look')
  return v === 'base' || v === 'v2' ? v : 'v3'
}

export const LOOK: Look = typeof location !== 'undefined' ? lookFrom(location.search) : 'base'

// the demo clears its flag from the address; the look must survive a reload
export function keepLook(search: string): string {
  const l = lookFrom(search)
  return l === 'v3' ? '' : `?look=${l}`
}
