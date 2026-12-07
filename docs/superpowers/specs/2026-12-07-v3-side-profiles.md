# v3 side comment：四個 profile 取代原本的角色選項

日期：2026-12-07　狀態：已實作，未 commit
範圍：只有 `look=v3`。`look=v2`、`look=base` 照舊用 Good friend／Philosopher／A cat／A schoolkid，加上 Your own voice。
Figma：檔案 `gOyP1yjBR6fme0R6a9GuCB`，節點 `506:339`（四張 profile 卡）。

## 1. 決定（2026-12-07，林育靖）

- 角色換成 Adler、Kierkegaard、Seneca、Berg 四張。
- 拿掉「Your own voice」。
- 選角色的畫面：畫面中央四張大卡（照 Figma：插圖、名字、一句話、三排 hashtag）。選完回到原本右側面板挑卡片。
- Demo 台詞：照問卷的範例，一字不改（`~/Downloads/thoughtmap_deck_v4/side_comment_survey.md` 的 PHI-STO、PHI-EXI、PSY-ADL、PSY-SFT）。
- 拿掉 demo 裡的貓：v3 的 Summary 跳轉不再預先放一張貓的評論卡。

## 2. 實作

- `src/v3/side.ts`：
  - 新增 `PROFILES`，以及每張卡的 `PROFILE_CARD`（適合誰、不適合誰、學派）。
  - 每個 profile 有自己的 AI 語氣設定（`voice`），依各學派的一個核心做法來寫。
  - 字數上限：profile 60 字、最多 2 個問句；舊角色維持 30 字、1 個問句。原因是問卷範例約 50 字，Berg 那句有兩個問句。AI 端（`brain.ts`）也照同一個上限。
- 插圖：從 Figma 匯出，放在 `public/profiles/{adler,kierkegaard,seneca,berg}.png`。圖是白底，卡片上用 `mix-blend-mode: multiply` 融進背景。
- 三排 hashtag 的圖示依 Figma 的 icon 名稱判斷：
  - 盾牌打勾：適合誰
  - 盾牌打叉：不適合誰
  - 書本：學派
- Demo 卡片類型：
  - Seneca、Kierkegaard 是 Another way（換個角度看）。
  - Adler、Berg 結尾是可以動手做的小步驟，所以是 Next step。
- 「Noticed」那行（trap）問卷裡沒有，是這次新寫的：
  - Adler：carrying his part of tomorrow as well as your own
  - Kierkegaard：hearing the dread only as danger, not as caring
  - Seneca：leaving the worst case vague, so it feels bigger
  - Berg：treating one possible ending as the only one

## 3. 同時改的排版

Another way 改排在它回應的想法正上方，左右並排（`spine.ts` 的 `deUp`，v3 開啟）。demo 裡三張 Another way 都在 `I'm next` 上方。

## 4. 草稿卡的位置（2026-12-07，林育靖：「線和卡都不會和別的重疊」）

`src/v3/sidespot.ts`（v3 和 base；v2 照舊用自己的格子規則）：

- 在想法卡周圍每 24px 試一個位置，由近到遠。
- 每個位置先確認草稿卡和其他卡至少相隔 24px。
- 再把整張圖的線重算一次。下列三種情況，只要比放之前多出一處，這個位置就不要：
  - 線穿過或貼近（12px 內）不是自己兩端的卡；
  - 兩條線交叉；
  - 兩條線並排距離在 14px 內、長度超過 24px（看起來會像同一條線）。
- 實測 demo：Adler 接 I'm next、Berg 接 Chest tight、Seneca 接 baby 那張，三張都放得下，多出的重疊為 0，最慢約 0.2 秒。
- 過程中修掉兩個判斷錯誤：
  - 線的點每 8px 取一個，要先把連續同方向的小段合成一整段，才判斷得出「並排」。
  - 時間軸箭頭在路由結果裡出現兩次，會被當成和自己並排，所以只算一次。

## 5. 縮小後的 Next step（2026-12-07，林育靖：「字太少完全看不懂」）

- Next step 的短句要保留整個動作：做什麼、什麼時候、帶什麼。
  - demo 改成「Ask him first what it's about; bring a list of my work」，原本是「Ask first, bring my list」。
  - 原本想用更長的「…since Anna left」版本，但這張卡會變成限制字級的那張，所有卡的字都會小約 14%，所以改用 12 個字的版本。
- 沒有手寫短句的 Next step：取第一句，最多 14 個字（其他卡維持第一個子句、最多 6 個字）。
- 四個 profile 的 demo 評論也各寫了一句短句。

## 6. 已知問題（未處理）

- hashtag 的第二排（不適合誰＋學派）在卡片寬 232px 時會換成兩行，Figma 上是同一行。
