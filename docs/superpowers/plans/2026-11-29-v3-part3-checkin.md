# Thought Map v3 第 3 塊：三天後回訪「Did it happen?」實作計畫

> **給執行的 agent：** 必用子技能：superpowers:subagent-driven-development（建議）或 superpowers:executing-plans，逐項執行。步驟用 `- [ ]` 打勾追蹤。**先做完第 2 塊**（`2026-11-29-v3-part2-side-comments.md`），兩塊都會改 `MapApp.tsx`。

**目標：** 讓地圖有後續：下一步卡可以「加到行事曆」（三天後提醒），使用者三天後重開 `/v3` 時先看到「Did it happen?」，回答會變成故事線最右邊的一張新事件卡，地圖接著長。

**做法：** 純邏輯（哪些下一步到期、.ics 內容、回答變成卡片、延後）放新檔 `src/v3/checkin.ts` 並寫 self-check；畫面在 `MapApp.tsx` 加行事曆按鈕、開站時的回訪畫面、Demo 選單「Pretend 3 days passed」。不需要後端，資料仍在 localStorage `thought-map-v3`。

**技術：** React 19 + TypeScript + Vite，無新套件。

設計文件：`docs/superpowers/specs/2026-11-29-v3-fact-spine-design.md`（Part 3）
Demo 故事：`docs/demo-story-v3.md`（真實結局：老闆想長期留他，還要加薪）

## 全域限制

- 不動 `src/map/`：`git diff --stat main -- src/map` 必須是空的。
- 不用後端、不寄信、不推播；提醒只靠使用者自己加進行事曆的 `.ics`。
- 回訪只出現在做地圖的那台瀏覽器（localStorage），畫面上要用一句話說明。
- 同一個下一步，一天最多問一次；「Later」直接關掉。
- 回答是使用者自己的話，變成事件卡（A），不是 AI 的話；AI 不評論結果。
- 每個 task 完成要跑：`npm run build`、`npm run lint`、`for f in src/v3/*.check.ts src/map/*.check.ts; do node "$f" || exit 1; done`。
- 程式碼、commit message 用英文；commit 結尾加 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。

## 檔案地圖

| 檔案 | 動作 | 負責什麼 |
| --- | --- | --- |
| `src/v3/checkin.ts` | 新增 | `DAY`、`dueSteps`、`icsFor`、`answerCard`、`snooze`、`markAsked` |
| `src/v3/checkin.check.ts` | 新增 | 上面的 self-check |
| `src/v3/MapApp.tsx` | 改 | `Card` 加 `check?`；下一步卡的「Add to calendar」；開站時的回訪畫面；Demo 選單項 |
| `src/v3/demo.ts` | 改 | `DEMO_OUTCOME`（真實結局改寫成他的話） |
| `src/v3/map.css` | 改 | 回訪畫面樣式 |

---

### Task 1：回訪的純邏輯（`checkin.ts`）

**檔案：** 新增 `src/v3/checkin.ts`、`src/v3/checkin.check.ts`

**介面：**
- 產出：
  - `DAY = 86_400_000`、`WAIT_DAYS = 3`
  - `type Check = { due: number; asked?: number; answer?: 'yes' | 'partly' | 'not-yet'; note?: string; done?: number }`
  - `type CC = { id: string; text: string; kind?: string; t?: number; at?: number; check?: Check }`
  - `checkFor(made: number): Check` → `{ due: made + 3 天 }`
  - `dueSteps<T extends CC>(cards: T[], now: number): T[]`：kind 為 `NEXT`、`check.due <= now`、沒有 `done`、今天（`now - asked >= DAY`）還沒問過
  - `markAsked<T extends CC>(c: T, now: number): T`
  - `snooze<T extends CC>(c: T, now: number): T`：`due` 改成 `now + 3 天`、清掉 `asked`
  - `answerCard(step: CC, answer: 'yes' | 'partly', note: string, facts: CC[], now: number): { id: string; text: string; kind: 'A'; at: number; t: number; src: 'you'; from?: undefined; stack: string[]; x: number; y: number }`：文字＝`note` 去頭尾空白（空的話用 `Did it: "<step>" — yes/partly`），`at` ＝ 現有事件最大 `at` ＋1（沒有就用事件張數＋1）
  - `icsFor(step: string, due: number, url: string): string`：一個 VEVENT，開始時間是 `due` 當天本地 19:00，標題 `Did it happen? — <step>`（截到 60 字），描述含 url

