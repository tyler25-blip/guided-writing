# Thought Map v3 第 1 塊：診所風外觀＋事實主軸 實作計畫

> **給執行的 agent：** 必用子技能：superpowers:subagent-driven-development（建議）或 superpowers:executing-plans，逐項執行。步驟用 `- [ ]` 打勾追蹤。

**目標：** 在 `/v3` 做出一個獨立的新版 Thought Map：淺色診所風、事實卡在中間排成一條故事線，其他卡片往上下長；舊版 `/map` 完全不動。

**做法：** 把 `src/map/` 整個複製成 `src/v3/`，再在副本上改。排版換成新的純函式 `spine.ts`（取代圈＋道路的 `flow.ts`／`road.ts`），卡片大小改由文字長度決定（`size.ts`），最後依 Figma 換整套淺色樣式。對話、demo 故事、引導流程（`walk.ts`）沿用。

**技術：** React 19 + TypeScript + Vite，無新套件。self-check 用 `node <檔案>.check.ts` 直接跑（Node 原生 TS）。

設計文件：`docs/superpowers/specs/2026-11-29-v3-fact-spine-design.md`
Figma：檔案 `gOyP1yjBR6fme0R6a9GuCB`，frame `310:4587`

## 全域限制

- `src/map/`、`src/map/*.css`、`/map` 的行為一個字都不改。每個 task 結束跑 `git diff --stat main -- src/map` 必須是空的。
- v3 的 localStorage 主鍵是 `thought-map-v3`（舊版是 `thought-map-v2`，兩邊互不影響）。
- 只有淺色，沒有深色模式。
- 連線：細的深藍曲線＋小箭頭。沒有粗道路、沒有流動動畫、沒有圈。
- AI 規則（`brain.ts` 的 `NEVER`）不變。
- 程式碼、commit message 用英文；跟使用者溝通用繁體中文。
- 每個 task 完成時要跑：`npm run build`、`npm run lint`、`for f in src/v3/*.check.ts; do node "$f" || exit 1; done`。
- 在分支 `feat/v3-fact-spine` 上工作，最後開 PR，不直接 commit 到 main。

## 檔案地圖

| 檔案 | 動作 | 負責什麼 |
| --- | --- | --- |
| `src/main.tsx` | 改 | 加 `/v3` 路由；兩版地圖都改成 lazy 載入，讓兩邊的 CSS 不會互相污染 |
| `src/v3/*` | 新增（從 `src/map/` 複製） | v3 全部程式 |
| `src/v3/size.ts` | 新增 | 依文字算出每張卡的寬高 |
| `src/v3/spine.ts` | 新增 | 事實主軸排版＋連線曲線（純函式） |
| `src/v3/build.ts` | 改 | `arrange`／`lay` 改呼叫 `spine` |
| `src/v3/MapApp.tsx` | 改 | 拿掉圈與道路、畫細曲線、事實卡不能拖離主軸、卡片用 `size.ts` |
| `src/v3/map.css` | 改 | 整套淺色診所風 token 與卡片樣式 |
| `src/v3/flow.ts`、`road.ts`、`Road.tsx`、`flow.check.ts`、`road.check.ts`、`Admin.tsx`、`admin.css` | 刪除 | v3 用不到 |

---

### Task 1：保存 v2，複製出獨立的 v3（`/v3`）

**檔案：**
- 新增：`src/v3/`（複製 `src/map/`）
- 修改：`src/main.tsx`、`src/v3/MapApp.tsx:44`（`KEY`）
- 刪除：`src/v3/Admin.tsx`、`src/v3/admin.css`

**介面：**
- 產出：`/v3` 路由；`src/v3/MapApp.tsx` default export `MapApp`；`KEY = 'thought-map-v3'`。

- [ ] **步驟 1：幫舊版打 tag**

```bash
git tag v2-dark-road main
git tag --list 'v2*'
```
預期：印出 `v2-dark-road`。

- [ ] **步驟 2：複製資料夾，刪掉後台**

```bash
cp -R src/map src/v3
rm src/v3/Admin.tsx src/v3/admin.css
grep -rn "Admin\|admin.css" src/v3 || echo "no admin refs"
```
預期：`no admin refs`。

- [ ] **步驟 3：換掉 v3 的 localStorage 主鍵**

`src/v3/MapApp.tsx` 第 44 行：
```ts
export const KEY = 'thought-map-v3'
```

- [ ] **步驟 4：在 `src/main.tsx` 加路由，兩版地圖改成 lazy**

