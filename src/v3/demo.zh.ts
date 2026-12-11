// The demo story in Traditional Chinese (Nicole 2026-12-09, glossary §A4): the same story as demo.ts, told in Taiwan Mandarin.
// The person's lines keep fillers (嗯、就是) so the delete-only trimming shows; every card is a run of characters cut from its line
// (checked in zh.check.ts). The AI's private notes (think) stay in English: they are read only in the researchers' AI report.
import type { Kind } from './place.ts'
import type { ChallengeReply, Comment, Custom, DebateReply, Persona } from './side.ts'
import type { Why } from './walk.ts'

export type ZhStep = { p: string; ai: string; options?: string[]; after?: string; why: Why; afterWhy?: Why }

export const SCRIPT_ZH: ZhStep[] = [
  {
    p: '嗯，就是老闆今晚下班經過我的座位，說明天要跟我談談。他沒說要談什麼。',
    ai: '他下班時順口丟下這句，又沒說要談什麼，等於留了一整晚讓你自己填空。他說這句話的時候，你腦中閃過什麼？',
    why: { what: '先有一件具體的事：今晚老闆下班時，說明天要談談。', mech: 'A 收集到了。接著找 B：對方腦中閃過什麼。', ai: '先說出今晚對方的處境，再問念頭。沒有複述、沒有猜原因、沒有安慰。', got: ['A'] },
  },
  {
    p: '老實說，就覺得我是下一個。三月的時候裁了四個人，然後安娜上禮拜離職了，她的工作現在也是我在做。',
    ai: '除了自己的工作還要扛安娜的，再帶著這個念頭回家，真的很重。今晚它在你心裡是什麼感覺？',
    why: { what: '一則訊息裡，有一個念頭和兩件發生的事：「我是下一個」、三月裁員、安娜離職。', mech: 'B 收集到了，A 也更多了。沒有逐條唸回去：地圖會把念頭和發生的事分開。', ai: '說出它有多重，並回應一件事（安娜的工作）。沒有評斷這個念頭，問它帶來什麼感受。', got: ['B'] },
  },
  {
    p: '我胸口整晚都很緊。一直在腦中重播他說那句話的語氣。',
    ai: '好累，像是你的身體今晚一直沒辦法下班。如果要找一個詞，看看哪個比較接近。',
    options: ['恐懼', '恐慌'],
    why: { what: '一個身體感覺，和一件一直在做的事。', mech: 'C · 為感受命名。胸口緊是感受（C）；重播他的語氣是一件在做的事（A）。', ai: '一句話說出這有多累，再給兩個不同的詞讓對方選。沒有問號，沒有複述。' },
    after: '{names}。整晚都帶著這種感覺，真的不好受。過去這幾週，還有沒有什麼也在餵養它？',
    afterWhy: { what: '對方寫了自己的詞，沒有從選項裡挑。', mech: 'C 收集到了，用的是對方自己的詞。接著找還有什麼在餵養它。', ai: '問過去幾週還有什麼在餵養這個感受，沒有自己去猜。', got: ['C'] },
  },
  {
    p: '兩個禮拜前，我跟他說我太太十月要生小孩了。而且我是說，有了小孩，公司幫我付的保險就變貴了。',
    ai: '寶寶要出生本來是好消息，現在卻變成又一件擔心的事。回頭看這幾週的工作，還有什麼讓你在意的？',
    why: { what: '另一件事，兩週前：對方告訴老闆寶寶的消息。還附帶一個念頭。', mech: '又是 A 和 B。故事線往更早的時間延伸。', ai: '說出其中的兩難（好消息變成擔心），而不是複述。問還有什麼讓人在意。' },
  },
  {
    p: '最近他一直問我在忙什麼。好像在蒐集證據一樣。',
    ai: '當你已經做好聽壞消息的準備，他問的每個問題都可能聽起來像證據。你說「我是下一個」。我們來檢查一下這句話是不是全部的事實：這幾週裡，有沒有一些事情，讓你覺得這個想法不一定對？',
    why: { what: '一件事（他一直問），和對方怎麼解讀它（在蒐集證據）。', mech: 'A、B、C 都有了。接著邀請 D：有沒有讓這個念頭不一定對的事。', ai: '說出他的問題為什麼聽起來像證據，但沒有同意那就是證據。請對方找讓念頭不一定對的事。只請對方找，從不自己提供證據。' },
  },
  {
    p: '嗯，三月裁員的時候，沒有人事先被告知，就是早上九點直接跟人資開會。而且他上個月才說過，只有我懂帳務系統。',
    ai: '即使心裡壓著這麼多，你還是自己找到兩件讓「我是下一個」不一定對的事。如果朋友聽到老闆說「明天要談談」，你會希望他對自己說什麼？',
    why: { what: '證據，來自對方自己：三月裁員時沒有人事先被告知；上個月老闆說只有對方懂帳務系統。', mech: 'DE · D，質疑那個念頭。', ai: '指出這是對方自己找到的，沒有自己去找證據。邀請一種新的說法：「你會對朋友說什麼？」', got: ['DE'] },
  },
  {
    p: '大概是，「要談談」不等於判決吧。也可能只是要談安娜的工作。',
    ai: '今晚好像多了一點喘息的空間，而且這是你自己說出來的。在談話之前或談話時，有什麼小事是你可以做的？',
    why: { what: '一句新的話，用對方自己的話說。', mech: 'DE · E，新的信念。不是正向思考，而是更貼切。', ai: '接著邀請一小步。' },
  },
  {
    p: '我可以，嗯，一早就先問他要談什麼，然後帶一份安娜離職後我接手的工作清單。',
    ai: '這樣你走進去時，是帶著自己的問題，而不是等著被宣判。要不要把這些全部攤開成一張地圖？',
    why: { what: '一個具體的步驟：一早先問，並帶一份清單。', mech: '下一步收集到了：具體、在自己手上、很快就能做。A、B、C 都有了，所以提議攤開成地圖。', ai: '提議攤開成地圖。對方可以選「再多聊一下」。', got: ['NEXT'] },
  },
]

