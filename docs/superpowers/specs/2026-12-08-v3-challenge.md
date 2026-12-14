# v3 side comment：單卡留言＋Challenge

> 2026-12-14 起，「點空白處寫一張想法卡」改成小視窗對話，見 [2026-12-14-voice-chat-window.md](2026-12-14-voice-chat-window.md)。兩位角色互辯的部分仍以本檔為準。

日期：2026-12-08　狀態：已實作，未 commit（分支 `feat/v3-challenge`）

## 1. 決定（2026-12-08，林育靖）

- 留言只要選一張卡。想法、感受、發生的事三種卡都可以選，不再需要「一張想法＋一張事實」。
- 角色卡新增 **Challenge**。按下去後，從角色卡拉出一條跟著游標的虛線：
  - **點空白處**：新增一張空白卡，寫下自己的想法。寫完後，角色回應一次（同意或反駁），接著產生一張綜合結論卡。一來一回就結束。
  - **點另一張角色卡**：兩個角色互辯 3–4 輪，接著產生一張綜合結論卡。
- 地圖上只會多出一張結論卡。選取結論卡後點眼睛，左側面板會顯示整段對話（跟原本「這張卡從哪句話來」的眼睛一樣）。
- 結論卡跟留言草稿一樣：標明是 AI 寫的，要按 Keep 才會留下，按 Discard 就刪除。
- 角色卡的寬度固定一致（同日追加）：留言卡和結論卡都是 260px，不管卡片是 Another way 還是 Next step、字多字少；高度照字數撐開。
  - 原本寬度跟著文字和卡片種類走：Next step 最寬 240，Another way 最寬 260。
  - 實作：`src/v3/size.ts` 的 `SIDE_W`，套用在 base 和 v3；v2 照舊用 2×1 格子。

## 2. 實作

- `src/v3/side.ts`
  - `SideMeta.fact` 改成選填，只有舊地圖會有。
  - 新增 `synth`（結論卡的對話紀錄）、`tagOf`（標籤寫成「Conclusion · Adler & you」或「Conclusion · Adler & Seneca」）。
  - 新增 `challengeProblems`、`debateProblems`：不能下指令、不能用臨床用語；結論不能有問句、最多 40 字；互辯要輪流發言、由 a 先開始。
  - 新增 `conclusionCard`。
- `src/v3/brain.ts`
  - comment 的 prompt 改成「一張卡」。
  - 新增兩個 route：
    - `challenge`：回傳 verdict、reply、conclusion、kind。
    - `debate`：回傳 turns、conclusion、kind。
  - 兩個 route 都先做 crisis 檢查。
- `src/v3/demo.ts`：新增 `demoChallenge`、`demoDebate`。demo 模式不呼叫 AI。
- `src/v3/MapApp.tsx`
  - Challenge 按鈕跟 Keep／Discard 放在同一排，一直顯示，不用先選取卡片（林育靖 2026-12-08 修改；原本是選取後才出現在卡片右下角）。
    - 草稿卡：一排是 Keep、Discard、Challenge。
    - 已保留的角色卡：一排只有 Challenge。
    - 結論卡沒有 Challenge。導覽流程（walk）期間也不顯示。
    - 拉線中，所有 Challenge 按鈕會暫時停用。
  - 拉線時，游標旁有一句提示。靠近右緣時，提示改顯示在游標左邊。按 Esc 取消。
  - 你寫的想法卡不會跳出「another way」引導，因為角色會回應它。
  - 等待 AI 時，卡片下方顯示「Adler is reading your view…」。失敗時可以按 Try again。
  - 結論卡同時連到兩張卡（2026-12-08 修改；原本只連一張）：角色卡＋你的想法卡，或兩張角色卡。兩條都是虛線（`by: 'ai'`），按 Keep 後變實線。擺放位置用 `sidespot.ts`，搜尋中心改成兩張卡的中點，兩條線都要不增加纏繞。
  - 兩張角色卡之間不畫線（2026-12-08 修改；原本互辯時會在兩張角色卡之間加一條線）。兩個角色只透過結論卡連在一起。舊地圖載入時，`load()` 會刪掉兩張角色卡之間的線（`noVoiceLinks`）。
  - 左側面板 `Exchange` 用原本對話的泡泡樣式呈現，最下面一則是結論，底部有「Back to the conversation」。
  - 點地圖空白處會收起左側的 `Exchange` 面板（2026-12-08 修改）。一般對話面板的開關不受影響。
  - 新增 log 類型 `challenge`。