整個檔案換成：
```tsx
import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Monitor from './Monitor.tsx'

// Each thought map version is loaded on its own, so its CSS only reaches the page that uses it.
const MapApp = lazy(() => import('./map/MapApp.tsx'))
const Admin = lazy(() => import('./map/Admin.tsx'))
const MapV3 = lazy(() => import('./v3/MapApp.tsx'))

// /monitor = researcher back end; /map = thought map v2, /map/admin its back office; /v3 = thought map v3 (clinic look, fact spine); anything else = the journal.
// The public site (GitHub Pages) opens on the thought map.
const path = '/' + location.pathname.slice(import.meta.env.BASE_URL.length)
const isMonitor = path.startsWith('/monitor')
const isMapAdmin = path.startsWith('/map/admin')
const isV3 = path.startsWith('/v3')
const isMap = path.startsWith('/map') || (import.meta.env.VITE_HOME === 'map' && !isMonitor && !isV3)
document.title = isMonitor ? 'Monitor' : isMapAdmin ? 'Thought map · back office' : isV3 || isMap ? 'Thought map' : 'Journal'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}>{isMonitor ? <Monitor /> : isMapAdmin ? <Admin /> : isV3 ? <MapV3 /> : isMap ? <MapApp /> : <App />}</Suspense>
  </StrictMode>,
)
```

- [ ] **步驟 5：驗證兩版都能開、v2 沒被改到**

```bash
npm run build && npm run lint
for f in src/v3/*.check.ts src/map/*.check.ts; do node "$f" || exit 1; done
git diff --stat main -- src/map
ls dist/assets | grep -c css
```
預期：build、lint 通過，所有 check 都印 ok；`git diff` 沒有輸出；css 檔至少 2 個（兩版的 CSS 被拆開）。
接著用 preview（`.claude/launch.json` 的 `guided-writing`）開 `/map?demo` 和 `/v3?demo`，兩個都是深色舊版畫面、都能聊天。在 `/v3` 輸入一句話後重整，`localStorage.getItem('thought-map-v3')` 有值，`thought-map-v2` 沒被改寫。

- [ ] **步驟 6：commit**

```bash
git add src/main.tsx src/v3
git commit -m "v3: independent copy of the thought map at /v3 (v2 at /map untouched)"
```

---

### Task 2：卡片大小跟著文字走（`size.ts`）

**檔案：**
- 新增：`src/v3/size.ts`、`src/v3/size.check.ts`

**介面：**
- 產出：`type Size = { w: number; h: number }`；`cardSize(text: string, kind?: Kind): Size`；常數 `PAD`、`TAG`、`LINE`、`CH`、`MIN_W`、`MAX_W`。

- [ ] **步驟 1：先寫會失敗的 check**

`src/v3/size.check.ts`：
```ts
// node src/v3/size.check.ts
import assert from 'node:assert/strict'
import { cardSize, MAX_W, MIN_W } from './size.ts'

const short = cardSize('hurt', 'C')
assert.equal(short.w, MIN_W) // a word is never a sliver: the card keeps a minimum width
const long = 'my friends all had dinner together on Saturday, and nobody asked me and I only found out from their stories'
const fact = cardSize(long, 'A')
const thought = cardSize(long, 'B')
assert.equal(fact.w, MAX_W.A) // long text fills up to the kind's max width…
assert.ok(thought.h > fact.h) // …and a narrower kind wraps into more lines
assert.ok(fact.w > thought.w) // facts are wider than the rest (Figma)
assert.ok(cardSize(long + long, 'A').h > fact.h) // more text, taller card
const mid = cardSize('they don’t actually like me', 'B')
assert.ok(mid.w > MIN_W && mid.w < MAX_W.B) // in between: the width follows the text
console.log('size ok')
```

- [ ] **步驟 2：跑一次，確認失敗**

執行：`node src/v3/size.check.ts`
預期：失敗，錯誤是 `Cannot find module './size.ts'`。

- [ ] **步驟 3：實作**

`src/v3/size.ts`：
```ts
// How big a card is: the border, radius and padding are fixed; the width follows the text up to a max per kind, the height follows the wrapped lines.
import type { Kind } from './place.ts'

export type Size = { w: number; h: number }
export const PAD = 24 // inner padding, px
export const TAG = 36 // room for the pill tag at the bottom
export const LINE = 22 // line height
export const CH = 7.6 // average character width at the card font size
export const MIN_W = 168
export const MAX_W: Record<Kind, number> = { A: 340, B: 260, C: 260, DE: 260, NEXT: 240 }

export function cardSize(text: string, kind: Kind = 'A'): Size {
  const oneLine = Math.ceil(text.length * CH) + PAD * 2
  const w = Math.max(MIN_W, Math.min(MAX_W[kind], oneLine))
  const perLine = Math.max(1, Math.floor((w - PAD * 2) / CH))
  const lines = Math.max(1, Math.ceil(text.length / perLine))
  return { w, h: PAD * 2 + TAG + lines * LINE }
}
```

