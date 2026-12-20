// The refraction of the design system's glass: what is behind the element bends near its rim (the map comes from v3's glass.ts).
// Chromium only, where backdrop-filter can point at an SVG filter; elsewhere the CSS blur in app.css stays.
import { CHROMIUM, glassMap } from '../v3/glass.ts'

const SVG = 'http://www.w3.org/2000/svg'
const PULL = 40 // px at the very edge

export function bend(el: HTMLElement, radius: number, bezel: number) {
  const [w, h] = [el.offsetWidth, el.offsetHeight]
  if (!CHROMIUM || !w || !h) return
  const id = `v4-bend-${w}x${h}-${radius}`
  if (!document.getElementById(id)) {
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
    canvas.getContext('2d')!.putImageData(new ImageData(glassMap(w, h, radius, bezel), w, h), 0, 0)
    const svg = document.createElementNS(SVG, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    svg.style.position = 'absolute'
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="${PULL}" xChannelSelector="R" yChannelSelector="G"/></filter>`
    document.body.append(svg)
  }
  el.style.backdropFilter = `url(#${id}) blur(7px) saturate(1.3)`
}
