# Thought Map v3 第 2 塊：邊欄評論 實作計畫

> **給執行的 agent：** 必用子技能：superpowers:subagent-driven-development（建議）或 superpowers:executing-plans，逐項執行。步驟用 `- [ ]` 打勾追蹤。

**目標：** 在 `/v3` 的地圖上加「邊欄評論」：使用者選一種 AI 人格，再選一張藍卡（想法或感受）和一張事件卡，AI 用那個人格的口吻產生一張「另一種看法」或「下一步」草稿卡，並用白話點出認知陷阱；卡片永遠標示是邊欄評論，按保留才進地圖。

**做法：** 純邏輯（人格定義、prompt、輸出檢查、草稿卡的建立與保留）放新檔 `src/v3/side.ts` 並寫 self-check；AI 走 `brain.ts` 新增的 `comment` route；本機伺服器加 `/api/v3/` 路徑接 v3 的 brain（順便修好「本機伺服器拿不到 `at`」）；畫面在 `MapApp.tsx` 加按鈕、選擇面板、草稿卡；demo 有三種人格的腳本。

**技術：** React 19 + TypeScript + Vite + `@anthropic-ai/sdk`（已有），無新套件。self-check 用 `node <檔案>.check.ts`。

設計文件：`docs/superpowers/specs/2026-11-29-v3-fact-spine-design.md`（Part 2）
Demo 故事：`docs/demo-story-v3.md`

## 全域限制

- 不動 `src/map/`：每個 task 結束跑 `git diff --stat main -- src/map`，必須是空的。
- 分支 `feat/v3-fact-spine`（或從它開新分支 `feat/v3-side-comments`）；不直接 commit 到 main。
- 每個 task 完成要跑：`npm run build`、`npm run lint`（不能新增 error）、`for f in src/v3/*.check.ts src/map/*.check.ts; do node "$f" || exit 1; done`。
- AI 規則不變：`brain.ts` 的 `NEVER`（不診斷、不用臨床／分析詞如 catastrophizing、不說 should／must）。認知陷阱一律用白話，例如「把一次當成永遠」。
- 「藍色卡片」＝ Thought（B）與 Felt（C）。事件卡＝ A。
- 三種人格固定：Good friend、Philosopher、Scientist。
- 評論卡永遠帶標示「Side comment · <人格>」，保留後也不拿掉（讓人分得出哪些話不是自己說的）。
- 程式碼、commit message 用英文；commit 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。

## 檔案地圖

| 檔案 | 動作 | 負責什麼 |
| --- | --- | --- |
| `src/v3/side.ts` | 新增 | 人格定義、prompt 文字、輸出檢查 `commentProblems`、建立草稿卡 `draftCard`、保留／丟棄 |
| `src/v3/side.check.ts` | 新增 | 上面這些的 self-check |
| `src/v3/brain.ts` | 改 | 新增 `case 'comment'` |
| `server/index.ts` | 改 | 新增 `/api/v3/` 路徑，用 `src/v3/brain.ts` 的 `mapRoute` |
| `src/v3/link.ts` | 改 | v3 打 `api/v3/` 而不是 `api/map/` |
| `src/v3/demo.ts` | 改 | 三種人格的腳本評論 `DEMO_COMMENTS` |
| `src/v3/MapApp.tsx` | 改 | 按鈕、選擇面板、草稿卡、保留／丟棄、說明面板文字 |
| `src/v3/map.css` | 改 | 面板、草稿卡虛線框、「Side comment」標籤 |

---

### Task 1：本機伺服器接上 v3 的 AI

**檔案：** 修改 `server/index.ts`、`src/v3/link.ts`

**介面：** 產出 `POST /api/v3/<route>` → `src/v3/brain.ts` 的 `mapRoute`。

- [ ] **步驟 1：server 加路徑**

在 `server/index.ts` 頂端：
```ts
import { mapRoute as mapRouteV3 } from '../src/v3/brain.ts'
```
在 `/api/map/` 那段**前面**加一段一樣結構的處理，只差前綴和函式：
```ts
  if (req.url?.startsWith('/api/v3/') && req.method === 'POST') {
    if (!client) return json(503, { error: 'no ANTHROPIC_API_KEY on the server' })
    let body = ''
    for await (const chunk of req) body += chunk
    if (body.length > 200_000) return json(413, { error: 'too large' })
    try {
      const out = await mapRouteV3(client, MODEL, req.url.slice('/api/v3/'.length), JSON.parse(body))
      return out ? json(200, out) : json(422, { error: 'no answer passed the checks' })
    } catch (e) {
      const msg = e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e)
      console.error('[v3]', msg)
      return json(502, { error: msg })
    }
  }
```