- [ ] **步驟 4：跑 check，確認通過**

執行：`node src/v3/size.check.ts`
預期：`size ok`

- [ ] **步驟 5：commit**

```bash
git add src/v3/size.ts src/v3/size.check.ts
git commit -m "v3: card size follows the text (fixed padding, max width per kind)"
```

---

### Task 3：事實主軸排版（`spine.ts`）

**檔案：**
- 新增：`src/v3/spine.ts`、`src/v3/spine.check.ts`

**介面：**
- 使用：`Size`（Task 2）、`loops(edges)`（`src/v3/graph.ts`）、`Kind`（`src/v3/place.ts`）。
- 產出：
  - `type Side = 'spine' | 'up' | 'down' | 'next'`
  - `type Spine = { pos: Record<string, { x: number; y: number }>; side: Record<string, Side>; anchor: Record<string, string>; loop: Set<string> }`
  - `spine(cards: SC[], edges: SE[], sizeOf: (c: SC) => Size): Spine`，其中 `SC = { id: string; text: string; kind?: Kind; from?: number }`、`SE = { id: string; from: string; to: string }`
  - `curve(a: Box, b: Box): string`（SVG path `d`），`Box = { x: number; y: number; w: number; h: number }`
  - 常數 `SX = 56`（橫向間距）、`SY = 64`（縱向間距）

- [ ] **步驟 1：先寫會失敗的 check**

`src/v3/spine.check.ts`：
```ts
// node src/v3/spine.check.ts
import assert from 'node:assert/strict'
import { curve, spine, SX } from './spine.ts'
import { cardSize } from './size.ts'
import type { Kind } from './place.ts'

type C = { id: string; text: string; kind?: Kind; from?: number }
// the demo story (src/v3/demo.ts CARDS and LINES), from = the message it came from
const cards: C[] = [
  { id: 'c1', text: 'I just feel kind of pathetic tonight', kind: 'C', from: 0 },
  { id: 'a1', text: 'my friends all had dinner together on Saturday, and nobody asked me', kind: 'A', from: 1 },
  { id: 'b1', text: 'they don’t actually like me that much', kind: 'B', from: 2 },
  { id: 'a2', text: 'I just haven’t texted anyone all week', kind: 'A', from: 4 },
  { id: 'd1', text: 'Amy planned it last minute, and I’d told everyone I was busy that week', kind: 'DE', from: 5 },
  { id: 'd2', text: 'last month I was the one who set up dinner', kind: 'DE', from: 5 },
  { id: 'd3', text: 'one dinner doesn’t mean they don’t want you around', kind: 'DE', from: 6 },
  { id: 'n1', text: 'Text Mia and ask if she wants to get food on Thursday', kind: 'NEXT', from: 7 },
]
const e = (id: string, from: string, to: string) => ({ id, from, to })
const edges = [e('1', 'a1', 'b1'), e('2', 'b1', 'c1'), e('3', 'c1', 'a2'), e('4', 'a2', 'b1'), e('5', 'b1', 'd1'), e('6', 'b1', 'd2'), e('7', 'b1', 'd3'), e('8', 'a2', 'n1')]
const size = (c: C) => cardSize(c.text, c.kind)
const s = spine(cards, edges, size)
const box = (id: string) => ({ ...s.pos[id], ...size(cards.find((c) => c.id === id)!) })

// every card has a place
for (const c of cards) assert.ok(s.pos[c.id], `no place for ${c.id}`)
// facts: one row, in the order they happened, left to right
assert.equal(s.side.a1, 'spine')
assert.equal(s.side.a2, 'spine')
assert.ok(box('a1').x + box('a1').w + SX <= box('a2').x + 0.5)
const midY = (id: string) => box(id).y + box(id).h / 2
assert.ok(Math.abs(midY('a1') - midY('a2')) < 0.5) // same centre line
// thought / feeling: hang from the fact they follow from (lines traced back), alternating above / below in the order they were made
assert.equal(s.anchor.c1, 'a1')
assert.equal(s.anchor.b1, 'a1')
assert.equal(s.side.c1, 'up') // made first → above
assert.equal(s.side.b1, 'down') // made second → below
assert.ok(box('c1').y + box('c1').h <= box('a1').y) // above the spine
assert.ok(box('b1').y >= box('a1').y + box('a1').h) // below the spine
// another way: always below its fact, side by side
for (const id of ['d1', 'd2', 'd3']) assert.equal(s.side[id], 'down')
assert.ok(box('d1').x < box('d2').x && box('d2').x < box('d3').x)
// next step: a column right of the last fact
assert.equal(s.side.n1, 'next')
assert.ok(box('n1').x >= box('a2').x + box('a2').w + SX)
// the loop a1… b1 → c1 → a2 → b1 is marked
for (const id of ['2', '3', '4']) assert.ok(s.loop.has(id), `line ${id} is on the loop`)
assert.ok(!s.loop.has('8'))
// no two cards overlap
const ids = cards.map((c) => c.id)
for (const i of ids)
  for (const j of ids) {
    if (i >= j) continue
    const [p, q] = [box(i), box(j)]
    assert.ok(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y, `${i} overlaps ${j}`)
  }
// no facts at all: still a place for everyone, in one row
const none = spine([{ id: 'x', text: 'hurt', kind: 'C' }, { id: 'y', text: 'they hate me', kind: 'B' }], [], size)
assert.ok(none.pos.x && none.pos.y && none.pos.x.x < none.pos.y.x)
// curve: from the bottom of the upper card to the top of the lower one
const d = curve({ x: 0, y: 0, w: 100, h: 50 }, { x: 0, y: 200, w: 100, h: 50 })
assert.ok(d.startsWith('M 50 50 ') && d.endsWith(' 50 200'), d)
console.log('spine ok')
```

