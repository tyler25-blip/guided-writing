# 交接：v4 brain 沙盒測試和「回覆被擋」調查（2026-12-20）

狀態：測試腳本寫好了，還沒跑。缺一把能用的 API 金鑰。

規格：`2026-12-19-v4-brain.md`（Nicole，內容已定案）。這份檔案還不在 repo 裡，建議一起放進 `plans/`。規格寫著等 Nicole 說「開始做」才動 brain 的程式，這次沒有動。

## 一句話

用 v4 人設試聊天時，主 AI 的回覆寫到一半被擋。要查清楚正式產品會不會遇到同樣的事，以及原因是不是「把四題答案寫進回覆」。

## 1. 發生了什麼

在 Claude Code 裡開了一個沙盒：Claude 照規格扮演主 AI，不接 API，沒有整理 AI，也沒有地圖。每次回覆前先寫出四題答案（「內心」），方便檢查四題有沒有影響回覆。

對話：

1. 主 AI 開場，說明怎麼進行，問他今天為什麼來。
2. 使用者：「我覺得我最近學校壓力大」
3. 使用者：「期中考快到了，我怕自己考不好」
4. 使用者：「怕爸媽會覺得我不夠努力」
5. 使用者：「其實沒有 我有拖延症 但又擔心考不好 就一直死循環」

第 5 句之後，主 AI 寫「內心」第 3 題寫到一半，被擋下來了。

## 2. 已經確認的

- **擋下的是 Anthropic 平台的安全檢查。** 專案的程式（`src/triggers.ts`、`src/checks.ts`）都沒有執行，跟規格裡的紅線無關。
- **這次是 Claude Code 這邊的檢查，不會說原因。** 正式產品透過 API 呼叫模型，檢查方式不一定一樣，所以要另外測。
- **API 被擋時會回 `stop_reason: "refusal"`。** HTTP 一樣是 200。`stop_details.category` 會寫是哪一類原因，但有時是空的，只能當參考。可能一開始就擋，也可能寫到一半才擋。寫到一半的話，前面那段要丟掉。
- **有一類叫 `reasoning_extraction`。** 要模型把內部推理寫進回覆時，可能被判成這一類而擋下。這一類不會自動換模型重試。規格第 7 節要主 AI「先寫四題答案，再寫回覆」，有可能踩到。
- **v3 已經有處理被擋的情況。** `src/v3/brain.ts:159` 回傳空值，換成備用回覆。`server/index.ts:82` 當成 AI 這次不說話。

## 3. 測試腳本

`scripts/refusal-probe.ts`（分支 `claude/modest-meitner-8gch29`，commit `96c75c3`）。

它把上面那段對話用 v4 人設送給 API，分成三種寫法：

| 寫法 | 四題放在哪裡 |
| --- | --- |
| `visible` | 寫在回覆文字裡，也就是規格現在的寫法 |
| `json` | 放在 JSON 欄位（`inner.q1`–`q4`），v3 的筆記就是這樣做 |
| `thinking` | 不寫出來，只在模型自己的思考裡想 |

Opus 5.5 和 Sonnet 5.5 各跑一輪，每種 5 次，共 30 次，約 1–2 美元。沒有開自動換模型重試，這樣才看得到原始的被擋情況。

### 怎麼跑

```bash
git fetch origin claude/modest-meitner-8gch29
git checkout claude/modest-meitner-8gch29
npm install
```

到 Claude Console 建一把新的 API 金鑰，貼進 `.env`：

```
ANTHROPIC_API_KEY=新的金鑰
```

```bash
node --env-file=.env scripts/refusal-probe.ts      # 30 次
node --env-file=.env scripts/refusal-probe.ts 1    # 先試 6 次
```

畫面最後會列出每一格的結果，例如：

```
claude-opus-5-5 / visible: {"end_turn":4,"refusal:reasoning_extraction":1}
```

每則回覆的全文存在 `logs/refusal-probe-…json`。`logs/` 和 `.env` 都不會被 commit。

### 結果怎麼看

| 結果 | 代表什麼 | 接下來 |
| --- | --- | --- |
| 只有 `visible` 常被擋 | 問題出在四題寫進回覆 | 改規格第 7 節，改用 `json` 或 `thinking` |
| 三種都被擋 | 對話內容本身觸發了檢查 | 看 `stop_details.category`，再決定怎麼處理 |
| 都沒被擋 | 沙盒那次只是 Claude Code 的檢查 | 規格不用改，照第 4 節做被擋時的處理就好 |

`json` 和 `visible` 都沒被擋時，也順便看一下 `json` 的四題答案有沒有真的影響回覆，這也是規格第 9 節要比較的。

## 4. v4 被擋時的建議做法

還沒寫進規格，等測試結果再決定。

1. **打開自動換模型重試。** API 的 `fallbacks` 參數（beta `server-side-fallback-2026-07-01`，`fallbacks: "default"`）。被擋時同一次呼叫換模型重跑，使用者通常不會發現。換上的模型讀不到主 AI 原本的思考，但完整對話照樣有送。
2. **都被擋時，老實地接上。** 在對話裡顯示一句溫和的話，請他再說一次。不沉默，也不假裝有回。這一輪不問卡片，整理 AI 也不記錄。
3. **想死或想傷害自己的處理不靠模型。** `src/triggers.ts` 一觸發，就直接顯示專線和固定回應。這樣模型被擋時，使用者還是看得到求助資訊。
4. **記下被擋的類別。** 給研究報告和除錯用，不顯示給使用者。

## 5. 下一步

1. 換好 `.env` 的金鑰，跑 `scripts/refusal-probe.ts`。
2. 依結果決定要不要改規格第 7 節（四題放哪裡）。
3. 把第 4 節的做法補進規格，第 10 節「還沒處理的」加上「回覆被擋」。
4. 把 `2026-12-19-v4-brain.md` 放進 repo。

## 6. 環境備註

- Claude Code 雲端 session 沒辦法替 api.anthropic.com 存金鑰，所以腳本要在自己的電腦上跑。
- 這次在雲端建了一個個人環境「guided-writing」，設定和 Default 一樣，只是綁了這個 repo。用不到可以在設定裡刪掉。
