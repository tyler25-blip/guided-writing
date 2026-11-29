# v3 Demo 故事：「我們明天談一下」｜ "We need to talk tomorrow"

給 `/v3?demo` 用的新腳本。請檢查：故事、每一輪對話、會變成哪些卡片、地圖怎麼走。確認後我才接進程式。

## 真實事件來源與改編

**來源**：AnandTech 論壇討論串〈My boss said he needs talk with me tomorrow and I'm scared〉，原 PO 是 Tommy2000GT，2014 年 8 月 14–16 日。
https://forums.anandtech.com/threads/my-boss-said-he-needs-talk-with-me-tomorrow-and-im-scared.2395447/

| 原文有寫（真實） | 我改編／補上的 |
| --- | --- |
| 兩週前告訴老闆太太三個月後要生，擔心保費變成公司負擔 | 寶寶預產期寫成「十月」 |
| 那年稍早裁了四個人 | 寫成「三月」裁員，當時「沒有人事先被告知」 |
| 上週有同事離職，他接下對方的工作 | 同事取名 Anna |
| 最近老闆一直來看他在做什麼 | 「他好像在蒐集證據」這個想法 |
| 老闆下班離開時說「明天要談一下」，沒說談什麼 | 胸口很緊、一直重播老闆說話的樣子（原文只寫 scared） |
| 他以為要被裁（生意差，裁員常在星期五） | 「我是下一個」「說出寶寶的事是錯的」等想法的措辭 |
| **結果**：老闆說公司辛苦但想長期留他，還要加薪 | 留給第 3 塊「三天後回訪」的 demo 用，這段 demo 不先講出來 |
| — | 「上個月他說我是唯一懂帳務系統的人」（第二個反證，改編） |

主角是第一人稱的「我」，不寫名字。對話全英文（產品是英文），中文是對照翻譯，給你檢查用。

## 為什麼這個故事適合新排法

- **事實很多，而且有清楚的時間順序**：三月裁員 → 兩週前講寶寶 → 最近老闆常來問 → 上週 Anna 離職 → 今晚老闆說要談 → 今晚一直重播。正好排成中間那條故事線。
- **想法和感受掛在不同事件上**，所以會上下長開，不會擠成一圈。
- **循環很明確**：「我是下一個」→ 胸口緊、害怕 → 一直重播他說話的樣子 → 又更確定「我是下一個」。

---

## 逐字稿（8 輪）

> 「人」那句會預先填在輸入框裡（照舊含有贅字，好讓「只刪不改」的卡片裁切看得出來）。

### 第 1 輪
- **人（EN）**：Um, so my boss stopped by my desk on his way out tonight and said we need to talk tomorrow. He didn't say about what.
- **人（中）**：嗯，就是我老闆今晚下班經過我座位，說我們明天要談一下。他沒說要談什麼。
- **AI（EN）**：So tonight, on his way out, your boss said you two need to talk tomorrow, and he didn't say what about. When he said that, what went through your mind?
- **AI（中）**：所以今晚他離開時說你們明天要談，但沒說談什麼。他說那句話的時候，你腦中閃過什麼？
- **說明面板**：先講出事件（A）。AI 照他的話複述，接著問想法（B），不猜原因、不安慰。

### 第 2 輪
- **人（EN）**：Honestly, that I'm next. Four people got laid off in March, and like, Anna quit last week, so I've been doing her work too.
- **人（中）**：老實說，我覺得下一個就是我。三月裁了四個人，然後 Anna 上週離職，所以她的工作現在也是我在做。
- **AI（EN）**：So the thought is that you're next. And there's what actually happened: four people were let go in March, Anna left last week, and you've been carrying her work too. How does that leave you feeling tonight?
- **AI（中）**：所以腦中的想法是「我是下一個」。而實際發生的是：三月裁了四個人、Anna 上週離開、你同時在扛她的工作。今晚這些讓你有什麼感覺？
- **說明面板**：同一句話裡有想法（B）也有兩件事實（A）。AI 把兩者分開說回去，不評論對錯。

