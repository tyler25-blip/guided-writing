# v3：十二張角色卡、先點卡片再選角色（2026-12-09）

## 1. 決定（Nicole）

- 角色卡從 4 張增加到 12 張，全部是心理學家或哲學家。新增的 8 位都已經過世，這是為了不讓 AI 模仿在世的人說話。名單由 Nicole 從提案中確認。
- 卡片上的 hashtag 全部拿掉，包括「適合」「不適合」「學派」三行。
- Side comment 的流程改成先點地圖上的一張卡片，再跳出角色選擇頁。
- 選擇頁每排三張。最上面一排是依這張卡片內容推薦的三位（Suggested for this card），其餘九位排在下面（More voices）。

## 2. 十二位角色與各自的一招

| id | 角色 | 一招 |
|---|---|---|
| adler | Adler | 分出別人的課題和自己的課題（原有） |
| kierkegaard | Kierkegaard | 焦慮也說明了你在乎什麼（原有） |
| seneca | Seneca | 直接看清最壞的情況（原有） |
| berg | Berg | 找出以前撐過去時做對了什麼（原有） |
| frankl | Frankl | 改變不了處境，仍然可以選擇怎麼面對 |
| rogers | Rogers | 先接住感受，不急著修正 |
| beck | Beck | 把念頭放在地圖上的事實旁邊檢驗 |
| ellis | Ellis | 把「一定要」改成「我很希望」 |
| montaigne | Montaigne | 害怕的事多半還沒有發生；用好奇的眼光看自己 |
| zhuangzi | Zhuangzi | 換個角度，把貼在身上的標籤鬆開 |
| camus | Camus | 沒有保證，也照樣繼續過，留意小事 |
| winnicott | Winnicott | 夠好就夠了 |

- 新增 8 位的 blurb 和 voice 由 Claude 照原有 4 位的格式起草，Nicole 尚未審閱。
- demo 用的留言也是新寫的，沒有出自問卷。

## 3. 推薦三位的做法

- 原本的「適合／不適合／學派」標籤（`PROFILE_CARD`）不再顯示，只留在程式裡當推薦依據。
- 有 AI 時：新增 `rank` route（`brain.ts`）。AI 讀選中的卡片、地圖內容和每位角色的適合／不適合標籤，回傳三位不重複的角色。
- 以下情況改用卡片上的關鍵字比對（`side.ts` 的 `CUES`／`rankByWords`）：
  - demo 模式。
  - AI 失敗或回傳不合格的結果。
  - AI 超過 5 秒沒回應。
  - 卡片內容有危機詞。
- 關鍵字比對同分時依原本的角色順序；完全沒有符合的字時，就取前三位。
- 等待 AI 時，選擇頁顯示「Finding the voices that fit this card…」，不會先排出來再重排。

## 4. 流程

1. 按 Side comment，底部面板提示「Tap one card on the map.」。
2. 點選卡片後，按「Choose a voice」。
3. 出現角色選擇頁：上方顯示「On your card: “…”」，接著是推薦的三位，然後是其他九位。
4. 點選角色後立刻送出留言請求。過程中底部面板顯示 Thinking…，失敗時顯示 Try again。
5. 選擇頁的 Back 會回到選卡片那一步，已選的卡片會保留。
- v2 和 base 兩種外觀維持原本先選角色的流程，也保留「Your own voice」。

## 5. 插圖

- 新增 8 位目前用佔位圖：`public/profiles/<id>.png`，350×440，淺灰剪影加姓名縮寫，並標示「placeholder」。
- Nicole 從 Figma 匯出同樣風格的圖後，直接用同檔名覆蓋即可，不需要改程式。

## 6. 驗證（2026-12-09，preview，demo 模式）

- 選卡片「I'm next」→ Choose a voice：
  - 推薦依序是 Seneca、Beck、Adler，其餘九位排在下面。
  - 每排 3 欄（236px），畫面上沒有任何 hashtag，12 張圖都有載入。
- 選 Camus：產生一張「Side comment · Camus」草稿卡，連到「I'm next」，選擇頁和面板都已關閉。
- Back 會回到選卡片那一步，卡片仍保留；Cancel 會關閉面板。
- 檢查：
  - `side.check` 新增：12 位角色名單、每位都有圖檔、每位的 demo 留言都通過 `commentProblems`、`rankByWords`／`pickerOrder`／`goodTop`。
  - `zoomtext.check`：新增 8 則 demo 留言的縮小檢視短句。
  - 18 個 check 全部通過，tsc 和 build 都通過，lint 維持 42 條。