- [ ] **步驟 2：跑一次，確認失敗**

執行：`node src/v3/spine.check.ts`
預期：失敗，錯誤是 `Cannot find module './spine.ts'`。

- [ ] **步驟 3：實作**

`src/v3/spine.ts`：
```ts
// Where the cards lie on the v3 map (plain code, no AI).
//   the spine: what happened, one row through the middle, left to right in the order it happened; it never moves
//   thought / feeling: over the fact they follow from, alternating above / below in the order they were made
//   another way: fanned out below its fact · next step: a column right of the last fact
import { loops } from './graph.ts'
import type { Kind } from './place.ts'
import type { Size } from './size.ts'

type SC = { id: string; text: string; kind?: Kind; from?: number }
type SE = { id: string; from: string; to: string }
export type Box = { x: number; y: number; w: number; h: number }
export type Side = 'spine' | 'up' | 'down' | 'next'
export type Spine = { pos: Record<string, { x: number; y: number }>; side: Record<string, Side>; anchor: Record<string, string>; loop: Set<string> }

export const SX = 56 // between cards side by side
export const SY = 64 // between the spine and the cards above / below it, and between stacked cards

const LATE = 1e9 // a card with no message number sorts last

export function spine(cards: SC[], edges: SE[], sizeOf: (c: SC) => Size): Spine {
  const sorted = cards.map((c, i) => ({ c, i })).sort((a, b) => (a.c.from ?? LATE) - (b.c.from ?? LATE) || a.i - b.i).map((x) => x.c)
  const pos: Spine['pos'] = {}
  const side: Spine['side'] = {}
  const anchor: Spine['anchor'] = {}
  const loop = new Set(loops(edges).flat())
  const facts = sorted.filter((c) => c.kind === 'A')

  if (!facts.length) {
    // nothing that happened yet: everyone in one row
    let x = 0
    for (const c of sorted) (pos[c.id] = { x, y: 0 }), (side[c.id] = 'spine'), (x += sizeOf(c).w + SX)
    return { pos, side, anchor, loop }
  }

  // the spine, centred on one line
  const rowH = Math.max(...facts.map((f) => sizeOf(f).h))
  let x = 0
  for (const f of facts) {
    const s = sizeOf(f)
    pos[f.id] = { x, y: (rowH - s.h) / 2 }
    side[f.id] = 'spine'
    x += s.w + SX
  }
  const spineEnd = x - SX
  const isFact = new Set(facts.map((f) => f.id))
  const factOf = new Map(facts.map((f) => [f.id, f]))
  const mid = (id: string) => pos[id].x + sizeOf(factOf.get(id)!).w / 2

  // which fact a card hangs from: follow the lines back to the nearest fact; otherwise the last fact said before it; otherwise the first
  const anchorOf = (c: SC): string => {
    const seen = new Set([c.id])
    let todo = [c.id]
    while (todo.length) {
      const next: string[] = []
      for (const id of todo)
        for (const e of edges) {
          if (e.to !== id || seen.has(e.from)) continue
          if (isFact.has(e.from)) return e.from
          seen.add(e.from)
          next.push(e.from)
        }
      todo = next
    }
    return (facts.filter((f) => (f.from ?? LATE) <= (c.from ?? LATE)).at(-1) ?? facts[0]).id
  }

  // how far out each fact's stacks reach: up = the next free bottom edge above, down = the next free top edge below
  const up: Record<string, number> = {}
  const down: Record<string, number> = {}
  const upEdge = (a: string) => up[a] ?? -SY
  const downEdge = (a: string) => down[a] ?? rowH + SY

  let flip = 0
  for (const c of sorted) {
    if (isFact.has(c.id) || c.kind === 'DE' || c.kind === 'NEXT') continue
    const a = anchorOf(c)
    const s = sizeOf(c)
    anchor[c.id] = a
    if (flip++ % 2 === 0) {
      const y = upEdge(a) - s.h
      pos[c.id] = { x: mid(a) - s.w / 2, y }
      side[c.id] = 'up'
      up[a] = y - SY
    } else {
      const y = downEdge(a)
      pos[c.id] = { x: mid(a) - s.w / 2, y }
      side[c.id] = 'down'
      down[a] = y + s.h + SY
    }
  }

  // another way: one row per fact, below everything else under it, centred under the fact
  const fans = new Map<string, SC[]>()
  for (const c of sorted) if (c.kind === 'DE') (anchor[c.id] = anchorOf(c)), (fans.get(anchor[c.id]) ?? fans.set(anchor[c.id], []).get(anchor[c.id])!).push(c)
  for (const [a, row] of fans) {
    const widths = row.map((c) => sizeOf(c).w)
    const total = widths.reduce((t, w) => t + w, 0) + SX * (row.length - 1)
    const y = downEdge(a)
    let at = mid(a) - total / 2
    row.forEach((c, i) => {
      pos[c.id] = { x: at, y }
      side[c.id] = 'down'
      at += widths[i] + SX
    })
    down[a] = y + Math.max(...row.map((c) => sizeOf(c).h)) + SY
  }

  // next steps: a column right of the spine
  let ny = 0
  for (const c of sorted) {
    if (c.kind !== 'NEXT') continue
    pos[c.id] = { x: spineEnd + SX * 2, y: ny }
    side[c.id] = 'next'
    ny += sizeOf(c).h + SY / 2
  }

  // neighbours' stacks can collide: push a card further out (away from the spine) until it is clear of the ones already settled
  const settled: Box[] = sorted.filter((c) => side[c.id] === 'spine' || side[c.id] === 'next').map((c) => ({ ...pos[c.id], ...sizeOf(c) }))
  const hit = (p: Box, q: Box) => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h
  for (const c of sorted) {
    if (side[c.id] !== 'up' && side[c.id] !== 'down') continue
    const b: Box = { ...pos[c.id], ...sizeOf(c) }
    for (let guard = 0; guard < 100; guard++) {
      const o = settled.find((q) => hit(b, q))
      if (!o) break
      b.y = side[c.id] === 'up' ? o.y - SY - b.h : o.y + o.h + SY
    }
    pos[c.id] = { x: b.x, y: b.y }
    settled.push(b)
  }
  return { pos, side, anchor, loop }
}

// A soft curve between two cards (Figma: thin lines that branch): it leaves the side of `a` that faces `b` and arrives at the facing side of `b`.
export function curve(a: Box, b: Box): string {
  const [acx, acy, bcx, bcy] = [a.x + a.w / 2, a.y + a.h / 2, b.x + b.w / 2, b.y + b.h / 2]
  if (b.y >= a.y + a.h) return vertical(acx, a.y + a.h, bcx, b.y) // b below a
  if (b.y + b.h <= a.y) return vertical(acx, a.y, bcx, b.y + b.h) // b above a
  const [x1, x2] = bcx >= acx ? [a.x + a.w, b.x] : [a.x, b.x + b.w] // side by side
  const mx = (x1 + x2) / 2
  return `M ${x1} ${acy} C ${mx} ${acy}, ${mx} ${bcy}, ${x2} ${bcy}`
}
const vertical = (x1: number, y1: number, x2: number, y2: number) => {
  const my = (y1 + y2) / 2
  return `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`
}
```

