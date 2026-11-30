# Thought Map v3 Demo 講稿（中文）：「老闆說明天要談一下」

> 網址：`/guided-writing/v3?demo`（線上：https://tyler25-blip.github.io/guided-writing/v3?demo）。腳本示範，不需要 API key，demo 也不會上傳任何資料。
> 每一回合使用者要說的話已經預填在輸入框，按送出就好。
> 故事改編自 AnandTech 論壇的真實貼文（見 `docs/demo-story-v3.md`）。
>
> **上台前準備**
> 1. 右側說明面板**預設是關的**：點左下角 `Demo` → 選 `Explanations: on`。瀏覽器會記住這個設定。面板上方寫著「Demo explanation only」，真正的使用者看不到。
> 2. 打開 Summary 時說明面板會自動收起來（兩者會重疊），這是正常的。
> 3. **用正式要投影的螢幕彩排一次**，特別看三個地方：地圖上方的想法卡和循環圓弧有沒有被推出畫面、底部的問題框有沒有蓋到卡片、Side comment 的草稿卡出現在哪裡。需要調整畫面時用右下角的 `−`／`+`／`Fit`。
> 4. **卡關時的備案**：左下角 `Demo` 選單有三個跳轉鈕——`Start chat`（從頭聊）、`Map — guided walk`（直接到地圖引導的第一步）、`Summary`（直接到結尾，已經含貓的 side comment，循環切在「I'm next」）。
> 5. 選單裡的 `Leave demo` 會開一張空白地圖、改接真的 AI，**講稿途中不要按**。
>
> 格式：**【操作】** 你手上做什麼／**【講】** 你嘴上說什麼／**【畫面】** 觀眾會看到什麼（給你對照，不用唸）。

---

## 0. 開場：先讓觀眾變成使用者（約 1 分鐘）

**【講】**
「在開始之前，請大家想像一下：今天快下班的時候，老闆背著包包經過你的座位，停下來說了一句：『我們明天談一下。』然後就走了。他沒說要談什麼。

你回到家，飯吃不太下，胸口一直悶悶的。你想到今年三月公司才裁了四個人；想到兩週前你才跟他說太太十月要生；想到上週同事 Anna 離職，她的工作現在都在你身上。腦袋裡只剩一句話：『下一個就是我。』然後他說那句話的樣子，一遍又一遍地重播。

這種『一直在腦中打轉』的狀態，心理學叫反芻。Thought Map 就是陪你在這種晚上，把打轉的想法拆開、攤在地圖上，最後找到一個可以走出去的口。

這個故事改編自網路論壇上一則真實的求助貼文。接下來請大家就當自己是這個人。我會照著他的話一句一句打，你們跟著看 AI 怎麼接、地圖怎麼長出來。」

---

## 1. 首頁

**【畫面】** 「Is something going round and round in your head? Tell me about it, and we’ll pull it apart together.」

**【講】**
「打開之後，畫面只有一句話：『有什麼一直在你腦中打轉嗎？跟我說說，我們一起把它拆開。』

沒有表單、沒有量表，就是讓你先說。底下的『What is this for?』（這是做什麼用的？）點開會說明：它是給『某件事發生了、有個想法放不下』的時候用的；不是緊急求助、也不能取代治療師；而且你的地圖存在這台裝置上。」

**【講】（介紹右側面板，只講這一次）**
「右邊這塊是**給 demo 用的說明面板**，真正的使用者看不到。上面五個標籤是我們的框架——CBT 認知行為治療裡的 ABCDE 書寫法：

- **A · What happened**：發生了什麼事
- **B · Thought**：你跟自己說了什麼（念頭）
- **C · Felt**：你的感受
- **DE · Another way**：換個角度看這個念頭
- **Next step**：一個小小的下一步

整段對話裡，AI 的工作就是把這五樣東西蒐集齊。蒐集到一個，上面的標籤就會亮。面板下方會即時說明三件事：剛剛發生了什麼（What just happened）、用的是哪個機制（Mechanism）、AI 做了什麼、刻意**沒**做什麼（What the AI did, and didn’t）。」

**【講】（v3 的聊天節奏，先講一次）**
「這一版我們特別調整了聊天的節奏：AI **不會急著畫地圖**。在真實使用時，程式會把關——使用者至少要講滿 8 句、感受有了名字、回答過一次『換個角度』的邀請、也說出一個小步驟，AI 才會邀請他把對話攤成地圖；如果聊到第 12 句還沒湊齊，才會直接提議。我們試用後發現，太早攤開，地圖會很空，使用者也還沒準備好。今天的 demo 剛好就是 8 回合。」

