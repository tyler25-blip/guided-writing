// Liquid glass (look=v3): the backdrop behind a card is bent near its rim, as if seen through a thick rounded lens.
// glassMap draws the displacement map feDisplacementMap reads: R = sideways pull, G = up/down pull, 128 = none.
// P'(x,y) = P(x + scale·(R/255 − ½), y + scale·(G/255 − ½)): at the left rim R > 128 samples from further in, so the edge magnifies the inside.

export function glassMap(w: number, h: number, r: number, bezel: number): Uint8ClampedArray<ArrayBuffer> {
  const px = new Uint8ClampedArray(w * h * 4)
  const [hw, hh] = [w / 2, h / 2]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [cx, cy] = [x + 0.5 - hw, y + 0.5 - hh]
      const [qx, qy] = [Math.abs(cx) - (hw - r), Math.abs(cy) - (hh - r)]
      const [ox, oy] = [Math.max(qx, 0), Math.max(qy, 0)]
      const out = Math.hypot(ox, oy)
      const depth = r - out - Math.min(Math.max(qx, qy), 0) // distance in from the rounded edge
      let [nx, ny] = [0, 0] // the edge's outward normal
      if (out > 0) [nx, ny] = [ox / out, oy / out]
      else if (qx > qy) nx = 1
      else ny = 1
      nx *= Math.sign(cx) || 1
      ny *= Math.sign(cy) || 1
      const t = Math.min(1, Math.max(0, 1 - depth / bezel))
      const m = t * t // strongest right at the rim, gone by `bezel` px in
      const i = (y * w + x) * 4
      px[i] = Math.round(128 - nx * m * 127)
      px[i + 1] = Math.round(128 - ny * m * 127)
      px[i + 2] = 128
      px[i + 3] = 255
    }
  }
  return px
}

// backdrop-filter with an SVG filter only works in Chromium; everywhere else the card stays frosted glass (Task 6)
export const CHROMIUM = typeof navigator !== 'undefined' && /Chrome\//.test(navigator.userAgent)
