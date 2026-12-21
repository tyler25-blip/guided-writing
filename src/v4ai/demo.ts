// /v4/ai?demo: plays the user from the opening to a card made with a character, on the real AI.
// The person's lines come from /api/v4/demo-user (a small model playing the layoff story); every click goes through the real buttons.
import { LANG, t } from '../v3/lang.ts'
import { friendIntro, KIND_NAME, type Card } from '../../sandbox/brain-v4.ts'

type Said = { who: 'ai' | 'you'; text: string; card?: { kind: keyof typeof KIND_NAME; text: string; state: string; focus?: boolean }; loop?: { state: string }; suggest?: string; dbg?: { error?: string; refusal?: string | null } }
export type DemoState = { main: Said[]; cards: Card[]; friends: string[]; chats: Record<string, Said[]>; crisis: boolean }
export type Demo = {
  state: () => DemoState
  busy: () => boolean // an AI is answering, or the 整理 AI has not read the last reply yet
  paused: () => boolean
  gone: () => boolean // the page closed or the demo was stopped
  say: (chat: string, text: string) => void // puts text in that chat's input box
  pick: (card: Card) => void // a click on a map card in a character's chat
  name: (id: string) => string
  status: (text: string) => void
  cost: (usd: number) => void
}

export const DONE = t('Demo done', '示範結束')
export const STOPPED = t('Demo stopped: ', '示範停了：')
const FALLBACK = 'third' // if the main AI has not suggested anyone by then, the demo picks this character from the invite page
const MAX_MAIN = 12
const MORE = ['是不是我能力真的不夠', '要是真的被裁，我這個年紀很難再找到工作']
const MAX_FRIEND = 5
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

class Stopped extends Error {}