- 沒有測到：
  - AI 推薦本身，因為本機沒有 API key。
  - 非 demo 模式的等待與 fallback 畫面。切到非 demo 會先跳出研究同意視窗，我沒有替 Nicole 回答，所以只驗了程式邏輯。

## 7. 補充（2026-12-09）

- 角色選擇頁可以滑動了。原因是地圖的 wheel handler 對所有滾輪事件都呼叫 `preventDefault()`，連選擇頁上的滾動也被擋掉。現在如果事件發生在 `.tm3-profiles-scrim` 裡，handler 會直接放行。scrim 也加上 `touch-action: pan-y`，讓觸控裝置可以上下滑。
- 推薦的三張卡用藍色外框（`.tm3-suggested`）框起來。外框往外多留 16px，讓框內的卡片跟下方各排對齊。
- 驗證：選擇頁向下滾 10 格，scrollTop 從 0 變成 987，地圖沒有跟著移動；關掉選擇頁後，在地圖上滾動仍會平移地圖（位移 -300px）；外框是 2px 藍色，框內第一張卡與下方各排的左緣都在 142px。
- 更正（同日）：Nicole 要的是每張推薦卡自己的外框用藍線，不是整組框起來。已拿掉 `.tm3-suggested` 群組框，改成推薦的三張卡加上 `.is-suggested`（2px `var(--accent)` 外框）。preview 讀到 Seneca／Beck／Adler 是 2px rgb(26,111,230)，其餘九張維持 1px 白框。
- 插圖更正（同日）：依 ~/Downloads/charcter card 的檔名重新對應。先前憑圖猜錯兩張：領結拿卡片的是 Ellis（不是 Beck），豎食指的是 Montaigne（不是 Ellis）。Beck 目前沒有插圖，已還原成佔位圖。
- 插圖最終對應（同日，Nicole 確認）：資料夾裡的 Montaigne.jpg（眼鏡、豎食指）其實是 Beck；Montaigne 用 Nicole 新貼的貝雷帽＋皺褶領那張。12 位都已有正式插圖，沒有佔位圖了。

## 8. 留言在角色卡上、結論改成可點的論點（2026-12-09）

Nicole 的三個要求：
1. Side comment 也可以留在角色卡上。
2. 角色與使用者的結論卡，改成「該角色同意的一點、看法不同的一點」；沒有分歧時只顯示同意的那一點。
3. 所有結論卡只保留「留下／丟棄」兩個按鈕。想保留部分內容，就先點選要的論點；沒點選就直接按留下，等於全部保留。

做法：
- 選卡片時，已保留的角色留言卡也可以點選（`canPick`）。草稿卡和結論卡不能選。
  - 送給 AI 的卡片資訊會多帶 `voice`（原留言的角色名），`comment` prompt 會說明「這是另一個角色的留言，請說哪裡同意、哪裡看法不同」。
  - 選擇頁的提示句改成「On Adler’s comment: …」。
- 兩個角色卡之間的連線，在載入時仍會被 `noVoiceLinks` 移除；但如果某個角色是在另一個角色的卡上留言，這條連線會保留。
- 挑戰（角色 vs 使用者）的回覆格式從 `conclusion` 改成 `agree` 和 `differ`，每點最多 20 字（`POINT_WORDS`）。
  - `differ` 可以是空字串；但 verdict 是 push 時，`differ` 一定要有內容。
  - prompt 要求 AI 直接寫出同意的是哪件事，不要說使用者「對」或「錯」。這是因為「You are right」會被既有的 judges-the-person 檢查擋下。
- `side.ts` 新增 `pointsOf`、`keptPoints`、`pointsText`，兩種結論卡都改用論點清單：
  - 雙角色卡是 Both agree／角色 A／角色 B 三點；舊卡的 `split.kept` 和 cue 照舊處理。
  - 角色與使用者的卡是「X agrees」，有分歧時再加一點「X sees it differently」。
  - 只有一段文字的舊結論卡維持原樣。
- 草稿結論卡上的每個論點都可以點選：選中的論點會加藍框，沒選中的會變淡。按 Keep 後，只保留選中的論點（記在 `synth.pick`）；完全沒選就全部保留。
  - 原本的「Keep 雙方/A/B」按鈕列已移除，只剩 Keep／Discard 兩個按鈕。