---

## 2. 對話：8 回合，一路蒐集五個標籤

### 第 1 回合：先講出發生的事（A）

**【操作】** 送出預填的話。
> 使用者：「Um, so my boss stopped by my desk on his way out tonight and said we need to talk tomorrow. He didn't say about what.」
> （嗯，就是我老闆今晚下班經過我座位，說我們明天要談一下。他沒說要談什麼。）

**【畫面】** AI：「Hearing that on his way out, with no hint of what it’s about, leaves a whole night to fill in the blanks. When he said it, what went through your mind?」（他走的時候丟下這句，又完全沒說要談什麼，等於留給你一整晚自己去填空。他說那句話的時候，你腦中閃過什麼？）

**【講】**
「他一開口就是一件很具體的事：今晚、老闆經過座位、說明天要談。**A 亮了**。

AI 做了兩件事：先用一句話說出他今晚的處境——『留給你一整晚自己去填空』，讓他知道有人懂；然後問 B——『那一刻你腦中閃過什麼？』它**沒有**把他的話整段複述一遍。

它刻意**沒做**的：沒有猜老闆想談什麼，也沒有安慰他『應該沒事啦』。這種安慰聽起來很好心，但其實是在替他下結論。」

---

### 第 2 回合：一句話裡，有想法也有事實（B）

**【操作】** 送出。
> 使用者：「Honestly, that I'm next. Four people got laid off in March, and like, Anna quit last week, so I've been doing her work too.」
> （老實說，我覺得下一個就是我。三月裁了四個人，然後 Anna 上週離職，所以她的工作現在也是我在做。）

**【畫面】** AI：「That’s a heavy thing to carry home, on top of already doing Anna’s work as well as your own. How is it sitting with you tonight?」（這很重，而且你本來就已經一個人在做兩個人的工作了。今晚這些在你心裡是什麼感覺？）

**【講】**
「這一句很有意思：同一句話裡，有一個**想法**——『我是下一個』，也有兩件**事實**——三月裁員、Anna 離職。**B 亮了**。

CBT 最核心的一步是：**事情本身，和你對事情的解讀，是兩回事**。但 AI 在聊天裡**不會**把它們條列回去給他聽——那樣很像在做筆記，不像在聽人說話。分開這件事，留給等一下的地圖去做。

AI 只先接住他的重量：『這很重，而且你本來就在扛兩個人的工作。』只挑一件事說回去，不評論『我是下一個』對不對，接著問他今晚的感覺。」

---

### 第 3 回合：替感受取名字（C）

**【操作】** 送出。
> 使用者：「My chest has been tight all evening. I keep replaying how he said it.」
> （我整個晚上胸口都很緊。一直重播他講那句話的樣子。）

**【畫面】** AI：「That sounds exhausting, like your body hasn’t been allowed to clock out tonight. If you put a word to it, see which of these is closer.」（聽起來好累，好像你的身體今晚一直沒辦法下班。如果要替它取個名字，看看哪個比較接近。）底下有按鈕：`dread`（恐懼、心頭一沉）、`panic`（恐慌）、`+ my own word`（自己寫）。

**【講】**
「他描述的是身體的感覺，還沒有一個詞。AI 先說了一句『你的身體今晚一直沒辦法下班』——不是重複『胸口很緊』，而是說出那種累。然後這裡沒有問問題，大家看，這句話**沒有問號**，它只是給兩個明顯不同的詞讓他挑，也可以自己寫一個。

還有一個細節：『胸口很緊』是感受，但『一直重播他說話的樣子』是他**在做的事**。等一下在地圖上，這兩個會被放在不同的卡片上，而那個『重播』會是整個循環的關鍵。」

**【操作】** 點 `dread` → 按 `That’s it`（就是這個）。
（注意：下方輸入框此時已經預填好第 4 回合的話，**別誤按送出**，先把感受詞選完。）

**【畫面】** AI：「Dread. That’s a hard one to sit with all evening. Has anything else in the past few weeks been feeding it?」（恐懼。整個晚上都跟它待在一起，很難受。過去幾週還有什麼事在餵養這個感覺嗎？）

**【講】**
「他選了 dread——那種『心往下沉、等著壞事發生』的恐懼。**C 亮了**，而且卡片上記的會是**他自己挑的詞**。

拿到感受之後，AI 沒有急著幫他解決，而是問：過去幾週還有什麼在餵養這個感覺？它想先看到整個故事，才邀請他換個角度。」

---

### 第 4 回合：故事往前延伸