// true when it got to the end
export async function runDemo(d: Demo): Promise<boolean> {
  const wait = async (ms: number) => {
    for (let t = 0; t < ms || d.paused(); t += 100) {
      if (d.gone()) throw new Stopped()
      await sleep(100)
    }
  }
  const idle = async () => {
    await wait(300)
    while (d.busy() || d.paused()) await wait(150)
    if (DEMO_MODE !== 'play') await wait(900) // time to read; in playback the user clicks when ready
  }
  const find = async (sel: string) => {
    for (let t = 0; t < 10000; t += 150) {
      const el = document.querySelector<HTMLElement>(sel)
      if (el && !(el as HTMLButtonElement).disabled) return el
      await wait(150)
    }
    throw new Error(`示範找不到 ${sel}`)
  }
  // shows where the click goes, then clicks the real button
  const tap = async (sel: string, then = 700) => {
    const el = await find(sel)
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    el.classList.add('ai-demo-tap')
    await wait(900)
    el.classList.remove('ai-demo-tap')
    el.click()
    await wait(then)
  }
  // when playing back: marks the button and waits for the user's own click (or, for 送出, Enter); done = the step has happened
  const press = async (sel: string, then = 700, done?: () => boolean) => {
    if (DEMO_MODE !== 'play') return tap(sel, then)
    if (done?.()) return // already happened (a quick double click)
    const el = await find(sel)
    el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    el.classList.add('ai-demo-wait')
    let clicked = false
    const hit = (e: Event) => el.contains(e.target as Node) && (clicked = true)
    document.addEventListener('click', hit, true)
    try {
      while (!clicked && !done?.()) await wait(100)
    } finally {
      document.removeEventListener('click', hit, true)
      el.classList.remove('ai-demo-wait')
    }
    await wait(200) // playback: just long enough for the screen to update
  }
  const type = async (chat: string, text: string) => {
    d.say(chat, text) // all at once, no typing effect
    await wait(300)
    await press('.v4-send', 300, () => !document.querySelector<HTMLTextAreaElement>('.v4-composer textarea')?.value)
  }
  const line = async (talk: Said[], goal: string, withWhom: string) => {
    const r = await fetch('/api/v4/demo-user', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ lang: LANG, talk: talk.filter((m) => !m.dbg?.error && !m.dbg?.refusal).map((m) => ({ who: m.who, text: m.card ? `${m.text}\n（提出一張卡片：${KIND_NAME[m.card.kind]}「${m.card.text}」）` : m.text })), goal, with: withWhom }),
    })
    const res = await r.json()
    if (!r.ok || !res.text) throw new Error(res.error ?? '示範的使用者沒有說話')
    d.cost(res.cost ?? 0)
    return res.text as string
  }
  const LAST = '.v4-msgs .v4-msg:last-child'

  try {
    // 1. talk with the main AI until it suggests a character (or the demo stops waiting)
    d.status(t('Demo · talking with Thought Map', '示範中 · 和念頭地圖聊'))
    if (DEMO_MODE !== 'play') await wait(2500) // the opening; playback starts at once
    let first = DEMO_MODE === 'play'
    let said = 0
    let asked = -1 // when the person asked for another angle
    let suggested = ''
    for (;;) {
      if (first) first = false
      else await idle()
      const s = d.state()
      if (s.crisis) throw new Error('示範停在安全回覆')
      const last = s.main.at(-1)!
      if (last.who === 'ai' && last.card?.state === 'open') {
        await press(`${LAST} .ai-proposal .v4-btn:not(.is-line)`)
        continue
      }
      if (last.who === 'ai' && last.loop?.state === 'open') {
        await press(`${LAST} .ai-proposal.is-loop .v4-btn:not(.is-line)`)
        continue
      }
      if (last.who === 'ai' && last.suggest) {
        suggested = last.suggest
        break
      }
      // the person has more than one thought: only the one the AI asked them to look at counts
      const focus = s.cards.some((c) => c.focus)
      const since = focus ? s.main.length - s.main.findLastIndex((m) => m.card?.focus && m.card.state === 'yes') : 0
      // asked for another angle and still no suggestion two lines later: the demo goes to the invite page itself
      if (said >= MAX_MAIN || (asked >= 0 && said - asked > 2)) break
      // the person carries two more thoughts (sandbox/demo.ts): one comes out in the third line, one in the fourth
      const more = MORE[said - 2]
      const ask = !more && focus && since > 2 && asked < 0
      if (ask) asked = said
      const goal = more ? `回答它剛剛問的，並在同一段話裡自然說出你心裡另一個念頭：「${more}」。` : !focus ? '回答它剛剛問的，慢慢把事情說出來。' : ask ? '先用幾個字回答它剛剛問的，再主動問它一句：「有沒有誰可以陪我從別的角度看這個念頭？」用你自己的口氣說。' : '回答它剛剛問的。'
      await type('main', await line(s.main, goal, '念頭地圖'))
      said++
    }

    // 2. meet the character: through the main AI's suggestion, or from the invite page
    const who = suggested || FALLBACK
    d.status(t(`Demo · inviting ${d.name(who)}`, `示範中 · 邀請 ${d.name(who)}`))
    if (suggested) await press(`${LAST} .v4-meet`, 1200)
    else {
      await press(`.v4-rail .v4-nav[aria-label="${t('Invite', '邀請')}"]`, 1500)
      await press(`.v4-mini[data-person="${who}"]`, 1200)
    }
    if (!d.state().friends.includes(who)) await press('.v4-person footer .v4-btn', 1200, () => d.state().friends.includes(who)) // 加為好友
    await press('.v4-person footer .v4-btn', 1500, () => !document.querySelector('.v4-person')) // 去聊天

    // 3. talk with the character about the thought on the map, until a card they suggested is on it
    d.status(t(`Demo · talking with ${d.name(who)}`, `示範中 · 和 ${d.name(who)} 聊`))
    const card = d.state().cards.find((c) => c.focus) ?? d.state().cards.findLast((c) => c.kind === 'thought') ?? d.state().cards.at(-1)
    // the card is attached for the user too (they missed it on the map): the next thing to press is 送出
    if (card) {
      const el = document.querySelector<HTMLElement>(`.ai-card[data-card="${card.id}"]`)
      el?.classList.add('ai-demo-tap')
      await wait(1100)
      el?.classList.remove('ai-demo-tap')
      d.pick(card)
      await wait(600)
    }
    const start = d.state().cards.length
    for (let n = 0; n < MAX_FRIEND; n++) {
      const chat = d.state().chats[who] ?? []
      const goal =
        n === 0
          ? `你剛點了地圖上「${card?.text ?? '下一個就是我'}」這張卡片，要開口問它。對方看得到地圖，不用重講事情。用你自己的口氣問一句：「你怎麼看這個念頭？」`
          : '回答它剛剛問的。它請你試的方法，你願意試試看，試了之後有一點點不一樣。'
      await type(who, await line([{ who: 'ai', text: friendIntro(who, d.name(who), true, LANG) }, ...chat], goal, d.name(who)))
      await idle()
      const last = (d.state().chats[who] ?? []).at(-1)
      if (last?.who === 'ai' && last.card?.state === 'open') {
        await press(`${LAST} .ai-proposal .v4-btn:not(.is-line)`)
        await idle()
        if (d.state().cards.length > start) break
      }
    }
    d.status(d.state().cards.length > start ? DONE : `${DONE} · ${t('no card from the character this time', '這次角色沒有提出卡片')}`)
    return true
  } catch (e) {
    if (e instanceof Stopped) return false
    console.warn('示範:', e)
    d.status(`${STOPPED}${(e as Error).message}`)
    return false
  }
}