- [ ] **步驟 1：先寫會失敗的 check**

`src/v3/checkin.check.ts`：
```ts
// node src/v3/checkin.check.ts
import assert from 'node:assert/strict'
import { answerCard, checkFor, DAY, dueSteps, icsFor, markAsked, snooze } from './checkin.ts'

const t0 = Date.UTC(2026, 10, 29, 12)
const step = { id: 'n1', text: 'ask him first thing what it’s about', kind: 'NEXT', t: t0, check: checkFor(t0) }
const facts = [
  { id: 'a1', text: 'Four people got laid off in March', kind: 'A', at: 1 },
  { id: 'a6', text: 'I keep replaying how he said it', kind: 'A', at: 6 },
]
assert.equal(step.check.due, t0 + 3 * DAY)
assert.deepEqual(dueSteps([step, ...facts], t0 + 2 * DAY), []) // not yet
assert.deepEqual(dueSteps([step], t0 + 3 * DAY).map((c) => c.id), ['n1']) // due
const asked = markAsked(step, t0 + 3 * DAY)
assert.deepEqual(dueSteps([asked], t0 + 3 * DAY + 2 * 3600_000), []) // asked today: not again
assert.deepEqual(dueSteps([asked], t0 + 4 * DAY).map((c) => c.id), ['n1']) // a day later: ask again
const later = snooze(step, t0 + 3 * DAY)
assert.equal(later.check!.due, t0 + 6 * DAY)
assert.deepEqual(dueSteps([later], t0 + 4 * DAY), [])
assert.deepEqual(dueSteps([{ ...step, check: { ...step.check, done: t0 } }], t0 + 9 * DAY), []) // answered: never again

const a = answerCard(step, 'partly', '  He wants to keep me, and he’s giving me a raise.  ', facts, t0 + 3 * DAY)
assert.equal(a.kind, 'A')
assert.equal(a.at, 7) // after the last fact on the spine
assert.equal(a.text, 'He wants to keep me, and he’s giving me a raise.')
assert.ok(answerCard(step, 'yes', '', facts, t0).text.includes('yes'))

const ics = icsFor('ask him first thing what it’s about', t0 + 3 * DAY, 'https://example.test/v3')
assert.ok(ics.startsWith('BEGIN:VCALENDAR'))
assert.ok(ics.includes('BEGIN:VEVENT') && ics.includes('END:VEVENT') && ics.trim().endsWith('END:VCALENDAR'))
assert.ok(ics.includes('SUMMARY:Did it happen? — ask him first thing'))
assert.ok(/DTSTART:\d{8}T190000/.test(ics)) // 19:00 local, floating time
assert.ok(ics.includes('https://example.test/v3'))
assert.ok(ics.includes('\r\n')) // iCalendar line endings
console.log('checkin ok')
```

- [ ] **步驟 2：跑，確認失敗**：`node src/v3/checkin.check.ts` → `Cannot find module './checkin.ts'`

- [ ] **步驟 3：實作**

`src/v3/checkin.ts`：
```ts
// The three-day check-in (after Mezame's "Did it happen?"): a next step made today is asked about three days later,
// the answer becomes a new fact at the end of the spine, and the map keeps growing. No server: the map lives in this browser.
export const DAY = 86_400_000
export const WAIT_DAYS = 3

export type Check = { due: number; asked?: number; answer?: 'yes' | 'partly' | 'not-yet'; note?: string; done?: number }
export type CC = { id: string; text: string; kind?: string; t?: number; at?: number; check?: Check }

export const checkFor = (made: number): Check => ({ due: made + WAIT_DAYS * DAY })

export function dueSteps<T extends CC>(cards: T[], now: number): T[] {
  return cards.filter((c) => c.kind === 'NEXT' && c.check && !c.check.done && c.check.due <= now && (c.check.asked === undefined || now - c.check.asked >= DAY))
}
export const markAsked = <T extends CC>(c: T, now: number): T => ({ ...c, check: { ...(c.check ?? checkFor(now)), asked: now } })
export const snooze = <T extends CC>(c: T, now: number): T => ({ ...c, check: { due: now + WAIT_DAYS * DAY, answer: 'not-yet' } })

const uid = () => Math.random().toString(36).slice(2, 9)
export function answerCard(step: CC, answer: 'yes' | 'partly', note: string, facts: CC[], now: number) {
  const ranks = facts.filter((f) => f.kind === 'A').map((f) => f.at ?? 0)
  const at = (ranks.length ? Math.max(...ranks, ranks.length) : 0) + 1
  const text = note.trim() || `Did it: “${step.text}” — ${answer}`
  return { id: uid(), text, kind: 'A' as const, at, t: now, src: 'you' as const, from: undefined, stack: [] as string[], x: 0, y: 0 }
}

const pad = (n: number) => String(n).padStart(2, '0')
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
// One event at 19:00 local time (floating, so the person's own calendar keeps it at 7 pm wherever they are) on the due day.
export function icsFor(step: string, due: number, url: string): string {
  const d = new Date(due)
  const day = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const title = `Did it happen? — ${step.length > 60 ? step.slice(0, 59) + '…' : step}`
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Thought map//v3//EN',
    'BEGIN:VEVENT',
    `UID:${uid()}-${day}@thought-map`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${day}T190000`,
    `DTEND:${day}T191500`,
    `SUMMARY:${esc(title)}`,
    `DESCRIPTION:${esc(`Three days ago you planned: ${step}\nOpen your map to say how it went: ${url}`)}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
```