**【操作】** 送出。
> 使用者：「Two weeks ago I told him my wife is having a baby in October. And I mean, a baby means my insurance costs them more.」
> （兩週前我跟他說我太太十月要生了。而且，有了寶寶，公司要幫我付的保費就變多了。）

**【畫面】** AI：「A baby on the way should be happy news, and instead it’s turned into one more worry. Looking at these last weeks at work, what else stands out?」（寶寶要來了，本來應該是好消息，現在卻變成又一件擔心的事。回頭看這幾週的工作，還有什麼讓你在意的？）

**【講】**
「又一件事實：兩週前講了寶寶的事。又一個想法：『我讓公司更花錢』。AI 沒有把這兩樣再念一遍，而是說出他卡住的地方：『本來應該是好消息，現在卻變成又一件擔心的事。』

這一回合沒有新標籤亮，但故事的時間軸開始往前延伸了——三月、兩週前、上週、今晚。等一下在地圖上，這些事會照**發生的時間**排成一條線，而不是照他講出來的順序。」

---

### 第 5 回合：解讀，和第一次邀請換角度

**【操作】** 送出。
> 使用者：「Lately he keeps asking what I'm working on. Like he's building a case.」
> （最近他一直來問我在做什麼。好像在蒐集證據要開除我。）

**【畫面】** AI：「When you’re already braced for bad news, every question from him can sound like evidence. Is there anything about these weeks that doesn’t quite fit the thought that you’re next?」（當你已經準備好聽壞消息，他問的每個問題聽起來都會像證據。這幾週裡，有沒有什麼事跟「我是下一個」不太吻合？）

**【講】**
「『老闆最近常來問』是事件，『他在蒐集證據』是解讀。AI 沒有說『你想太多』，也沒有同意他，而是說出為什麼會這樣感覺：『當你已經準備好聽壞消息，每個問題聽起來都像證據。』——理解他的感受，但不認同那個結論。

到這裡 A、B、C 都齊了，AI 第一次邀請 D：質疑這個念頭。注意它的問法——『有沒有什麼對不上的？』它是**跟他要證據，而不是自己提供證據**。它不會說『老闆問你進度很正常啊』。」

---

### 第 6 回合：反證，來自他自己（DE 的 D）

**【操作】** 送出。
> 使用者：「Well, when people were laid off in March, nobody got a heads-up. It was just a nine o'clock meeting with HR. And he did say last month that I'm the only one who knows the billing system.」
> （嗯……三月裁員的時候，沒有人事先被告知，就是早上九點直接跟 HR 開會。而且他上個月才說，我是唯一懂帳務系統的人。）

**【畫面】** AI：「Even with all this weighing on you, you found two things that don’t fit “I’m next”. If a friend heard “we need to talk” from their boss, what would you want them to tell themselves?」（就算這些壓在你身上，你還是自己找到了兩件跟「我是下一個」對不上的事。如果朋友聽到老闆說「我們明天談」，你會希望他怎麼跟自己說？）

**【講】**
「反證出現了，而且有兩個：三月裁員的時候根本**沒有人被事先告知**——所以『先約你談』反而不像裁員的做法；還有老闆上個月才說他是唯一懂帳務系統的人。**DE 亮了**。

AI 特別點出：『就算這些壓在你身上，**你自己**還是找到了。』然後用了一個經典問法：『如果是你朋友聽到這句話，你會希望他怎麼跟自己說？』——人對朋友，總是比對自己溫柔。」

---

### 第 7 回合：新的說法（DE 的 E）

**【操作】** 送出。
> 使用者：「Probably that "we need to talk" isn't a verdict. It could just be about Anna's work.」
> （大概是：「我們談談」不等於判決。也可能只是要談 Anna 留下的工作。）

**【畫面】** AI：「That sounds like a little more room to breathe tonight, and it came from you. What’s one small thing you could do before or during the talk?」（今晚好像多了一點喘氣的空間，而且是你自己找到的。在談話之前或談的時候，有什麼一件小事你可以做？）

**【講】**
「這是 E：新的信念。要強調一點——這**不是**正向思考，他沒有說『老闆一定是要幫我加薪』。他說的是一個**更準確**的版本：『我們談談』不是判決，它只是一個還沒被問出來的問題。

AI 沒有稱讚他『想得很好』，而是說出這句話帶來的感覺：『多了一點喘氣的空間』，而且是他自己找到的。然後往最後一個標籤走：一件談話前或談話時做得到的小事。」

---

### 第 8 回合：下一步（Next step），提議畫地圖

**【操作】** 送出。
> 使用者：「I could, um, ask him first thing what it's about, and bring a list of what I've covered since Anna left.」
> （我可以，嗯，一早先問他要談什麼，然後帶一張 Anna 走後我接手做了哪些事的清單。）