### 第 3 輪（命名感受）
- **人（EN）**：My chest has been tight all evening. I keep replaying how he said it.
- **人（中）**：我整個晚上胸口都很緊。一直重播他講那句話的樣子。
- **AI（EN）**：A tight chest all evening, and the moment he said it playing again and again. If you put a word to it, see which of these is closer.　選項：`dread`／`panic`
- **AI（中）**：整晚胸口很緊，他說那句話的畫面一再重播。如果要替它取個名字，看看哪個比較接近。（這輪沒有問號）
- **人選了**：`dread`（恐懼、心頭一沉）
- **AI 接著（EN）**：Dread. Thank you for putting a word to it. Has anything else in the past few weeks been feeding it?
- **AI 接著（中）**：恐懼。謝謝你替它取了名字。過去幾週還有什麼事在餵養這個感覺嗎？
- **說明面板**：身體感受和行為分開：胸口緊是感受（C），一直重播是他做的事（A）。

### 第 4 輪
- **人（EN）**：Two weeks ago I told him my wife is having a baby in October. And I mean, a baby means my insurance costs them more.
- **人（中）**：兩週前我跟他說我太太十月要生了。而且，有了寶寶，公司要幫我付的保費就變多了。
- **AI（EN）**：Two weeks ago you shared that your wife is due in October, and the thought that came with it is that a baby makes you cost them more. When you look at these last weeks at work, what else stands out?
- **AI（中）**：兩週前你告訴他太太十月預產，伴隨的想法是「有了寶寶我就變得更花錢」。回頭看這幾週的工作，還有什麼讓你在意的？
- **說明面板**：又一件事實（A，兩週前），加一個想法（B）。時間軸開始往前延伸。

### 第 5 輪
- **人（EN）**：Lately he keeps asking what I'm working on. Like he's building a case.
- **人（中）**：最近他一直來問我在做什麼。好像在蒐集證據要開除我。
- **AI（EN）**：So lately he's been asking what you're working on, and you read it as him building a case. Is there anything about these weeks that doesn't quite fit the thought that you're next?
- **AI（中）**：所以最近他常來問你在做什麼，你把它解讀成他在蒐集證據。這幾週裡，有沒有什麼事跟「我是下一個」不太吻合？
- **說明面板**：事件（A）和解讀（B）又分開了。到這裡 A、B、C 都齊了，AI 第一次邀請找反證（D：證據）。

### 第 6 輪
- **人（EN）**：Well, when people were laid off in March, nobody got a heads-up. It was just a nine o'clock meeting with HR. And he did say last month that I'm the only one who knows the billing system.
- **人（中）**：嗯…三月裁員的時候，沒有人事先被告知，就是早上九點直接跟 HR 開會。而且他上個月才說，我是唯一懂帳務系統的人。
- **AI（EN）**：That doesn't quite fit the thought, and it came from you. If a friend heard "we need to talk" from their boss, what would you want them to tell themselves?
- **AI（中）**：這些跟「我是下一個」不太合，而且是你自己說出來的。如果朋友聽到老闆說「我們明天談」，你會希望他怎麼跟自己說？
- **說明面板**：反證來自他自己（DE·D）。AI 不替他找證據，只指出這是他說的，再邀請一句新的說法。

### 第 7 輪
- **人（EN）**：Probably that "we need to talk" isn't a verdict. It could just be about Anna's work.
- **人（中）**：大概是：「我們談談」不等於判決。也可能只是要談 Anna 留下的工作。
- **AI（EN）**：That's a steadier way to hold it, and it's yours. What's one small thing you could do before or during the talk?
- **AI（中）**：這是比較穩的看法，而且是你自己的。在談話之前或談的時候，有什麼一件小事你可以做？
- **說明面板**：新的信念（DE·E），不是正向思考，而是更準確。AI 接著邀請一個小步驟。