- [ ] **步驟 4：跑 check**：`node src/v3/checkin.check.ts` → `checkin ok`

- [ ] **步驟 5：commit** `v3: three-day check-in logic (due steps, answer card, .ics)`

---

### Task 2：下一步卡記下到期日＋「Add to calendar」

**檔案：** 修改 `src/v3/MapApp.tsx`、`src/v3/map.css`

**介面：** `Card` 型別（`src/v3/MapApp.tsx:20`）加 `check?: Check`。

- [ ] **步驟 1：到期日**：所有建立 `kind: 'NEXT'` 卡片的地方（`grep -n "kind: 'NEXT'" src/v3/MapApp.tsx src/v3/build.ts`，包含 `newStep`、從聊天切出的卡、邊欄評論 Keep 後的 NEXT 卡）加上 `check: checkFor(Date.now())`。舊存檔沒有 `check` 的 NEXT 卡，在載入（`localStorage.getItem(KEY)` 那段）時補 `check: checkFor(card.t ?? Date.now())`。

- [ ] **步驟 2：按鈕**：地圖上的 NEXT 卡在聚焦（focus）時，底部動作列加 **Add to calendar**（次要按鈕）。點擊：
```ts
const url = location.origin + import.meta.env.BASE_URL + 'v3'
const blob = new Blob([icsFor(card.text, card.check!.due, url)], { type: 'text/calendar' })
const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'did-it-happen.ics' })
a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
```
按完按鈕旁短暫顯示「Reminder saved for {星期幾} 7 pm」（2 秒）。總結頁的「Your next step」旁也放同一顆按鈕。

- [ ] **步驟 3：驗證**：build／lint／checks；瀏覽器在 `/v3?demo` 的 Summary 狀態點 Add to calendar，用 `read_network_requests` 或 `javascript_tool` 攔截 blob 內容，確認是合法 VCALENDAR、日期是三天後 19:00。

- [ ] **步驟 4：commit** `v3: next steps get a due date and an Add to calendar button`

---

### Task 3：開站時的「Did it happen?」畫面

**檔案：** 修改 `src/v3/MapApp.tsx`、`src/v3/map.css`

**介面：** 使用 `dueSteps`、`markAsked`、`snooze`、`answerCard`。新 state：`const [checkin, setCheckin] = useState<null | { id: string; step: 'ask' | 'note'; answer?: 'yes' | 'partly' }>(null)`

- [ ] **步驟 1：何時出現**：元件掛載後（只在 `s.phase === 'map'` 的存檔）算 `const due = dueSteps(s.cards, Date.now())`；有的話取第一張，`setCheckin({ id, step: 'ask' })`，同時把那張卡 `markAsked` 存回（同一天不再問）。

- [ ] **步驟 2：畫面**：置中的白色玻璃卡（`.tm3-checkin`，寬 min(440px, 100% − 32px)，背後地圖淡化），內容：
  - 小標「Three days ago you planned」
  - 下一步原文（粗體）
  - 大標 **Did it happen?**
  - 三顆按鈕：**Yes**、**Partly**、**Not yet**
  - 最下面一行小字「Only on this browser — your map is saved here, not online.」與 **Later**（文字按鈕）