- [ ] **步驟 2：v3 改打新路徑**

`src/v3/link.ts` 的 `ai()` 裡，把 `` `${import.meta.env.BASE_URL}api/map/${path}` `` 改成 `` `${import.meta.env.BASE_URL}api/v3/${path}` ``。

- [ ] **步驟 3：驗證**

```bash
npm run build && npm run lint
node --check server/index.ts 2>/dev/null || node -e "import('./server/index.ts')" --input-type=module 2>&1 | head -3
git diff --stat main -- src/map
```
（server 用 Node 原生 TS；若 `node --check` 不支援 .ts，就啟動 `npm run server` 幾秒確認沒有 import 錯誤再停掉。）有 `.env` 的話，用 `curl -s -X POST localhost:8787/api/v3/kind -H 'content-type: application/json' -d '{"text":"they hate me"}'` 應回 `{"kind":"B"}`；沒有 key 就回 503，也算路徑接通。

- [ ] **步驟 4：commit** `server: route /api/v3/ to the v3 brain`

---

### Task 2：人格與評論的純邏輯（`side.ts`）

**檔案：** 新增 `src/v3/side.ts`、`src/v3/side.check.ts`

**介面：**
- 產出：
  - `type Persona = 'friend' | 'philosopher' | 'scientist'`
  - `PERSONAS: Record<Persona, { name: string; blurb: string; voice: string }>`
  - `type Comment = { kind: 'DE' | 'NEXT'; text: string; trap: string }`
  - `commentProblems(c: Comment): string[]`（空陣列＝通過）
  - `type SideMeta = { persona: Persona; on: string; fact: string; trap: string; draft?: boolean }`
  - `draftCard(c: Comment, meta: Omit<SideMeta, 'trap' | 'draft'>, at: { x: number; y: number }): DraftCard`，`DraftCard = { id: string; text: string; kind: 'DE' | 'NEXT'; src: 'side'; side: SideMeta; x: number; y: number; stack: string[]; t: number }`
  - `keepCard<T extends { side?: SideMeta }>(c: T): T`（拿掉 `draft`，保留其他標示）
  - `sideLabel(p: Persona): string` → `"Side comment · Philosopher"`

- [ ] **步驟 1：先寫會失敗的 check**

`src/v3/side.check.ts`：
```ts
// node src/v3/side.check.ts
import assert from 'node:assert/strict'
import { commentProblems, draftCard, keepCard, PERSONAS, sideLabel } from './side.ts'

assert.deepEqual(Object.keys(PERSONAS), ['friend', 'philosopher', 'scientist'])
assert.equal(sideLabel('philosopher'), 'Side comment · Philosopher')

const ok = { kind: 'DE' as const, text: 'A talk tomorrow is a question, not an answer yet.', trap: 'reading his mind before he has said anything' }
assert.deepEqual(commentProblems(ok), [])
assert.ok(commentProblems({ ...ok, text: '' }).length) // empty
assert.ok(commentProblems({ ...ok, text: 'word '.repeat(31) }).length) // over 30 words
assert.ok(commentProblems({ ...ok, trap: 'catastrophizing' }).length) // clinical / analysis word
assert.ok(commentProblems({ ...ok, text: 'You should just ask him.' }).length) // advice word
assert.ok(commentProblems({ ...ok, trap: 'x '.repeat(16) }).length) // trap over 15 words

const d = draftCard(ok, { persona: 'scientist', on: 'b1', fact: 'a1' }, { x: 10, y: 20 })
assert.equal(d.src, 'side')
assert.equal(d.side.draft, true)
assert.equal(d.side.trap, ok.trap)
assert.equal(d.kind, 'DE')
const k = keepCard(d)
assert.equal(k.side?.draft, undefined) // kept: no longer a draft…
assert.equal(k.side?.persona, 'scientist') // …but still marked as a side comment
console.log('side ok')
```

- [ ] **步驟 2：跑，確認失敗**：`node src/v3/side.check.ts` → `Cannot find module './side.ts'`

- [ ] **步驟 3：實作**