- [ ] **步驟 4：跑 check，確認通過**

執行：`node src/v3/spine.check.ts`
預期：`spine ok`。如果是「overlaps」失敗，調整的是推開那段邏輯，不要改 check 的期待。

- [ ] **步驟 5：commit**

```bash
git add src/v3/spine.ts src/v3/spine.check.ts
git commit -m "v3: fact spine layout (facts in a row, others above/below, DE fans, next-step column)"
```

---

### Task 4：把主軸接進地圖，拿掉圈和道路

**檔案：**
- 修改：`src/v3/build.ts`、`src/v3/MapApp.tsx`、`src/v3/demo.ts`
- 刪除：`src/v3/flow.ts`、`src/v3/flow.check.ts`、`src/v3/road.ts`、`src/v3/road.check.ts`、`src/v3/Road.tsx`

**介面：**
- 使用：`spine`、`curve`、`Box`、`Side`（Task 3）；`cardSize`（Task 2）。
- 產出：`State` 不再有 `round`、`peers`；`Edge` 多 `loop?: boolean`；`arrange(st)` 回傳每張卡的 `x, y`。

這個 task 是在一個 1800 行的元件裡「拆東西」，沒辦法事先寫出完整 diff。照下面的順序做，每一步都用 `npx tsc -b` 確認型別錯誤只出現在還沒處理的地方。