- `src/v3/map.css`：新增 `.tm3-challenge`、`.tm3-chalhint`、`.tm3-chalbusy`、`.is-synth`、`.is-target`、`.tm3-exchange` 等樣式。新增 class 前已確認沒有和既有 class 撞名。

## 3. 驗證（2026-12-08，preview，demo 模式）

- 單卡留言：選一張 What happened 卡（老闆那張）→ Adler 的草稿出現。選一張 Felt 卡 → Seneca 的草稿出現。
- Challenge 到空白處：寫下想法、按 Enter → 出現「Conclusion · Adler & you」草稿卡。點眼睛，左側依序顯示 Adler、You、Adler、Conclusion 四則。
- Challenge 到另一張角色卡：出現「Conclusion · Adler & Seneca」草稿卡。對話紀錄共 6 則（兩則原本的留言＋4 輪互辯）。
- 按 Esc 會取消拉線，虛線和提示一起消失。
- 檢查：`side.check.ts` 新增 13 條，18 個 check 全部通過；build 通過；lint 警告數和改動前一樣（42 條，都是原本就有的）。
- 沒測到：真實 AI 的回應（demo 模式不呼叫 AI）。
- 2026-12-08 第二輪：Adler 和 Seneca 互辯的結論卡，進線是 adler、seneca 兩條；Seneca 和你的結論卡，進線是 seneca、你的想法卡兩條，都是 `by: ai`。點眼睛，左側顯示 Seneca、You、Seneca、Conclusion；點地圖空白處，面板收起，也沒有多出卡片（20 張不變）。`sidespot.check.ts` 新增一段：結論卡放在兩張卡之間，不增加纏繞。
- 2026-12-08 第三輪：重新讓 Adler 和 Seneca 互辯，兩張角色卡之間沒有線，新的結論卡有兩條進線。在 localStorage 手動加一條角色卡之間的線再重新載入，那條線會被刪掉。

## 4. 決定

- 2026-12-08：你寫自己的想法時，維持「在地圖上加一張卡」的做法，不改成在左側直接跟角色對話。理由：你的話會以卡片留在地圖上，也會進到總結；左側面板只用來跟主 AI 對話；這和「一來一回就收」一致。折衷做法（在對話紀錄裡加「再回一句」）先不做。

## 5. 互辯可以不達成共識（2026-12-08）

Nicole 覺得原本的互辯只是把兩邊意見合在一起，不像真的在辯論。原因有三個：demo 用的是固定稿、prompt 規定一定要有共識、兩個角色的招式其實不衝突。這次的決定如下：

- 爭點：AI 先找一個具體的問題，兩個角色會給出不同答案。問題以兩個角色各自評論的那張卡為主，地圖上的其他卡（發生的事、做過的事、感受）可以拿來當證據，不能問抽象的人生問題。爭點在左側對話紀錄的最上面顯示（The point）。
- 每一輪（從第二輪起）要先回應對方上一句的某個具體說法，承認或反駁都可以，然後才講自己的論點。這一條目前只寫在 prompt 裡，沒有程式檢查。
- 改變立場要說出是對方哪一點說服了自己。如果某一輪開頭是「Fair」「Agreed」「You are right」這類讓步，卻沒有 because、since、convince、point about、right that 這類說明理由的字，`debateProblems` 會要求 AI 重寫。重寫後還是不合格，仍沿用最後一版，互辯不會因此失敗。
- 結果分兩種（`outcome`）：
  - `agree`：跟原本一樣，一句結論，最多 40 字。
  - `split`：兩邊立場各一句，每句最多 14 字；兩句字數差不能超過 4 字；不能出現 wrong、mistake、clearly 這類偏袒某一邊的字。再加一句判斷線索（cue），最多 12 字，不能是問句，用來說明什麼情況下哪一邊比較適合。三句合起來約 40 字，跟原本一句結論差不多長。Nicole 沒有選「放寬到 60 字」和「一定要附共同點」。