**【畫面】** AI：「That way you walk in with your own question, instead of waiting for a verdict. Want to spread all of this out as a map?」（這樣你走進去時，是帶著自己的問題，而不是在等一個判決。要不要把這些攤開成一張地圖？）底下出現「Want to see it as a map?」，按鈕是 `Yes` 和 `Talk a bit more`（再多聊一下）。

**【講】**
「一個具體、在他手上、明天一早就能做的小步驟。**五個標籤全亮了**。

AI 提議把這段對話變成地圖——但這是提議，他也可以按『再多聊一下』。

大家回想一下，整整 8 回合，AI 做了什麼？只有兩件事：**先接住他的感受**，再**問一個問題**。它沒有把他的話念回去、沒有給建議、沒有診斷、也沒有替他猜老闆的心思。」

**【操作】** 按 `Yes`。

---

## 3. 從對話到卡片

**【畫面】** 「Laying out your map…」（正在排你的地圖…），接著地圖出現。

**【講】**
「這一步，AI 把他說過的話剪成一張一張卡片。我們對 AI 只有一個嚴格限制：**只能刪字，不能加字**。

比如他原本說『Um, so my boss stopped by my desk…』，卡片上就是『my boss stopped by my desk on his way out tonight and said we need to talk tomorrow』——『嗯、就是』這類贅字被刪掉，但沒有任何一個字是 AI 自己寫的。預填的句子裡我們故意留了很多 um、like、honestly，就是為了讓大家看得出這個『只刪不改』。

這段對話一共剪出 14 張卡：6 件發生的事、3 個想法、1 個感受、3 個另一種看法、1 個下一步。」

---

## 4. 攤開地圖：中間是故事線，循環畫成圓弧

**【講】（引導開始前講一次地圖的長相）**
「v3 的地圖有一個很清楚的骨架：

- **中間一條橫線是故事線**：發生過的事，照**發生的時間**從左排到右——三月裁員 → 兩週前講寶寶 → 最近老闆常來問 → 上週 Anna 離職 → 今晚老闆說要談 → 今晚一直重播。相鄰的事件之間有箭頭。
- **想法和感受在上面**，掛在它所屬的那件事的正上方。
- **另一種看法（Another way）在下面**。
- **循環**畫成一段看得出來的**圓弧**，鼓在故事線上方。

卡片也不會一次全丟出來。程式會**先把所有發生的事走完**，再一張張帶出想法和感受。每出現一張，下方的問題框會用他的話說一句，他按 `That’s it`（就是這樣）往下，按 `Not quite`（不太對）就由他自己改。AI 只負責問，地圖要長成什麼樣子由他決定。」

### 4-1　先排好發生的事（6 張事件卡）

**【畫面】** 「First, what happened, in order: “Four people got laid off in March”」（先照順序看發生了什麼：「三月裁了四個人」）

**【操作】** 按 `That’s it`。之後五張依序出現，每張都是「Then: “…”」（然後：「…」）：
- “Two weeks ago I told him my wife is having a baby in October”（兩週前我跟他說太太十月要生）
- “Lately he keeps asking what I'm working on”（最近他一直來問我在做什麼）
- “Anna quit last week, so I've been doing her work too”（Anna 上週離職，她的工作我在做）
- “my boss stopped by my desk on his way out tonight and said we need to talk tomorrow”（老闆今晚下班經過說明天要談）
- “I keep replaying how he said it”（我一直重播他說那句話的樣子）

每張都按 `That’s it`。

**【講】**
「大家注意順序：他在聊天裡**第一句**講的是『老闆今晚說要談』，但地圖上它排在第五個，因為三月、兩週前、最近、上週都發生在它之前。地圖排的是**事情發生的時間**，不是他說出來的順序。

先把事實攤開，有一個效果：在任何想法出現之前，他先看見『實際發生的就是這六件事』。這裡面沒有一件事寫著『你要被開除了』。」

**【備案講法】（可選，示範加卡）**
「走到『老闆說明天要談』那張時，卡片左右兩側有發光的小圓點（Add a card beside this one，在旁邊加一張卡）。點下去，框裡預填了『He didn't say about what』（他沒說要談什麼）——這是同一句話裡被剪掉的第二件事，他可以自己補上。」

### 4-2　想法和感受，一張張掛上去

**【畫面】** 「Then a thought came: “a baby means my insurance costs them more”」（然後冒出一個想法：「有了寶寶，公司要付的保費變多」），掛在寶寶那張事件的上方。