export const MORE_ZH = '當然。關於明天，你心裡還有什麼？'

// the same keys, kinds and story times as CARDS in demo.ts
export const CARDS_ZH: Record<string, string> = {
  A_talk: '老闆今晚下班經過我的座位，說明天要跟我談談',
  B_next: '我是下一個',
  A_mar: '三月的時候裁了四個人',
  A_anna: '安娜上禮拜離職了，她的工作現在也是我在做',
  C_chest: '我胸口整晚都很緊',
  A_replay: '一直在腦中重播他說那句話的語氣',
  A_baby: '兩個禮拜前，我跟他說我太太十月要生小孩了',
  B_cost: '有了小孩，公司幫我付的保險就變貴了',
  A_asks: '最近他一直問我在忙什麼',
  B_case: '好像在蒐集證據',
  DE_mar: '三月裁員的時候，沒有人事先被告知',
  DE_bill: '他上個月才說過，只有我懂帳務系統',
  DE_verdict: '「要談談」不等於判決',
  NX: '一早就先問他要談什麼，然後帶一份安娜離職後我接手的工作清單',
}
export const NEXT_ZH = { when: '我開始重播他說那句話的語氣', will: '寫下明天一早要問他的問題' }
export const NEW_ZH: { text: string; kind: Kind } = { text: '如果我沒用了，他們就會讓我走', kind: 'B' }
export const SIDE_ZH: Record<string, string> = { A_talk: '他沒說要談什麼' }