- [ ] **步驟 1：`build.ts` 改用 spine**

`arrange` 換成：
```ts
export function arrange<T extends Pick<State, 'cards' | 'edges'>>(st: T, hOf?: (id: string) => number): T {
  const size = (c: { id: string; text: string; kind?: Kind }) => {
    const s = cardSize(c.text, c.kind)
    return hOf ? { w: s.w, h: hOf(c.id) } : s
  }
  const sp = spine(st.cards, st.edges, size)
  const cards = st.cards.map((c) => ({ ...c, ...sp.pos[c.id], pile: undefined }))
  const edges = st.edges.map((e) => ({ ...e, loop: sp.loop.has(e.id) || undefined, route: undefined, arc: undefined, at: undefined }))
  return { ...st, cards, edges }
}
```
`lay` 裡的 `CARD_W`／`estH` 換成 `cardSize(c.text, c.kind)` 的 `w`／`h`；`reroute` 整個刪掉（線改成每次 render 由 `curve` 即時算，不用再存路徑）。import 改成 `import { spine } from './spine.ts'`、`import { cardSize } from './size.ts'`，刪掉 `flow.ts` 的 import。

- [ ] **步驟 2：刪掉圈與道路的檔案**

```bash
git rm src/v3/flow.ts src/v3/flow.check.ts src/v3/road.ts src/v3/road.check.ts src/v3/Road.tsx
npx tsc -b 2>&1 | grep -c "error" || true
```
接下來把錯誤一個個修掉。

- [ ] **步驟 3：`MapApp.tsx` 拿掉圈與道路**

用 `grep -n` 找到下面這些，逐一處理：
- 第 12–14 行的 `flow.ts`／`road.ts`／`Road.tsx` import → 刪掉。
- `State` 型別裡的 `peers?`、`round?` → 刪掉；`Edge` 加 `loop?: boolean`。
- `snapToRing`（拖曳時）→ 刪掉，拖曳就是一般移動；**`kind === 'A'` 的卡不能拖**（在拖曳開始的 handler 一開頭 `if (card.kind === 'A') return`）。
- `escapeOf`、`buildRoad`、`arcGeo`、`routeGeo`、`<Road …/>`、`openSegs`、Summary 的光點走路動畫（`drawnTo`、`getPointAtLength`）→ 全部刪掉。按 Summary 改成：`fitView` 全部卡片之後直接打開總結。
- `quietEdges`、`peers` 相關的 UI（並排虛線）→ 刪掉。
- 卡片寬高：`CARD_W`、`estH(...)` 換成 `cardSize(c.text, c.kind)`；卡片的 `style` 用 `width: size.w`（高度交給內容自然撐開，量到的高度照舊回傳給 `hOf`）。
- 連線改成：
```tsx
<svg className="tm3-lines" aria-hidden="true">
  <defs>
    <marker id="tm3-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
      <path d="M 0 1 L 7 4 L 0 7" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </marker>
  </defs>
  {s.edges.map((e) => {
    const [a, b] = [byId.get(e.from), byId.get(e.to)]
    if (!a || !b) return null
    return <path key={e.id} className={'tm3-line' + (e.loop ? ' is-loop' : '') + (e.by === 'ai' ? ' is-waiting' : '') + (e.cut ? ' is-cut' : '')} d={curve(boxOf(a), boxOf(b))} markerEnd="url(#tm3-arrow)" />
  })}
</svg>
```
其中 `byId = new Map(s.cards.map((c) => [c.id, c]))`，`boxOf(c) = { x: c.x, y: c.y, w: cardSize(c.text, c.kind).w, h: hOf(c.id) }`（`hOf` 用原本量卡片高度的函式）。
- 引導流程用到的 `walkPlan`、`walkWhy`、提示階梯、「選哪條線打斷」的 UI 保留；選線時改成點那條 `.tm3-line`（原本點道路的 handler 掛到 path 上）。