驗證（preview、demo 模式；測完已還原地圖）：
- 先保留 Adler 的留言 → Side comment 點選 Adler 的卡 → 選 Montaigne。新的留言卡 `on` 指向 Adler 的卡，連線在重新載入後仍然存在；其他角色卡之間沒有連線。
- 挑戰 Adler，輸入「He will decide everything tomorrow anyway」：結論卡出現兩個可點的論點，按鈕只有 Keep／Discard。點選第 2 點後按 Keep，`pick=[1]`，卡片只剩「Adler sees it differently: …」。
- 輸入「I stayed late and finished the billing report」：verdict 是 agree，卡片只有一點。
- Seneca 對 Adler 開辯論：產生三點的草稿卡；不點選直接按 Keep，三點都保留，沒有 `pick`。
- 檢查：
  - `side.check` 新增 agree／differ 的規則、兩則 demo 回覆都通過、`pointsOf`／`keptPoints` 的各種情況。
  - 18 個 check 全部通過，tsc 和 build 都通過，lint 維持 42 條。
- 沒有驗到：
  - 真正的 AI 回覆（本機沒有 API key）。
  - demo 辯論內容固定假設 A 是 Adler、B 是 Seneca，所以順序反過來時，角色名字會對不上內容。這是 demo 原本就有的限制，正式 AI 回覆不受影響。
- 插圖置中（同日）：12 張圖統一處理成 350×440。做法是裁掉原本的留白，等比縮放到四周至少留 24px，再放在畫布正中央。原本每張圖的留白不一樣，人物在卡片裡的位置高低不齊。原檔備份在 scratchpad 的 bak-profiles-center。
- 推薦排除原角色（同日）：在某個角色的留言卡上留言時，推薦的三位不包含該角色本人（`rankByWords`、`goodTop` 和 rank route 都新增 `without` 參數），但該角色仍會出現在下方的 More voices。preview 驗證：在 Seneca 的卡上，推薦是 Adler、Montaigne、Kierkegaard，Seneca 排在 More voices 第一位。

## 9. 真實 AI 測試與字數上限（2026-12-09）

腳本：scratchpad `api-test.ts`，用 `node --env-file=.env` 呼叫 23 次 `mapRoute`，模型是 claude-sonnet-5-5。內容涵蓋：12 位角色對同一張卡留言、一位角色對另一位角色的留言回應、2 次推薦、5 次挑戰、3 組辯論。

| 輪次 | 設定 | 不及格 | 整則被擋 |
|---|---|---|---|
| 1 | 原本上限（20 / 14 / 45） | 5 | 0 |
| 2 | prompt 和檢查都放寬（25 / 18 / 50） | 7 | 2（agree 點寫了「You're right」） |
| 3 | prompt 照舊要求 20 / 14 / 45，檢查放寬到 25 / 18 / 50；agree 點規定以「You see that…」開頭 | 3 | 1（辯論出現建議用語） |

- 第 2 輪顯示，AI 寫的長度會跟著 prompt 要求的上限一起變長。所以改成「prompt 要短、檢查放寬」：`side.ts` 的 `ASK` 是 prompt 要求的字數，`*_WORDS` 是檢查允許的上限。
- 不及格多半只是超出字數，或多問了一個問題。這類情況會先改寫一次，改寫後仍照常顯示。
- 會整則擋下的情況：
  - 評判使用者，例如「You're right」。
  - 建議用語（should / must / need to）。
  - 被擋時，畫面顯示「couldn’t … right now」和 Retry 按鈕。
- 內容品質：
  - 12 位角色各自守住自己的一招。
  - 角色對角色留言時，會先說同意的地方，再說不同的地方。
  - 推薦正確排除了原角色。
  - 辯論中改變立場時有說明理由。
- 已知問題：
  - Frankl、Seneca 會直接用 father、man 稱呼使用者，等於假設使用者是男性。是否要在 prompt 裡禁止，待 Nicole 決定。
- 決定（同日，Nicole 改為「不擋」）：如果辯論的某一輪（兩個角色彼此對話）出現建議用語，會先改寫一次，改寫後仍照常顯示，不再整則擋下（`softDebate`）。給使用者看的三點結論如果出現建議用語，仍然會擋下。