export const DEMO_COMMENTS_ZH: Record<Persona, Comment> = {
  friend: { kind: 'DE', text: '唉，胸口當然會緊啊。安娜走了之後你一個人做兩個人的工作。「要談談」很可能就是在講這個。', trap: '用最壞的結局填滿他的沉默' },
  philosopher: { kind: 'DE', text: '「我是下一個」把一句話當成了判決。一場談話，其實是一個還沒被問出口的問題。', trap: '把「要談談」變成「你被開除了」' },
  cat: { kind: 'DE', text: '你們人類喔。他出門時發出一個聲音，你就忘了吃晚餐。我聽不懂老闆，但我懂你：安娜走的時候，你留下來了。', trap: '聽到一句話，就把整個結局補完' },
  kid: { kind: 'DE', text: '可是他又沒說是壞事。我們老師說「要談談」的時候，是想找人幫忙。壞的那部分是他說的，還是你說的？', trap: '他還沒說，就先決定他的意思' },
  adler: { kind: 'NEXT', text: '我們把課題分開來看。老闆明天說什麼，是他的課題。你怎麼回答、怎麼說明安娜離職後你接下的工作，是你的課題。你整晚都在重播他說那句話的語氣。那我們專心在你自己的課題上：今晚可以先開始哪一部分？', trap: '把明天他的那一半也扛在自己身上' },
  kierkegaard: { kind: 'DE', text: '你的不安不只是害怕，它也讓你看見自己在乎什麼。沒有人會為一份毫無意義的工作胸口發緊。所以在明天的談話之前，問問自己：這份工作對你意味著什麼？你會選擇拿它怎麼做？', trap: '只把不安聽成危險，沒聽見其中的在乎' },
  seneca: { kind: 'DE', text: '我們直接看最壞的情況，讓它失去控制你的力量。假設明天他真的請你走。你仍然有你的能力，而且你剛證明了自己扛得起兩個人的工作。那麼，究竟還剩下什麼值得害怕？', trap: '讓最壞的情況保持模糊，所以它顯得更大' },
  berg: { kind: 'NEXT', text: '「我是下一個」是明天可能的走向之一，不是唯一的一種。想想有沒有哪一次，工作上一場難談的話，結果比你擔心的好。那時你在談之前或談的時候做了什麼有幫助？明天早上可以再做其中哪一小部分？', trap: '把一種可能的結局當成唯一的結局' },
  frankl: { kind: 'DE', text: '你無法決定他明天說什麼，但你可以決定自己怎麼走進去：作為一個安娜離職後扛起兩人份工作、而且自己知道這件事的人。不管談話內容是什麼，這個姿態都屬於你。日後回頭看，你希望自己是怎麼面對它的？', trap: '把明天當成發生在你身上的事，好像沒有任何一部分屬於你' },
  rogers: { kind: 'DE', text: '一句話佔據了整個晚上，你的胸口一直扛著它。這說得通：安娜離職後你為這份工作付出很多，而不知道自己的處境，真的很難受。今晚對你來說，最難的是哪一部分？', trap: '整晚獨自扛著「不知道」' },
  beck: { kind: 'DE', text: '我們把「我是下一個」放在你地圖上的事旁邊看看。他說「明天要談談」，沒說為什麼。你也懂帳務系統，還做了安娜的工作。這些事裡，哪些指向「我是下一個」，哪些指向別的地方？', trap: '把對他動機的猜測當成事實' },
  ellis: { kind: 'DE', text: '這裡面有一個安靜的要求：「我今晚就要確定工作是安全的。」沒有人能拿到這種保證，所以這個要求讓你睡不著。試著把它換成一個願望：「我真的很希望確定它是安全的。」當它是願望而不是要求時，你的胸口有什麼變化？', trap: '把對確定感的強烈願望變成了要求' },
  montaigne: { kind: 'DE', text: '我自己的腦袋也會這樣：開了一場又一場從沒發生過的會。今晚你已經把明天的談話演了十幾遍，一遍比一遍糟。但這場談話還沒發生。除了這些排練，今晚實際上在你身邊的是什麼？', trap: '在明天的談話發生前，就先活過它很多次' },
  zhuangzi: { kind: 'DE', text: '「下一個」是個有趣的標籤。那棵沒人要拿去當木材的歪樹，反而活得最久。你是唯一懂那套沒人懂的帳務系統的人。從他辦公桌的另一邊看，哪個標籤比較貼切：下一個，還是不可或缺？', trap: '給自己貼上一個標籤，就只看得見它' },
  camus: { kind: 'NEXT', text: '沒有人能保證明天會怎樣，這很難承受。但今晚仍然是你的：晚餐、散個步、找個喜歡的人聊聊。不讓這場談話連今晚也一起拿走，本身就是一場安靜的勝利。今晚有什麼是你無論如何都會繼續做的？', trap: '讓不確定的明天連今晚也一起拿走' },
  winnicott: { kind: 'NEXT', text: '安娜離職後，你一直在做兩個人的工作。它不必完美才算數；這段時間帳務能一直運作，靠的就是「夠好」。明天也不需要一個完美的回答。一場「夠好」的談話，會是什麼樣子？', trap: '要求自己做到完美' },
  custom: { kind: 'NEXT', text: '乖孫，比這更難的談話我都經歷過。你可以把安娜走了以後你做的事寫下來，帶著進去。', trap: '等著被宣判，而不是去問清楚狀況' },
}
export const DEMO_CUSTOM_ZH: Custom = { name: '我奶奶', about: '養大五個孩子，看過更糟的事，說話直接但溫柔' }