**【講】**
「事件走完了，現在才輪到想法。右邊說明面板寫著：所有發生的事都出來了，接下來是想法，每個都掛在它來自的那件事上面。

注意措辭：『**a thought came**』——一個想法**冒出來**，而不是『你跟自己說』。想法是自己跑出來的，沒有人要為它被責怪。」

**【操作】** 按 `That’s it`。接著依序出現：
- 「Then a thought came: “he's building a case”」（「他在蒐集證據」）→ `That’s it`
- 「Then a thought came: “I'm next”」（「我是下一個」）→ `That’s it`
- 「And it left you feeling dread.」（這讓你感到恐懼。）→ `That’s it`
- 「And that leads to: “I keep replaying how he said it”」（然後帶到：「我一直重播他說那句話的樣子」）→ `That’s it`

**【講】**
「『我是下一個』出現時，三月裁員連過去的那條線也一起確認了——三月的事讓這個想法更像真的。

然後感受用的是他自己挑的詞 dread。CBT 的關鍵在這裡：**感受跟著念頭走，不是直接跟著事件走**。同樣是老闆說要談，如果腦中的句子是『他大概要談 Anna 的工作』，胸口就不會緊成這樣。

最後，恐懼帶到了『一直重播』——這張事件卡又出現一次，因為這次要確認的是『感受 → 他做的事』這條線。」

---

## 5. 接回循環：由他自己畫上最後一筆

**【畫面】** 「After “I keep replaying how he said it”, where does it take you?」（在「一直重播他說話的樣子」之後，它會把你帶到哪裡？）下面寫著「Tap one of the two glowing cards, or any other card.」（點兩張發光卡片的其中一張，或任何一張卡。）兩張卡片在發光：「I'm next」和「Anna quit last week…」。另有 `Somewhere new`（別的地方）、`I’m not sure`（我不確定）兩顆按鈕。

**【講】**
「到這裡，最後一張卡還有一條線沒接上。程式心裡其實有答案，但它**不說**。它只問一個開放問題：『這之後，會把你帶到哪裡？』

畫面上有兩張卡在發光——一張是程式的猜測，一張是故事進入循環的地方——但他可以點**任何一張**。這叫『引導式發現』：我們指出該往哪看，但不替他回答。」

**【操作】** 點「I'm next」。

**【畫面】** 「From “I'm next” it went round, and came back to where it started.」（從「我是下一個」繞了一圈，又回到了起點。）

**【講】**
「他自己把線接回了『我是下一個』。地圖上浮出一段圓弧：

**我是下一個 → 恐懼 → 一直重播他說話的樣子 → 越重播越確定『我是下一個』 → 又更恐懼……**

這就是反芻。不是他想太多，是這個圈會自己轉。而這個圈是他**親手**接起來的——這比我們告訴他『你陷入循環了』有力得多。」

**【備案講法】（如果現場想示範「不確定」）**
「如果他不確定，按 `I’m not sure`，程式才會把它的猜測用虛線畫出來，說法是『For some people, “I keep replaying how he said it” makes “I'm next” feel even truer. Is it like that for you?』（對有些人來說，一直重播會讓『我是下一個』感覺更真。你也是這樣嗎？）——是提供，不是斷定，按 `Not quite` 整條拿掉。」

**【另一個備案】（示範寫新卡）**
「他也可以按 `Somewhere new` 自己寫一張新的，框裡預填了『if I'm not useful they'll let me go』（如果我沒用了，他們就會讓我走）。這是藏在重播和『我是下一個』中間的另一個念頭。」

---

## 6. 選切斷點：從哪裡走出循環

**【畫面】** 問題框（寬螢幕時會移到右邊）問「If you wanted this circle to stop, where would you start?」（如果你想讓這個圈停下來，你會從哪裡開始？）選項：
- `See “I'm next” another way`（換個角度看「我是下一個」→ DE）
- `Do something other than “I keep replaying how he said it”`（做點別的，而不是一直重播 → Next step）
- `I’m not sure yet`（還不確定）

**【講】**
「圈看清楚之後，問題變成：『如果你想讓這個圈停下來，你會從哪裡開始？』

有兩種出口：
- 切在**念頭**上——換個角度看『我是下一個』，對應 DE；
- 切在**行為**上——不要再一直重播，做點別的，對應 Next step。

這些選項全部來自他自己說過的話，**沒有任何新的建議**。如果他還沒準備好，也可以選『還不確定』——程式會說『沒關係，看見這個圈本身就是一步』。」

**【操作】** 選 `See “I'm next” another way`。

**【畫面】** 「Here’s the other way you found yourself. The circle is still there, but this line is broken.」（這是你自己找到的另一種看法。圈還在，但這條線斷了。）被切的那段變淡；三張 Another way 卡出現在下方。

