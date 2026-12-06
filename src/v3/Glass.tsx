// The SVG filters the glass cards point at (look=v3, Chromium): one per card size, each with its own displacement map.
import type { CSSProperties } from 'react'
import { glassMap } from './glass.ts'

const RADIUS = 18 // matches .tm.look-v3 .tm-card border-radius
const BEZEL = 22 // how far in from the edge the glass bends, px
const SCALE = 70 // how hard it bends, px at full pull
const urls = new Map<string, string>()

const key = (w: number, h: number) => `${Math.round(w)}x${Math.round(h)}`
export const glassId = (w: number, h: number) => `tm-glass-${key(w, h)}`

function mapUrl(w: number, h: number): string {
  const k = key(w, h)
  let u = urls.get(k)
  if (!u) {
    const [cw, ch] = [Math.round(w), Math.round(h)]
    const canvas = Object.assign(document.createElement('canvas'), { width: cw, height: ch })
    canvas.getContext('2d')!.putImageData(new ImageData(glassMap(cw, ch, RADIUS, BEZEL), cw, ch), 0, 0)
    u = canvas.toDataURL()
    urls.set(k, u)
  }
  return u
}

export function GlassDefs({ sizes }: { sizes: { w: number; h: number }[] }) {
  const seen = [...new Map(sizes.map((s) => [key(s.w, s.h), s])).values()]
  return (
    <svg className="tm-glassdefs" width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
      {seen.map(({ w, h }) => (
        <filter key={key(w, h)} id={glassId(w, h)} x="0" y="0" width={Math.round(w)} height={Math.round(h)} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feImage href={mapUrl(w, h)} x="0" y="0" width={Math.round(w)} height={Math.round(h)} preserveAspectRatio="none" result="map" />
          <feDisplacementMap in="SourceGraphic" in2="map" scale={SCALE} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      ))}
    </svg>
  )
}

export const glassStyle = (w: number, h: number): CSSProperties => {
  const f = `url(#${glassId(w, h)}) blur(2px) saturate(1.6)`
  return { backdropFilter: f, WebkitBackdropFilter: f }
}