`src/v3/side.ts`：
```ts
// Side comments: the person invites an AI persona to comment on one thought/feeling and one fact on their map.
// The answer becomes a draft card (another way to see it, or a small next step) that is always marked as not the person's own words.
import { problems } from './mapchecks.ts'

export type Persona = 'friend' | 'philosopher' | 'scientist'
export const PERSONAS: Record<Persona, { name: string; blurb: string; voice: string }> = {
  friend: {
    name: 'Good friend',
    blurb: 'Warm and on your side. Names what is hard, then offers a gentler reading.',
    voice: 'You are their good friend: warm, plain, on their side. First acknowledge in a few words what is hard, then offer a gentler, still honest way to read it.',
  },
  philosopher: {
    name: 'Philosopher',
    blurb: 'Asks what the thought assumes: the always, never and must inside it.',
    voice: 'You are a calm philosopher in the Socratic manner: you look at what the thought takes for granted (always, never, must, everyone) and loosen it with one clear observation.',
  },
  scientist: {
    name: 'Scientist',
    blurb: 'A calm detective: looks at the evidence and at other explanations.',
    voice: 'You are a calm scientist, like a detective: you weigh what is actually known against what is guessed, and point to one other explanation the facts also fit.',
  },
}
export const sideLabel = (p: Persona) => `Side comment · ${PERSONAS[p].name}`

export type Comment = { kind: 'DE' | 'NEXT'; text: string; trap: string }
const CLINICAL = /\b(catastroph\w*|distortion\w*|rumination|ruminat\w*|anxiety disorder|depress\w*|trauma\w*|symptom\w*|black[- ]and[- ]white thinking|mind[- ]reading|overgeneraliz\w*|personaliz\w*)\b/i
const ADVICE = /\b(you should|you must|you need to|i recommend|you have to)\b/i
const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length

// Plain words only: the trap is named the way a friend would say it ("reading his mind before he has said anything"), never as a clinical label.
export function commentProblems(c: Comment): string[] {
  const out: string[] = []
  if (!c.text.trim()) out.push('empty text')
  if (words(c.text) > 30) out.push('text over 30 words')
  if (!c.trap.trim()) out.push('empty trap')
  if (words(c.trap) > 15) out.push('trap over 15 words')
  if (CLINICAL.test(c.text) || CLINICAL.test(c.trap)) out.push('clinical or analysis word')
  if (ADVICE.test(c.text)) out.push('advice word')
  if (c.kind !== 'DE' && c.kind !== 'NEXT') out.push('bad kind')
  return [...out, ...problems(c.text, { maxWords: 30, maxQ: 1 }).filter((p) => !p.startsWith('strong advice') || !out.includes('advice word'))]
}

export type SideMeta = { persona: Persona; on: string; fact: string; trap: string; draft?: boolean }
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
```
> 注意：`problems()` 在 `src/v3/mapchecks.ts`，執行前先 `grep -n "export function problems" src/v3/mapchecks.ts` 確認簽名（`problems(text, { maxWords?, maxQ?, noCommon? })`）。若它回的訊息字串與上面的過濾寫法對不上，就把最後一行改成只回 `out`，並在 check 裡維持同樣的期待。

- [ ] **步驟 4：跑 check**：`node src/v3/side.check.ts` → `side ok`

- [ ] **步驟 5：commit** `v3: side comment personas, checks and draft cards`

---

### Task 3：AI 的 `comment` route

**檔案：** 修改 `src/v3/brain.ts`

**介面：**
- 使用：`PERSONAS`、`commentProblems`、`type Comment`、`type Persona`（Task 2）。
- 產出：`mapRoute(client, model, 'comment', body)`，`body = { persona: Persona; thought: { text: string; kind: 'B' | 'C' }; fact: { text: string }; cards: { text: string; kind?: string }[] }` → `Comment | null`。

- [ ] **步驟 1：加 system prompt 與 case**

