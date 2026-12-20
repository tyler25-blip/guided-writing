# 交接：v4/ai 沙盒（2026-12-20）

## 一句話

把林育靖（Nicole）的 v4 介面接上真的 AI，做成本機沙盒 `/v4/ai`，用來測主 AI 會不會做卡片、引導、推薦角色，以及角色會不會提卡片、收尾。

## 怎麼開

- `.env` 已經有 `ANTHROPIC_API_KEY`（Tyler 的金鑰，有設到期時間）。
- `npm run dev:v4ai`，打開 http://localhost:5174/v4/ai。上層 `.claude/launch.json` 有 `v4-ai` 設定。
- 網址參數：`?reset` 清空、`?model=sonnet` 換 Sonnet 5.5、`?effort=low|medium|high`。預設是 Opus 5.5、medium。
- 每輪記錄存在 `logs/sandbox-日期.jsonl`（不進 git）。

## 分支

`feat/v4-sandbox`（沒有 push）。是從 `claude/modest-meitner-8gch29`（被擋調查的交接）開出來的，已經合併 `origin/main`（Nicole 的 PR #39，v4 介面）。

## 檔案

- `sandbox/brain-v4.ts`：主 AI 和角色的 prompt、固定開場 `OPENING`、卡片種類、六位角色暫代的說話方式 `VOICE`、兩個 JSON schema。
- `sandbox/server.ts`：:8790，`/api/v4/turn`（主 AI）、`/api/v4/friend`（角色），以及舊的單頁沙盒 `/`、`/api/chat`。
- `src/v4ai/`：`App.tsx`（從 `src/v4/App.tsx` 複製後改）、`AiMap.tsx`（地圖、卡片、線）、`layout.ts`（因果鏈排版）、`ai.css`。
- `src/v4/` 一行都沒動。`src/main.tsx` 加了 `/v4/ai` 路由。`vite.config.ts` 把 `/api/v4` 轉到 :8790。

## 已經做好的

- 開場改成固定的文字：先邀請使用者說心事，再用條列說明地圖怎麼用。措辭需要 Nicole 確認（規格 4.1）。
- 主 AI 在對話裡提卡片，使用者按「好」才放上地圖。確認的念頭會標成「現在在看的」。地圖照「事件 → 念頭 → 感受」排，事件到念頭的線上寫「所以我覺得」。
- 主 AI 會推薦一位角色，並提到可以按左邊的「邀請」看全部六位。
- 角色會先自我介紹。點地圖上的卡片，卡片會附在輸入框裡，使用者再自己寫問題。
- 角色會提卡片（標「○○ 陪你想的」），放上去後就收尾；超過 4 個來回還沒有新看法，會換個方式。
- 四題「開口前先想」放在模型的思考區，避免像手機那次一樣因為把推理寫出來而被擋（`reasoning_extraction`）。

## 跟規格不一樣、要讓 Nicole 知道的

- 卡片由主 AI 自己擬，規格裡另外的「整理 AI」還沒做。
- 六位角色的說話方式是暫代的，要等角色大更新。
- 角色可以提卡片，規格沒有寫到這一點。

## 還沒做或還沒驗證

- 主 AI 沒有收尾的機制，Summary 也還沒做。可能和角色一樣會聊太久。
- 主 AI 被擋、改用其他模型自動重試的情況，還沒有實際遇過。
- `scripts/refusal-probe.ts` 還沒跑（交接檔第 5 節）。
- 規格第 7 節（四題寫在哪裡）還沒依結果修改。