**【講】**
「他選的那段線淡掉了，他在聊天裡自己找到的三句話放了進來：
- 三月裁員的時候，沒有人事先被告知；
- 老闆上個月才說他是唯一懂帳務系統的人；
- 『我們談談』不等於判決。

注意：**圈還在**。我們沒有假裝問題消失了。訊息是：『我認得這個圈，而且我知道怎麼走出去。』」

**【操作】** 按 `Continue`（繼續）。

**【畫面】** 「And one small step: “ask him first thing what it's about, and bring a list of what I've covered since Anna left”」（再加一個小步驟：「一早先問他要談什麼，帶一張 Anna 走後我接手的清單」）

**【講】**
「一個出口只有一半。換了想法之後，還要有一件做得到的事。這張卡也是他在聊天裡自己說的。」

**【操作】** 按 `That’s it`。

**【畫面】** 「That’s the whole map: what happened, what you told yourself, how it felt, where the circle breaks, and what you’ll do.」（這就是整張地圖：發生了什麼、你跟自己說了什麼、感受、圈在哪裡斷開、你接下來要做什麼。）按鈕是 `See the summary` 和 `Keep looking`。

**【講】**
「地圖完成了。五個標籤都在、全部是他自己的話。

但在看摘要之前，我想先示範這一版新加的功能。」

**（先不要按 `See the summary`，接著做第 7 段。）**

---

## 7. Side comment：邀請第二個聲音（新功能，現場點一次）

**【操作】** 點地圖頂端的 `Side comment`（旁邊的評論）。底部的引導問題框會先讓開。

**【畫面】** 「Invite a side comment」（邀請一則旁邊的評論），下面一行：「A second voice on your map. It is always marked, and stays a draft until you keep it.」（你地圖上的第二個聲音。它永遠會被標記，而且在你按下保留之前都只是草稿。）五個選項：

| 介面上的名字 | 介面上的介紹 | 一句話講個性 |
| --- | --- | --- |
| `Good friend`（好朋友） | The one who texts back at midnight. Fiercely on your side. | 半夜也會回你訊息、死忠站你這邊的那個朋友 |
| `Philosopher`（哲學家） | Picks up one word you used and turns it over, slowly. | 撿起你用的一個詞，慢慢翻過來看 |
| `A cat`（一隻貓） | Proud, a little aloof, loyal underneath. Can’t read your boss, reads you perfectly. | 驕傲、有點冷淡，骨子裡很忠心；看不懂你老闆，但完全看得懂你 |
| `A schoolkid`（國小生） | Eight, blunt, takes your words literally. Asks what grown-ups skip. | 八歲、很直、照字面聽你的話，會問大人跳過的問題 |
| `Your own voice`（你自己選的聲音） | Someone you know, a character, anyone. You describe them. | 你認識的人、某個角色，誰都可以，由你來描述 |

**【講】**
「到這裡，整張地圖都是他一個人的聲音。但反芻的時候，人最缺的往往就是**另一個角度**。所以我們加了一個功能：他可以邀請一個 AI 角色，對地圖上的**一個想法**和**一件事**說一句話。

角色有五種：好朋友、哲學家、一隻貓、一個國小生，或是他自己指定的聲音——例如他的阿嬤。

今天我們選貓。」

**【操作】** 點 `A cat`。

**【畫面】** 框標題變成「Side comment · A cat」，寫著「Tap a blue card and a fact on the map.」（點一張藍色卡和一張事件卡。）下面兩個空格：「Thought or feeling」（想法或感受）和「What happened」（發生的事）。其他不能選的卡片變淡。

**【操作】** 點想法卡「I'm next」，再點事件卡「my boss stopped by my desk on his way out tonight and said we need to talk tomorrow」。兩格填好後出現 `Comment` 鈕，按下去。

**【畫面】** 「I'm next」旁邊出現一張**虛線框**的草稿卡，上緣標著「Side comment · A cat」：
> 「You humans. He makes one noise on his way out and you forget dinner. I don’t speak boss. I know you: when Anna left, you stayed.」
> （你們人類啊。他走的時候發出一個聲音，你就忘了吃晚餐。我聽不懂老闆話。但我懂你：Anna 走的時候，你留下來了。）

下面一行小字：「Noticed: hearing one sentence and filling in the whole ending」（注意到：聽到一句話，就自己把整個結局補完了），以及 `Keep`（保留）、`Discard`（丟掉）兩顆按鈕。

**【講】**
「貓說：『你們人類啊。他走的時候發出一個聲音，你就忘了吃晚餐。我聽不懂老闆話。但我懂你：Anna 走的時候，你留下來了。』