在 `brain.ts` 的 prompt 常數區加：
```ts
const COMMENT = (voice: string) => `${voice}
The person invited you to leave ONE side comment on their thought map. They chose one thing they told themselves or felt, and one thing that happened. Comment only on those, in your voice, in at most 30 words, speaking to them as "you".
Return:
kind: "DE" if your comment is another way to see the thought; "NEXT" if it is one small, concrete thing they could do soon (in their hands, phrased as an option, never an order).
text: the comment itself.
trap: in plain everyday words (at most 15 words), the thinking trap you noticed between what happened and what they told themselves, e.g. "reading his mind before he has said anything", "turning one time into always". Never a clinical or textbook label.
${NEVER}`
```
在 `switch (path)` 裡加（照現有 `ask<T>(client, model, system, content, schema, check)` 用法）：
```ts
    case 'comment': {
      const p = PERSONAS[b.persona as Persona]
      if (!p || !b.thought?.text || !b.fact?.text) return null
      const content = `What happened: "${String(b.fact.text).slice(0, 300)}"\nWhat they ${b.thought.kind === 'C' ? 'felt' : 'told themselves'}: "${String(b.thought.text).slice(0, 300)}"\nThe rest of their map, for context only:\n${(b.cards ?? []).slice(0, 20).map((c: { text: string; kind?: string }) => `- (${c.kind ?? '?'}) ${String(c.text).slice(0, 200)}`).join('\n')}`
      return ask<Comment>(client, model, COMMENT(p.voice), content, S({ kind: { type: 'string', enum: ['DE', 'NEXT'] }, text: str, trap: str }), commentProblems)
    }
```
import：`import { commentProblems, PERSONAS, type Comment, type Persona } from './side.ts'`

- [ ] **步驟 2：驗證**：`npm run build && npm run lint`，全部 check。有 key 時（`.env` 或瀏覽器 key）用 dev panel 或 console 打 `ai('comment', {...})` 對三種人格各試一次，回傳要通過 `commentProblems`；沒 key 就在報告寫「未實測真 AI」。

- [ ] **步驟 3：commit** `v3: comment route in the brain (three personas)`

---

### Task 4：demo 的三種人格腳本

**檔案：** 修改 `src/v3/demo.ts`、`src/v3/demo.check.ts`

**介面：** 產出 `DEMO_COMMENTS: Record<Persona, Comment>` 與 `demoComment(persona: Persona): Comment`。demo 預設搭配的卡是 `B_next`「I'm next」＋ `A_talk`「my boss stopped by my desk…」。

- [ ] **步驟 1：加腳本**
```ts
export const DEMO_COMMENTS: Record<Persona, Comment> = {
  friend: { kind: 'DE', text: 'Of course your chest is tight; you have been carrying two jobs. "Let\'s talk" after that could just as easily be about the extra work.', trap: 'filling the silence with the worst ending' },
  philosopher: { kind: 'DE', text: '"I\'m next" treats one sentence as a verdict. A talk is a question that has not been asked yet.', trap: 'turning "we need to talk" into "you\'re fired"' },
  scientist: { kind: 'NEXT', text: 'You could test it: write down what you know for sure about the talk, and ask him the topic first thing.', trap: 'treating a guess about his reasons as a fact' },
}
export const demoComment = (p: Persona) => DEMO_COMMENTS[p]
```
（字數都要 ≤30、陷阱 ≤15、不能有 should/must；用 `commentProblems` 檢查。）

- [ ] **步驟 2：check**：在 `demo.check.ts` 加 `for (const p of Object.keys(DEMO_COMMENTS)) assert.deepEqual(commentProblems(DEMO_COMMENTS[p as Persona]), [], p)`。跑 → `demo ok`。

- [ ] **步驟 3：commit** `v3: scripted side comments for the demo`

---

### Task 5：地圖上的邊欄評論 UI

**檔案：** 修改 `src/v3/MapApp.tsx`、`src/v3/map.css`、（說明面板文字在 `MapApp.tsx` 決定 `why`）

**介面：**
- `Card` 型別（`src/v3/MapApp.tsx:20`）加 `side?: SideMeta`，`Src` 加 `'side'`。
- 新 state：`const [comment, setComment] = useState<null | { step: 'persona' | 'pick' | 'thinking' | 'error'; persona?: Persona; on?: string; fact?: string }>(null)`

- [ ] **步驟 1：按鈕**：地圖階段（`s.phase === 'map'`，引導流程**結束後**或沒有引導時）在頂部列（Summary／New map 旁）加 `Side comment` 按鈕，`onClick={() => setComment({ step: 'persona' })}`。引導流程進行中隱藏（不打斷流程）。

- [ ] **步驟 2：選人格面板**：白色玻璃小面板（沿用對話框的玻璃樣式），標題「Invite a side comment」，三個選項各顯示 `PERSONAS[p].name` 和 `blurb`，點一個 → `{ step: 'pick', persona }`。右上角 × 關閉。