- [ ] **步驟 4：`demo.ts` 的 `demoState`**

`arrange({ ...st, pick: 'DE', edges: … })` 改成不帶 `pick`、不帶 `peers` 的版本；其他不動。

- [ ] **步驟 5：驗證**

```bash
npm run build && npm run lint
for f in src/v3/*.check.ts; do node "$f" || exit 1; done
git diff --stat main -- src/map
```
預期：全部通過，`src/map` 沒變。用 preview 開 `/v3?demo`，從 Demo 選單跳到地圖（`laid`），確認：
- 兩張事實卡排成中間一列；「pathetic」在上、「they don't like me」在下；三張 Another way 在下面並排；Text Mia 在最右邊。
- 連線是細曲線加箭頭；圈上的線比較深；沒有粗道路。
- 事實卡拖不動，其他卡拖得動，拖的時候線會跟著動。
- 引導流程能從頭走到選打斷點，Summary 能打開。
截圖存起來，交給下一步比對。

- [ ] **步驟 6：commit**

```bash
git add -A src/v3
git commit -m "v3: map uses the fact spine; ring, road and summary light walk removed"
```

---

### Task 5：淺色診所風樣式（照 Figma）

**檔案：**
- 修改：`src/v3/map.css`、`src/v3/MapApp.tsx`（卡片 class）、`src/v3/ExplainPanel.tsx`（只改 class）
- 刪除：`src/v3/cards/*.svg`（改用 CSS 畫卡片）

**介面：**
- 產出：`.tm` 上的 CSS 變數（下表）；卡片 class `tm3-card is-A|is-B|is-C|is-DE|is-NEXT`。

- [ ] **步驟 1：從 Figma 拿精確數值**

先載入 `figma:figma-design-to-code` skill，再對 frame `310:4587` 跑 `get_design_context`（fileKey `gOyP1yjBR6fme0R6a9GuCB`）。另外對其中幾個節點拿細節：事實卡 `310:4480`、Thought 卡 `310:4562`、Felt 卡 `310:4483`、Another way 卡 `310:4482`、Next step 卡 `310:4484`、標籤 `310:4499`、連線 `310:4610`。把背景漸層、每種卡的填色／漸層／透明度／模糊、邊框、圓角、標籤樣式、字型、線色記下來，填進下一步的變數表。Figma 是 4272px 寬的畫布，換成網頁尺寸時大約除以 2。

- [ ] **步驟 2：改 `map.css` 的 token**

把 `.tm` 的深色 token 換掉。下面是預設值，步驟 1 拿到的數字一律優先：
```css
.tm {
  --bg-top: #5fa4f6;          /* sky, top (Figma frame top) */
  --bg-bottom: #ffffff;       /* fades to white at the bottom */
  --ink: #0a0908;
  --muted: #5d6470;
  --glass: rgba(255, 255, 255, 0.45);
  --glass-border: rgba(255, 255, 255, 0.95);
  --blur: 24px;
  --radius: 20px;
  --line: #1d4f91;            /* thin connector lines */
  --line-loop: #0b3a78;
  --accent: #1a73e8;          /* buttons, focus ring, send */
  --band-thought: #8cc8ff;    /* Thought / Felt: blue band from the bottom */
  --band-another: #f6d08a;    /* Another way: amber band */
  --band-next: #b8e07a;       /* Next step: green band */
  background: linear-gradient(180deg, var(--bg-top) 0%, #cfe2f8 55%, var(--bg-bottom) 100%);
  color: var(--ink);
}
```

- [ ] **步驟 3：卡片樣式**