### 第 8 輪（提議展開成地圖）
- **人（EN）**：I could, um, ask him first thing what it's about, and bring a list of what I've covered since Anna left.
- **人（中）**：我可以，嗯，一早先問他要談什麼，然後帶一張 Anna 走後我接手做了哪些事的清單。
- **AI（EN）**：So your plan: first thing tomorrow, ask him what the talk is about, and bring a list of what you've covered since Anna left. Want to spread all of this out as a map?
- **AI（中）**：所以你的計畫是：明天一早先問他要談什麼，並帶上 Anna 離開後你接手的工作清單。要不要把這些攤開成一張地圖？
- **說明面板**：一個具體、在他手上、很快就能做的小步驟（Next step）。A、B、C 都有了，提議展開地圖。

---

## 變成的卡片（每張都只從他的話「刪字」得來）

| 代號 | 種類 | 卡片文字 | 來自 | 故事時間順序 |
| --- | --- | --- | --- | --- |
| A_mar | 事件 | Four people got laid off in March | 第 2 輪 | 1 |
| A_baby | 事件 | Two weeks ago I told him my wife is having a baby in October | 第 4 輪 | 2 |
| A_asks | 事件 | Lately he keeps asking what I'm working on | 第 5 輪 | 3 |
| A_anna | 事件 | Anna quit last week, so I've been doing her work too | 第 2 輪 | 4 |
| A_talk | 事件 | my boss stopped by my desk on his way out tonight and said we need to talk tomorrow | 第 1 輪 | 5 |
| A_replay | 事件（行為） | I keep replaying how he said it | 第 3 輪 | 6 |
| B_next | 想法 | I'm next | 第 2 輪 | — |
| B_cost | 想法 | a baby means my insurance costs them more | 第 4 輪 | — |
| B_case | 想法 | he's building a case | 第 5 輪 | — |
| C_chest | 感受 | My chest has been tight all evening（標籤：dread） | 第 3 輪 | — |
| DE_mar | 另一種看法 | when people were laid off in March, nobody got a heads-up | 第 6 輪 | — |
| DE_bill | 另一種看法 | he did say last month that I'm the only one who knows the billing system | 第 6 輪 | — |
| DE_verdict | 另一種看法 | "we need to talk" isn't a verdict | 第 7 輪 | — |
| NX | 下一步 | ask him first thing what it's about, and bring a list of what I've covered since Anna left | 第 8 輪 | — |

共 14 張：6 張事件、3 張想法、1 張感受、3 張另一種看法、1 張下一步。

### 連線
- A_talk → B_next → C_chest → A_replay → B_next　**（循環）**
- A_mar → B_next　（三月裁員讓「我是下一個」更像真的）
- A_baby → B_cost
- A_asks → B_case
- A_anna → A_talk　（接了 Anna 的工作之後才發生這次談話）
- B_next → DE_mar、B_next → DE_bill、B_next → DE_verdict
- A_replay → NX

### 地圖長相（預期）
- **中間故事線**（照發生的時間）：三月裁員 → 兩週前講寶寶 → 最近常來問 → 上週 Anna 離職 → 今晚說要談 → 今晚一直重播。
- **上下交錯**：「a baby means…」掛在寶寶那張、「he's building a case」掛在「最近常來問」、「I'm next」和「胸口很緊」掛在「今晚說要談」附近。
- **另一種看法**：三張在「I'm next」所屬的事件下方並排。
- **下一步**：在最右邊。

## 引導地圖的走法（新規則：先走完所有事件 A）

1. 照故事時間，從左到右一張張帶出 6 張事件卡，每張帶一句提示（例如「先把發生過的事排好：三月，四個人被裁了」）。
2. 事件走完後，再一張張帶出想法、感受卡，每出現一張就確認它跟哪個事件連在一起。
3. 讓他看見循環閉合：I'm next → 胸口緊 → 一直重播 → I'm next。
4. 選從哪裡打斷：「換個角度看 I'm next」→ 三張另一種看法；或「做點不一樣的事」→ 下一步。
5. 總結。

> **需要你決定的一件事**：故事線用「事情發生的時間」排（上表最右欄），而不是「他講出來的順序」。demo 裡我直接把時間順序寫死在腳本。真實使用時，就要請 AI 在切卡片時順便標出每件事的先後。這會動到 `brain.ts` 的切卡 prompt，是小改。