這張卡有四個設計重點：

第一，**第二個聲音永遠被標記**。卡片上緣寫著『Side comment · A cat』。地圖上其他每個字都是他的，這張不是，所以我們絕不讓它混進去。等一下的摘要裡，它也會跟他自己的話分開放。

第二，**在他按 Keep 之前，它只是草稿**——虛線框就是在說『這還不是你的』。不喜歡就按 Discard，地圖上什麼都不會留下。

第三，**陷阱用日常的話講，不用臨床標籤**。底下那行『Noticed』寫的是『聽到一句話，就自己把整個結局補完了』，而不是『災難化思考』這種術語。我們在程式裡直接擋掉這類診斷用詞——沒有人想在半夜被貼標籤。

第四，**它不下指令**。沒有『你應該』、『你必須』。貓只是提醒他一件真的事：Anna 走的時候，他留下來了。」

**【操作】** 按 `Keep`。

**【畫面】** 虛線變實線，卡片留在地圖上，仍然標著「Side comment · A cat」。

**【講】**
「他保留了。它現在是地圖的一部分，但標籤還在——它永遠是貓說的，不是他說的。」

**【備案】（時間夠的話，再示範一次 Your own voice）**
「再點一次 `Side comment` → `Your own voice`，名字欄已經預填『My grandma』（我阿嬤），描述是『Raised five kids, has seen worse, says it straight but kindly』（養大五個孩子、看過更糟的場面、說話直接但溫柔）。按 `Continue`，一樣選『I'm next』和老闆那張，按 `Comment`。

阿嬤的卡會說：『Love, I’ve sat through worse talks than this. You could write down what you’ve done since Anna left and take it in with you.』（乖孫，比這更難的談話我都坐過。你可以把 Anna 走後你做了哪些事寫下來，帶進去。）

這張是 **Next step** 類型——不同的聲音，可能給的是另一種看法，也可能是一個小步驟。不管使用者怎麼描述這個聲音，程式都會守住同樣的規則：要溫和、站在他這邊、不下指令。」

---

## 8. Summary：今晚的地圖

**【操作】** 底部問題框回來後，按 `See the summary`。

**【畫面】** 整張地圖縮放到全部看得見，右側出現「Tonight’s map」（今晚的地圖）：
- 一句串起來的圈：“Anna quit last week, so I've been doing her work too”（what happened）→ “my boss stopped by my desk…”（what happened）→ “I'm next”（what you told yourself）→ dread（what you felt）→ “I keep replaying how he said it”（what you did）→ and back to “I'm next”.
- **The other way you found**（你找到的另一種看法）：三句反證與新說法
- **Your next step**（你的下一步）：一早先問他要談什麼、帶清單；旁邊有 `Add to calendar`（加到行事曆）鈕
- **Side comments**（旁邊的評論）：**A cat:** You humans. He makes one noise…
- 最後一句：「Often it isn’t what happened that keeps us stuck, but the sentence we tell ourselves in between. Next time it starts going round, try asking: what did I just tell myself?」

**【講】**
「按下 Summary，整張地圖攤開，右邊是今晚的摘要。

第一行把整個圈用他自己的話串成一句：接了 Anna 的工作、老闆說要談、我是下一個、恐懼、一直重播，然後又回到『我是下一個』。

底下是他找到的另一種看法，和他的下一步。這段摘要是程式直接從他的卡片組出來的，**AI 沒有加任何新東西**。

貓的那句話也在，但放在最下面獨立的『Side comments』區，標著是誰說的——**跟他自己的話分開**。

下一步旁邊有一個『Add to calendar』：按下去會下載一個行事曆檔，三天後晚上七點提醒他回來看看。（現場不用按。）

摘要最後一句：『讓我們卡住的，常常不是發生了什麼，而是我們在中間對自己說的那句話。下次又開始打轉時，試著問自己：我剛剛跟自己說了什麼？』——這是他可以帶走、下次自己用的一個問題。」

**【備案】**：如果前面卡住，直接用 `Demo` 選單的 `Summary` 跳轉，裡面已經有貓的那張卡。

**【操作】** 按摘要底部的 `That’s it` 關掉摘要，回到地圖。

---

## 9. 三天後：Did it happen?（約 1 分鐘）

**【講】**
「一張地圖畫完就結束了嗎？反芻的人最常遇到的是：當晚想通了，隔天又被同一個圈拉回去。所以我們加了『三天後回訪』：他做了一個下一步，三天後再打開這個網站，地圖會主動問他：『那件事發生了嗎？』

