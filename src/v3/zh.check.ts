// Chinese map (Nicole 2026-12-09): the checks on AI text understand Traditional Chinese. Run: node src/v3/zh.check.ts
import assert from 'node:assert/strict'
import { langFrom, wordCount } from './lang.ts'
import { problems, replyProblems, trimmed, ownWords } from './mapchecks.ts'
import { commentProblems, debateProblems, softDebate } from './side.ts'
import { softTalk, sumProblems, talkProblems } from './talk.ts'

// language: stored choice first, then the browser
assert.equal(langFrom('zh', 'en-US'), 'zh')
assert.equal(langFrom('en', 'zh-TW'), 'en')
assert.equal(langFrom(null, 'zh-TW'), 'zh')
assert.equal(langFrom(null, 'de-DE'), 'en')

// two Chinese characters count as one word; English unchanged
assert.equal(wordCount('one two three'), 3)
assert.equal(wordCount('明天要談談'), 3)
assert.equal(wordCount('他說 billing 只有我懂'), 4) // 他說 + billing + 只有我懂
assert.equal(wordCount('明天，要談。'), 2)

// full-width question marks count
assert.deepEqual(problems('你現在感覺怎麼樣？還好嗎？', { maxQ: 1 }), ['2 questions (max 1)'])
assert.deepEqual(problems('今晚還有什麼在你身邊？', { maxQ: 1 }), [])
// Chinese orders, judging, clinical labels, "this is common"
assert.ok(problems('你應該先休息。').some((p) => p.startsWith('strong advice')))
assert.ok(problems('你說得對，這只是猜測。').some((p) => p.startsWith('judges the person')))
assert.ok(problems('這聽起來像焦慮症。').some((p) => p.startsWith('clinical')))
assert.ok(problems('很多人都會這樣。', { noCommon: true }).some((p) => p.startsWith('says')))
assert.deepEqual(problems('明天的話是他的，你怎麼回答是你的。'), []) // a calm view passes
assert.deepEqual(problems('他應該不是那個意思。'), []) // 應該 = "probably": not an order

// the person's own words: one character at a time
assert.ok(ownWords('明天要談談', '老闆說明天要談談'))
assert.deepEqual(trimmed('明天要談談', '老闆說明天要談談'), [])
assert.ok(trimmed('我被開除了', '我可能會被開除').length) // adds words they did not say
assert.ok(trimmed('我會被開除', '我可能會被開除').some((p) => p.includes('可') || p.includes('能'))) // dropping "maybe" changes how sure it is
// naming options: up to two words = up to four characters
assert.deepEqual(replyProblems({ reply: '哪個比較接近：', options: ['害怕', '緊繃'] }), [])
assert.ok(replyProblems({ reply: '哪個比較接近？', options: ['害怕', '緊繃'] }).some((p) => p.includes('question mark')))

// a voice's comment in Chinese
const ok = { kind: 'DE' as const, text: '「我是下一個」是明天的事，今晚先說出口了。目前唯一確定的，是一場還沒開始的談話。今晚這個房間裡，有什麼是你摸得到的？', trap: '把對明天的猜測當成已經決定的事' }
assert.deepEqual(commentProblems(ok, 'montaigne'), [])
assert.ok(commentProblems({ ...ok, text: ok.text + '你應該先睡一覺。' }, 'montaigne').includes('advice word'))
assert.deepEqual(commentProblems({ ...ok, text: '你寫下「我必須完美」。這是一個很強的願望。今晚它摸起來像什麼？' }, 'ellis'), []) // their own words in 「」 are not an order
assert.ok(commentProblems({ ...ok, trap: '把對明天的猜測當成已經決定的事'.repeat(3) }, 'montaigne').includes('trap over 15 words'))

// talking with a voice in Chinese: a reply, and the conclusion (their words, agree, differ)
assert.deepEqual(talkProblems('決定確實在他手上。但你的地圖上寫著，他說只有你懂帳務系統。今晚可以先寫下什麼？', []), [])
assert.ok(talkProblems('你應該先睡一覺。', []).some((p) => !softTalk(p)))
const sum = { said: '是他決定的', agree: '你看到決定在他手上，這部分明天你控制不了。', differ: '他仰賴你對帳務的了解，所以你明天帶去的東西仍然重要。', kind: 'DE' as const }
assert.deepEqual(sumProblems(sum, ['可是我的工作保不保得住，是他決定的啊']), [])
assert.ok(sumProblems({ ...sum, said: '老闆決定一切' }, ['可是我的工作保不保得住，是他決定的啊']).length)
assert.ok(sumProblems({ ...sum, agree: '你說得對，決定在他手上。' }, ['是他決定的啊']).some((p) => p.startsWith('judges the person')))