- [ ] **步驟 3：回答流程**：
  - **Yes／Partly** → `step: 'note'`：輸入框「What happened?」（placeholder：「e.g. I asked him in the morning, and…」）＋ **Add to my map**。送出時：
```ts
const card = answerCard(step, answer, note, s.cards, Date.now())
setS((st) => arrange({ ...st, cards: [...st.cards.map((c) => (c.id === step.id ? { ...c, check: { ...c.check!, answer, note, done: Date.now() } } : c)), card], edges: [...st.edges, { id: uid(), from: step.id, to: card.id }] }))
```
    （`arrange` 會讓新事件依 `at` 排到故事線最右邊；之後 Fit 並聚焦新卡。）
  - **Not yet** → 卡片換成「That’s okay. Want me to ask again in three days?」＋ **Ask again in 3 days**（`snooze`）＋ **Let it go**（`check.done = now`、`answer: 'not-yet'`）。
  - **Later** → 關掉，不改資料（已 `markAsked`，今天不再問）。
  - 不呼叫 AI、不評論結果。

- [ ] **步驟 4：commit** `v3: Did it happen? check-in on return (answer becomes a new fact)`

---

### Task 4：demo「Pretend 3 days passed」

**檔案：** 修改 `src/v3/demo.ts`、`src/v3/demo.check.ts`、`src/v3/MapApp.tsx`（Demo 選單在 `grep -n 'role="menuitem"' src/v3/MapApp.tsx` 附近）

- [ ] **步驟 1：腳本結局**（取自原文真實結局，改寫成他的話；原文：老闆說公司辛苦但想長期留他，還要加薪）：
```ts
// the real ending of the forum thread this story is adapted from, in his words (used by the check-in demo)
export const DEMO_OUTCOME = { answer: 'yes' as const, note: 'I asked him first thing. He said it’s been a hard year, but he wants to keep me long term, and he’s giving me a raise.' }
```
`demo.check.ts` 加：`assert.ok(DEMO_OUTCOME.note.split(/\s+/).length <= 40)`。

- [ ] **步驟 2：選單項**：Demo 選單加 **Pretend 3 days passed**（只在地圖已有 NEXT 卡時可按）：把所有 NEXT 卡的 `check.due` 改成 `Date.now() - 1`、清掉 `asked`，然後直接 `setCheckin({ id, step: 'ask' })`。demo 模式在 note 步驟預先填好 `DEMO_OUTCOME.note`。

- [ ] **步驟 3：說明面板**（demo）：what＝「Three days later, the map asks how the step went.」、mech＝「Did it happen? The answer becomes a new fact, so the story continues on the same line.」、ai＝「Asked one question. Did not judge the outcome or add advice.」

- [ ] **步驟 4：驗證**
```bash
npm run build && npm run lint
for f in src/v3/*.check.ts src/map/*.check.ts; do node "$f" || exit 1; done
git diff --stat main -- src/map
```
瀏覽器 `/v3?demo`：Demo → Summary → 關掉 → Demo → Pretend 3 days passed → Yes → 送出預填文字 → 新事件卡出現在故事線最右邊、有時間箭頭連過去、下一步卡連到它 → 重新整理頁面，回訪畫面不再出現（已完成）。再測 Not yet → Ask again in 3 days → 重新整理不出現。真實流程：在非 demo 的地圖用 `javascript_tool` 把某張 NEXT 卡的 `check.due` 改成過去、重新整理 → 回訪畫面出現；按 Later → 重新整理不出現（今天已問過）。800×600 與 1440×900 各截一張回訪畫面。

- [ ] **步驟 5：commit** `v3: demo check-in with the story’s real ending`

---

### Task 5：收尾與 PR

- [ ] 更新設計文件 Part 3（實際文案、Not yet 的兩個選項）。
- [ ] 派 verifier agent 驗收第 1–3 塊（只給設計文件、三份計畫路徑、`/v3?demo` 操作方式）。
- [ ] 修掉問題後 push 分支、開 PR：標題 `v3: clinic look, fact spine, side comments, three-day check-in (at /v3)`。PR 說明寫明 `/map` 沒動、`v2-dark-road` tag、需要林育靖看排版（他做的循環圈在 v3 換成故事線＋圓弧循環）。