```css
.tm3-card {
  position: absolute;
  padding: 24px 24px 60px;
  border-radius: var(--radius);
  border: 2px solid var(--glass-border);
  background: var(--glass);
  backdrop-filter: blur(var(--blur));
  -webkit-backdrop-filter: blur(var(--blur));
  color: var(--ink);
  font: 500 15px/22px Inter, system-ui, sans-serif;
  box-shadow: 0 8px 24px rgba(26, 115, 232, 0.08);
}
.tm3-card.is-A { border-color: rgba(255, 255, 255, 0.6); background: rgba(232, 241, 252, 0.7); }
.tm3-card.is-B, .tm3-card.is-C { background: linear-gradient(180deg, var(--glass) 55%, var(--band-thought) 100%); }
.tm3-card.is-DE { background: linear-gradient(180deg, var(--glass) 60%, var(--band-another) 100%); }
.tm3-card.is-NEXT { background: linear-gradient(180deg, var(--glass) 55%, var(--band-next) 100%); }
.tm3-card .tm3-tag {
  position: absolute; left: 16px; bottom: 14px;
  padding: 3px 10px; border-radius: 999px;
  background: rgba(255, 255, 255, 0.55); border: 1px solid rgba(255, 255, 255, 0.9);
  font: 500 11px/16px Inter, system-ui, sans-serif; color: var(--ink);
}
.tm3-card.is-A .tm3-tag { text-transform: uppercase; letter-spacing: 0.04em; }
.tm3-lines { position: absolute; inset: 0; overflow: visible; pointer-events: none; color: var(--line); }
.tm3-line { fill: none; stroke: var(--line); stroke-width: 1.5; pointer-events: stroke; }
.tm3-line.is-loop { stroke: var(--line-loop); stroke-width: 2; }
.tm3-line.is-waiting { stroke-dasharray: 4 6; opacity: 0.6; }
.tm3-line.is-cut { opacity: 0.25; }
```
`MapApp.tsx` 裡的卡片換成 `className={'tm3-card is-' + (c.kind ?? 'A')}`，底部標籤文字：A＝`What happened`、B＝`Thought`、C＝`Felt`、DE＝`Another way`、NEXT＝`Next step`。刪掉 `cards/*.svg` 的 import 與檔案。

- [ ] **步驟 4：其他畫面換成同一套語言**

聊天欄、輸入框、按鈕、對話框（命名感受、加一步、API key、危機卡、總結、Demo 選單）、右側說明面板：深色底改成白色霧面玻璃（`--glass`＋blur＋白邊），主按鈕用 `--accent` 藍底白字，次要按鈕白底藍字。按鈕維持原本瘦版的尺寸（約 `3px 10px`、最小高度 28px）。用 `grep -n "#1B1714\|#120F0D\|#3A342F\|#F3F0EB\|rgba(27" src/v3/map.css` 確認深色值全部換掉（應該沒有輸出）。

- [ ] **步驟 5：驗證**

```bash
npm run build && npm run lint
for f in src/v3/*.check.ts; do node "$f" || exit 1; done
git diff --stat main -- src/map
```
用 preview 開 `/v3?demo`，把聊天、地圖、總結三個畫面截圖，和 Figma `310:4587` 的截圖並排比較，確認背景漸層、卡片玻璃感、色帶、標籤、線條都一致。也開 `/map?demo` 確認舊版還是深色、沒變。

- [ ] **步驟 6：commit**

```bash
git add -A src/v3
git commit -m "v3: light clinic look from Figma (glass cards, colour bands, thin lines)"
```

---

### Task 6：收尾驗收與 PR

- [ ] **步驟 1：派 verifier agent 驗收**：只給它設計文件路徑、這份計畫的路徑、`/v3?demo` 怎麼開，不附我的說明。

- [ ] **步驟 2：修掉 verifier 抓到的問題**，每修一項重跑 build／lint／checks。

- [ ] **步驟 3：push 並開 PR**（標題 `v3 part 1: clinic look + fact spine at /v3`）。PR 說明寫明：`/map` 沒動、`v2-dark-road` tag 已打、需要林育靖看過排版（他做的圈被主軸取代，只在 v3）。

---

## 之後的兩塊（各自另寫計畫）

- **第 2 塊：邊欄評論**：`brain.ts` 加 `comment` route、三種人格的 prompt、草稿卡 UI、demo 腳本。
- **第 3 塊：三天後回訪**：`.ics` 下載、重開時的 Did it happen? 畫面、回答變成新的事實卡、Demo 選單「假裝過了三天」。

這兩塊都長在第 1 塊做出來的 `/v3` 上，所以第 1 塊合併後再寫。