- 沒有共識的結論卡：每個角色名字下面寫他的立場，最後一行是判斷線索。按鈕列是「Keep：Adler／Seneca／Both」加上 Discard，空間不夠時換行。保留一邊後，卡片只顯示那一邊；選 Both 會保留兩邊和判斷線索。縮小檢視時，卡片顯示「Adler · Seneca」，保留之後顯示被保留那一邊的摘要。
- 實作：
  - `side.ts`：新增 `Split`、`DebateReply`（含 point、outcome、a、b、cue）、`softDebate`、`splitText`。
  - `brain.ts`：改寫 DEBATE prompt，並把每個角色評論的那張卡一起送給 AI。
  - `demo.ts`：demo 的互辯改成真的有來有回，最後沒有共識。
  - `MapApp.tsx`：`SplitText`、`splitShort`、`keepSide(id, which)`。
  - `size.ts`：卡片高度計算時，每個換行各自算行數。
  - 「你和角色辯論」（CHALLENGE）這條路沒有改。
- 驗證（preview，demo 模式）：
  - 卡片顯示兩邊立場和判斷線索，按鈕列沒有超出卡片邊緣，跟其他卡的間距至少 42px，有兩條進線。
  - 左側對話紀錄依序顯示 The point、6 則對話，最後是「Where they still differ」。
  - 按 Keep Seneca 後，卡片只剩 Seneca 的立場，草稿狀態解除，兩條線變成實線。
  - Both 這個選項只用 check 驗過文字，沒有在畫面上實際點過。
  - 沒測真實 AI 的回應。

## 6. 角色互辯的結論卡改成三點（2026-12-09）

Nicole 的要求是「1. 雙方同意的論點；2、3. 雙方在分歧最大的點上，各自的論點」。

- 結論卡固定三點，每點一句，每句最多 14 字：
  1. Both agree：雙方都接受的一點。
  2. 角色 A 在分歧最大那一點上的論點。
  3. 角色 B 在同一點上的論點。
- A 和 B 的對稱規則沿用第 5 節：字數差不超過 4，不能偏袒任何一方。
- 第 5 節的 `agree`／`split` 兩種結果都拿掉了，每次互辯都產生這三點。
- 判斷線索（cue）不再產生，因為 Nicole 指定只要三點。2026-12-08 建立的舊卡如果有 cue，仍然照原樣顯示。
- 保留方式不變，可以選 Keep Adler、Keep Seneca 或 Keep Both。Both agree 那一點一定保留。只保留其中一邊時，卡片顯示 Both agree 加上那一邊的論點。
- 實作：
  - `side.ts`：`DebateReply` 改成 point、turns、kind、common、a、b；`Split` 新增 `common`，`cue` 改成選填；新增 `AGREED`，`splitText` 改成每點一行。
  - `brain.ts`：DEBATE prompt 和回傳格式一起改。
  - `demo.ts`：新增 common。
  - `MapApp.tsx`：`SplitText` 最上面先顯示 Both agree。
  - `map.css`：新增 `.tm3-common`，在 Both agree 下方加一條分隔線。
- 驗證（preview，demo 模式）：
  - 重新讓 Adler 和 Seneca 互辯：卡片依序顯示 Both agree、Adler、Seneca 三點；按鈕列在卡片內，跟其他卡的間距至少 42px，有兩條進線。
  - 按 Keep Both：草稿狀態解除，三點都留著，兩條線變成實線。
  - 左側對話紀錄最後一則標題是 Conclusion，內容是三點。
  - 一張舊格式的卡（只保留 Seneca、沒有 common）照樣顯示。
  - side.check 新增：三點格式、common 不能是空的也不能是問句、舊卡含 cue 時的文字。
  - 沒測真實 AI 的回應。