我們不可能真的等三天，所以用 demo 選單快轉。」

**【操作】** 點左下角 `Demo` → `Pretend 3 days passed`（假裝過了三天）。

**【畫面】** 畫面變暗，跳出一張卡：上面小標「Three days ago you planned」（三天前你計畫的是），下面是他的下一步「ask him first thing what it's about, and bring a list of what I've covered since Anna left」，大字問「Did it happen?」（那件事發生了嗎？）。按鈕：`Yes`（有）、`Partly`（部分）、`Not yet`（還沒）。底部小字：「Only on this browser — your map is saved here, not online.」（只在這個瀏覽器上——你的地圖存在這裡，不在網路上。）以及 `Later`（晚點再說）。

**【講】**
「只問一個問題，沒有評分、沒有『你做得很好』。如果他還沒做，按 `Not yet`，程式只會說『沒關係，要不要三天後再問你一次？』，他也可以選『Let it go』（放下它）。」

**【操作】** 按 `Yes`。

**【畫面】** 「What happened?」（發生了什麼？）輸入框已經預填：
> 「I asked him first thing. He said it’s been a hard year, but he wants to keep me long term, and he’s giving me a raise.」
> （我一早就問他了。他說今年很辛苦，但他想長期留住我，而且要幫我加薪。）

**【講】**
「這是那則真實貼文的結局，原 PO 後來回來更新：老闆說今年很辛苦，但想長期留住他，還要幫他加薪。

那個讓他整晚胸口發緊的『我是下一個』，最後是錯的。」

**【操作】** 按 `Add to my map`（加到我的地圖）。

**【畫面】** 這句話變成一張新的事件卡（What happened），接在故事線的**最右端**，下一步那張卡有一條線連過去。地圖重新縮放。

**【講】**
「他的回答，用他自己的話，變成故事線上**最新的一件事**。地圖沒有結束，它繼續往右長。

下次如果老闆又說『我們談一下』，他可以打開這張地圖，看到上一次的圈是怎麼轉的，以及——它最後停在哪裡。」

---

## 10.（可選）AI report：給研究者看的那一頁（約 30 秒）

**【操作】** 點 `Demo` → `AI report ↗`（會開新分頁）。

**【畫面】** 「Thought map v3 · AI report」，旁邊寫「For researchers and designers. Nothing here is shown to the person.」（給研究者和設計者看。這裡的內容不會給使用者看到。）左邊是 Sessions 清單，「This browser (live)」那一筆會標著 demo；上方寫 AI 在第幾輪提議地圖、當時的理由；下面每一輪列出：They wrote（他寫了什麼）、Heard（AI 聽到了什麼）、Why this question（為什麼這樣問）、Its guess at the core（它猜的核心）、How they’re stuck（卡住的方式）、What would help next（接下來什麼會有幫助）、Collected so far（目前蒐集到什麼）。底下還有 Side comments（貓那則和它的 trap）以及 How the chat became cards（每張卡是從哪一句剪出來的）。

**【講】**
「這一頁使用者看不到，是給我們研究者用的。我們想知道的不只是 AI 說了什麼，而是它**為什麼**這樣問：每一輪它聽到了什麼、猜他的核心是什麼、第幾輪覺得夠了才提議畫地圖。

真實使用者在同意之後，地圖會用他自己取的暱稱上傳（不必本名），我們就能在這裡逐輪檢查 AI 的判斷——有沒有太早下結論、有沒有偷偷給建議。這是我們讓 AI 可以被檢驗的方式。demo 的資料不會上傳。」

---

## 11. 收尾（約 30 秒）

**【講】**
「回顧一下我們的設計原則，剛剛每一步其實都在做同一件事：

1. **AI 只問不答**——不給建議、不診斷、不替他猜老闆的心思，而且要聊夠了才邀請畫地圖；
2. **每個字都是使用者的**——卡片只刪不加，事實照發生的時間排好，想法掛在事實上面；
3. **地圖由使用者決定**——循環是他自己接起來的，程式的猜測只在他不確定時才出現；
4. **別的聲音永遠被標記**——Side comment 在他按 Keep 之前只是草稿，也永遠不會混進他自己的話裡；
5. **故事會繼續**——三天後回來，他的答案變成故事線上的下一件事。

那個晚上，他以為明天要面對的是一個判決。我們沒有告訴他『不會啦』，而是陪他看清楚：發生的事是哪幾件、哪一句是他自己補上的結局、以及明天一早他可以做什麼。

比起被告訴『你想太多了』，**親眼看到自己的圈，再親手把它剪開**，才是真正能帶走的東西。謝謝大家。」