// ?demo=record runs the demo on the real AI and saves every answer (public/v4/demo-run.json, through the sandbox server).
// ?demo plays that run back: the same answers in the same order, so the demo is the same every time and needs no server or key.
// /v4/demo: its own address for showing the demo (Nicole 2026-12-21), apart from the page people use; it always plays the English run
export const DEMO_PAGE = /\/v4\/demo\/?$/.test(globalThis.location?.pathname ?? '')
export const DEMO_MODE: 'record' | 'play' | null = (() => {
  const q = new URLSearchParams(globalThis.location?.search)
  return DEMO_PAGE ? 'play' : q.get('demo') === 'record' ? 'record' : q.has('demo') ? 'play' : null
})()
export type Call = { url: string; status: number; ms: number; body: unknown }
export type Run = { recorded: string; lang?: string; calls: Call[] }
const API = (input: RequestInfo | URL) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const path = new URL(url, location.href).pathname
  return path.startsWith('/api/v4/') && path !== '/api/v4/health' ? path : null
}

export function recordCalls() {
  const calls: Call[] = []
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const path = API(input)
    if (!path) return real(input, init)
    const t = Date.now()
    const r = await real(input, init)
    calls.push({ url: path, status: r.status, ms: Date.now() - t, body: await r.clone().json().catch(() => null) })
    return r
  }
  return async () => {
    const r = await real('/api/v4/demo-save', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ recorded: new Date().toISOString(), lang: LANG, calls } satisfies Run) })
    if (!r.ok) throw new Error('存不了錄好的示範')
  }
}

// each endpoint answers from its own queue, in the order it was asked; an aborted call does not use up an answer
export function playCalls(run: Run) {
  const queues = new Map<string, Call[]>()
  for (const c of run.calls) queues.set(c.url, [...(queues.get(c.url) ?? []), c])
  const real = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const path = API(input)
    if (!path) return real(input, init)
    // recorded answers come at once: nothing is waiting on an AI
    const wait = 0
    await new Promise<void>((done, fail) => {
      const t = setTimeout(done, wait)
      init?.signal?.addEventListener('abort', () => (clearTimeout(t), fail(new DOMException('aborted', 'AbortError'))))
    })
    const c = queues.get(path)?.shift()
    if (!c) return new Response(JSON.stringify({ error: '錄好的示範到這裡沒有了' }), { status: 500 })
    return new Response(JSON.stringify(c.body), { status: c.status, headers: { 'content-type': 'application/json' } })
  }
}