export const CHALLENGE_ZH: { agree: ChallengeReply; push: ChallengeReply } = {
  agree: { verdict: 'agree', reply: '對。你寫的是只有你自己才知道的事，而且是關於你做了什麼，不是他可能會說什麼。這部分站得住。', kind: 'NEXT', agree: '安娜離職後你做的事是真的，不管他明天說什麼。', differ: '' },
  push: { verdict: 'push', reply: '嗯，懂。但那仍然是明天屬於他的部分，你今晚沒辦法知道。屬於你的部分是什麼？', kind: 'DE', agree: '明天的談話對你很重要，這份在乎值得認真看待。', differ: '他會說什麼仍是他的部分；你帶什麼去、怎麼回答，才是你的。' },
}
// the person's view names something they did → the voice agrees
export const DID_ZH = /我(做|留|問|拿|帶|寫|完成|可以|會|已經|有|把|自己)/

export const DEBATE_ZH: DebateReply = {
  point: '今晚，他們該先看清最壞的情況，還是把晚上花在明天要帶去的東西上？',
  turns: [
    { who: 'a', text: '他們一直重播他說那句話的語氣，那是他的部分。他們的部分是明天：帶什麼去、怎麼回答。今晚應該花在那裡。' },
    { who: 'b', text: '可是「他們的部分」預設了腦袋是清楚的。「我是下一個」佔滿了整個晚上，胸口很緊。在好好看過那份恐懼一次之前，它會擠掉任何準備。' },
    { who: 'a', text: '你提到恐懼很大聲，這點有道理，胸口緊就是證據。但看最壞的情況，可能變成又一次重播。為什麼不讓準備來安撫它？' },
    { who: 'b', text: '因為模糊的恐懼會一直長大。完整看一次：就算他請他們走，他們仍然懂那套沒人懂的帳務系統。這樣準備才有空間。' },
  ],
  kind: 'DE',
  common: '今晚的恐懼很大聲，而你明天帶去的東西仍然重要。',
  a: '今晚屬於你的那一半：明天帶什麼去、怎麼回答。',
  b: '今晚先完整看一次最壞的情況，再開始準備。',
}

export const OUTCOME_ZH = { answer: 'yes' as const, note: '我一早就先問他了。他說今年很辛苦，但他想長期留住我，還要幫我加薪。' }

// what each card says when the map zooms out (zoomtext.ts)
export const SHORT_ZH: Record<string, string> = {
  [CARDS_ZH.A_talk]: '老闆：「明天要談談」',
  [CARDS_ZH.A_anna]: '安娜離職，她的工作我在做',
  [CARDS_ZH.A_replay]: '重播他說話的語氣',
  [CARDS_ZH.A_baby]: '告訴他：十月要生小孩',
  [CARDS_ZH.B_cost]: '有小孩，保險變貴',
  [CARDS_ZH.DE_mar]: '三月：沒人事先被告知',
  [CARDS_ZH.DE_bill]: '只有我懂帳務系統',
  [CARDS_ZH.NX]: '一早先問他要談什麼；帶工作清單',
  [DEMO_COMMENTS_ZH.adler.text]: '他說什麼是他的課題；你怎麼回答是你的',
  [DEMO_COMMENTS_ZH.kierkegaard.text]: '不安讓你看見這份工作對你多重要',
  [DEMO_COMMENTS_ZH.seneca.text]: '就算他請你走，你的能力還在',
  [DEMO_COMMENTS_ZH.berg.text]: '上次難談的話怎麼過的？明天再做一部分',
  [DEMO_COMMENTS_ZH.frankl.text]: '他決定說什麼；你決定怎麼走進去',
  [DEMO_COMMENTS_ZH.rogers.text]: '一句話佔據了整個晚上',
  [DEMO_COMMENTS_ZH.beck.text]: '把「我是下一個」放在事實旁邊',
  [DEMO_COMMENTS_ZH.ellis.text]: '「今晚就要確定」換成願望',
  [DEMO_COMMENTS_ZH.montaigne.text]: '這場談話還沒發生',
  [DEMO_COMMENTS_ZH.zhuangzi.text]: '下一個，還是不可或缺？',
  [DEMO_COMMENTS_ZH.camus.text]: '明天未知；今晚仍是你的',
  [DEMO_COMMENTS_ZH.winnicott.text]: '「夠好」讓帳務一直運作',
  [DEMO_COMMENTS_ZH.cat.text]: '安娜走的時候，你留下來了',
}