// a debate in Chinese: giving in needs a reason
const deb = { point: '今晚該先準備清單，還是先面對最壞的情況？', kind: 'DE' as const, turns: [{ who: 'a' as const, text: '明天他說什麼是他的課題。他們今晚可以先寫下這段時間做了哪些事。' }, { who: 'b' as const, text: '有道理。' }], common: '你今晚可以準備，明天的談話也還不是判決。', a: '你的力氣最好花在整理你扛下的工作。', b: '你的平靜來自說出最壞的情況和剩下的東西。' }
assert.ok(debateProblems(deb).some((p) => p.includes('gives in')))
assert.ok(!debateProblems({ ...deb, turns: [deb.turns[0], { who: 'b', text: '有道理，因為你提到清單能讓他們安心。' }] }).some((p) => p.includes('gives in')))
assert.ok(debateProblems({ ...deb, a: '顯然你應該先做清單。' }).length)
assert.ok(softDebate('advice word in turn 2'))

console.log('zh checks pass')

// card size and zoomed-out text for Chinese
import { cardSize, widthOf } from './size.ts'
import { shortOf } from './zoomtext.ts'
assert.equal(widthOf('明天要談'), 8)
assert.equal(widthOf('abc'), 3)
assert.ok(cardSize('老闆今晚下班時經過我的桌子，說明天要談談', 'A', 'v3').h > cardSize('my boss said we need to talk', 'A', 'v3').h) // 20 characters wrap like ~40 letters
assert.equal(cardSize('我是下一個', 'B', 'v3').h, cardSize('我是下一個', 'B', 'v3').h) // the same twice (no global regex state)
assert.equal(shortOf('老闆今晚下班時經過我的桌子，說明天要談談'), '老闆今晚下班時經過我的桌子'.slice(0, 12) + '…')
assert.equal(shortOf('我是下一個'), '我是下一個')
assert.equal(shortOf('明天一早先問他要談什麼，並帶上這段時間我做了哪些事的清單。', 'NEXT'), '明天一早先問他要談什麼，並帶上這段時間我做了哪些事的清單')
console.log('zh size checks pass')

// labels, the guess at a card's kind, the faded words of a message
import { guessKind, segments } from './place.ts'
assert.equal(guessKind('我胸口整晚都很緊'), 'C')
assert.equal(guessKind('我覺得我是下一個'), 'B')
assert.equal(guessKind('老闆說明天要談談'), 'A')
assert.equal(segments('老闆說明天要談談', '明天要談談').filter((x) => x.keep).map((x) => x.s).join(''), '明天要談談')
console.log('zh place checks pass')

// the Chinese demo story: every card is a delete-only cut of its line; the scripted voices pass the same checks as the real AI
import { CARDS_ZH, CHAT_ZH, DEBATE_ZH, DEMO_COMMENTS_ZH, SCRIPT_ZH, SHORT_ZH, SUM_ZH, TALK_ON_ZH } from './demo.zh.ts'
import { CARDS as CARDS_EN, SCRIPT as SCRIPT_EN } from './demo.ts'
import { PROFILES } from './side.ts'
assert.equal(SCRIPT_ZH.length, SCRIPT_EN.length)
assert.deepEqual(Object.keys(CARDS_ZH).sort(), CARDS_EN.map((c) => c.key).sort())
for (const c of CARDS_EN) assert.deepEqual(trimmed(CARDS_ZH[c.key], SCRIPT_ZH[c.step].p), [], c.key)
SCRIPT_ZH.forEach((s, i) => assert.deepEqual(problems(s.ai, { maxQ: s.options ? 0 : 1 }), [], `script ${i}`))
for (const p of PROFILES) assert.deepEqual(commentProblems(DEMO_COMMENTS_ZH[p], p), [], p)
for (const text of [...CHAT_ZH.map((x) => x.ai), TALK_ON_ZH]) assert.deepEqual(talkProblems(text, []), [], text)
assert.deepEqual(sumProblems({ ...SUM_ZH, said: CHAT_ZH[0].you }, CHAT_ZH.map((x) => x.you)), [])
assert.deepEqual(debateProblems(DEBATE_ZH).filter((p) => !softDebate(p)), [])
for (const [full, short] of Object.entries(SHORT_ZH)) assert.ok([...short].length < [...full].length, short)
console.log('zh demo checks pass')

// offline suggestions read Chinese cues too
import { rankByWords } from './side.ts'
assert.deepEqual(rankByWords('我是下一個').slice(0, 2).sort(), ['beck', 'seneca']) // as in English: 'next' is a cue for both
assert.ok(rankByWords('我必須完美').includes('ellis'))
console.log('zh rank checks pass')

// the AI slipping back into English inside a Chinese answer (real-AI test, 2026-12-09)
assert.ok(problems('You see that 明天的決定在他手上。').some((p) => p.startsWith('mixes English')))
assert.deepEqual(problems('打給 TelefonSeelsorge 或 1925。'), []) // one English name is fine
assert.deepEqual(problems('You see that the decision is his.'), []) // English stays English
console.log('zh mix checks pass')