- [ ] **步驟 3：選卡**：`step === 'pick'` 時面板改成兩格「Thought or feeling」「What happened」，提示「Tap a blue card and a fact on the map」。這時點卡片不進入一般的選取／編輯：點 B／C 卡填 `on`，點 A 卡填 `fact`，其他卡不能點（降低透明度 0.4）。可點的卡加 `.is-pickable` 外框。兩格都有值時出現主按鈕 **Comment**。

- [ ] **步驟 4：呼叫 AI 與草稿卡**：按 Comment → `step: 'thinking'`（按鈕顯示「Thinking…」）。
```ts
const c = s.demo ? demoComment(comment.persona!) : await ai<Comment>('comment', { persona, thought: { text: on.text, kind: on.kind }, fact: { text: fact.text }, cards: s.cards.map((x) => ({ text: x.text, kind: x.kind })) })
if (!c) return setComment({ ...comment, step: 'error' }) // 面板顯示「Couldn’t comment right now.」＋ Try again
const spot = freeSpot(boxesOf(s.cards), on.x + 40, on.y + cardSize(on.text, on.kind).h + 40) // 用現有 freeSpot，放在選的藍卡附近
const d = draftCard(c, { persona, on: on.id, fact: fact.id }, spot)
setS((st) => ({ ...st, cards: [...st.cards, d], edges: [...st.edges, { id: uid(), from: on.id, to: d.id, by: 'ai' }] }))
setComment(null); setFocus(d.id)
```
（`boxesOf`、`uid`、`setFocus` 用檔案裡現有的同名或等價函式；`grep -n "freeSpot(" src/v3/MapApp.tsx` 參考既有呼叫方式。）

- [ ] **步驟 5：草稿卡外觀與動作**：卡片 class 加 `is-side`，草稿時再加 `is-draft`：
```css
.tm3-card.is-side .tm3-sidetag { position: absolute; left: 16px; top: -11px; padding: 2px 9px; border-radius: 999px; background: #fff; border: 1px solid rgba(26, 115, 232, 0.35); font: 500 10.5px/16px Geist, system-ui, sans-serif; color: var(--accent); }
.tm3-card.is-draft { border-style: dashed; border-color: var(--accent); }
.tm3-card .tm3-trap { margin-top: 6px; font-size: 12.5px; line-height: 18px; color: var(--muted); }
.tm3-card .tm3-draftbar { display: flex; gap: 6px; margin-top: 8px; }
```
卡片內容：上緣小標 `sideLabel(persona)`；正文；正文下一行 `.tm3-trap`「Noticed: {trap}」；草稿時底部兩顆按鈕 **Keep**（`setS` 把該卡換成 `keepCard(card)`、連線 `by` 改成 `undefined`）、**Discard**（刪卡與連到它的線）。保留後小標與「Noticed」留著。卡片高度用實際量到的高度（現有機制），所以排版會自動讓位。

- [ ] **步驟 6：說明面板**：demo 模式下出評論時，說明面板顯示：what＝「They invited a side comment from the {persona}.」、mech＝「A second voice, clearly marked. The trap is named in plain words, never as a label.」、ai＝「Wrote one card in that voice. It stays a draft until they keep it.」

- [ ] **步驟 7：總結頁**：保留的評論卡在總結裡跟一般 DE／Next 分開，放在「Side comments」小節，每條前面標人格名。

- [ ] **步驟 8：驗證**
```bash
npm run build && npm run lint
for f in src/v3/*.check.ts src/map/*.check.ts; do node "$f" || exit 1; done
git diff --stat main -- src/map
```
瀏覽器（preview `guided-writing`，`/v3?demo`）：Demo 選單 → Summary → 關掉總結。依序用三種人格各做一次：Side comment → 選人格 → 點「I'm next」＋「my boss stopped by…」→ Comment → 草稿卡出現在附近、有虛線框和「Side comment · …」、有「Noticed: …」→ 一次 Keep、一次 Discard。確認：引導流程中看不到按鈕；選卡時其他卡點不了；草稿不蓋住別的卡；總結有 Side comments 小節；console 無錯誤。在 800×600 與 1440×900 各截一張。

- [ ] **步驟 9：commit** `v3: side comments on the map (persona, pick, draft, keep/discard)`

---

### Task 6：收尾

- [ ] 更新設計文件 Part 2：寫明實際的人格文案與「Noticed:」顯示方式。
- [ ] 派 verifier agent 驗收（只給設計文件、這份計畫路徑、`/v3?demo` 怎麼操作）。
- [ ] 修掉 verifier 抓到的問題，重跑 build／lint／checks。
