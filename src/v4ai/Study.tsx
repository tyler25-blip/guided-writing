// The windows of the user test: consent (first visit), the AI key, and the sharing label's panel.
// The design system has no such windows yet; they reuse the look of the "who to swap with" window (.v4-swap) and its buttons.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Consent } from '../v3/cloud.ts'
import { setLang, t, ZH } from '../v3/lang.ts'
import { cleanKey, getKey, setKey, tryKey } from './link.ts'
import { startSharing, stopSharing } from './study.ts'

// must = it cannot be closed without an answer
function Window({ label, must, close, children }: { label: string; must?: boolean; close?: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = box.current!
    if (!el.open) el.showModal()
    ;(el.querySelector('input') ?? el).focus({ preventScroll: true }) // a long window still opens at its top
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={box}
      className="ai-window"
      aria-label={label}
      onCancel={(e) => (e.preventDefault(), must || close?.())}
      onKeyDown={(e) => e.key === 'Escape' && (e.preventDefault(), must || close?.())}
      onClick={(e) => e.target === e.currentTarget && !must && close?.()}
    >
      <div>{children}</div>
    </dialog>
  )
}

// a nickname is needed for either choice, as in v3
export function ConsentWindow({ done }: { done: (c: Consent) => void }) {
  const [name, setName] = useState('')
  const n = name.trim().slice(0, 40)
  const go = (share: boolean) => n && done({ name: n, share, sids: [] })
  return (
    <Window label={t('Taking part in the Thought Map study', '參與「念頭地圖」研究')} must>
      <header>
        <h2>{t('Taking part in the Thought Map study', '參與「念頭地圖」研究')}</h2>
        {/* the button at the top right is out of reach while this window is open */}
        <button className="v4-chip" onClick={() => setLang(ZH ? 'en' : 'zh')} aria-label={t('Language: English. Switch to Chinese', '語言：中文。切換成英文')}>
          {ZH ? <><b>中</b> / EN</> : <>中 / <b>EN</b></>}
        </button>
      </header>
      <p>{t('This is a research prototype. If you agree, the following is sent to the research team (Tyler Lin and Nicole Lin) so we can study how the AI helps:', '這是一個研究原型。如果你同意，下面這些內容會傳給研究團隊（Tyler Lin 和 Nicole Lin），讓我們研究 AI 如何提供幫助：')}</p>
      <ul>
        <li>{t('What you write here and the AI’s replies, including your chats with the characters.', '你在這裡寫的內容和 AI 的回覆，包括你和角色的聊天。')}</li>
        <li>{t('The map you build.', '你建立的地圖。')}</li>
        <li>{t('A summary of what the AI considered before each reply.', 'AI 每次回覆前的想法摘要。')}</li>
        <li>{t('What you pressed, and when.', '你按了什麼、什麼時候按的。')}</li>
      </ul>
      <h3>{t('Before you start', '使用前須知')}</h3>
      <ul>
        <li>{t("You'll talk with the AI about something that has been on your mind lately, and build a map of it together. It takes about 15–20 minutes.", '你會跟 AI 聊一件最近放在心上的事，邊聊邊整理成一張地圖，大約 15–20 分鐘。')}</li>
        <li>{t("Please pick something not too heavy: work, a relationship, a decision you haven't made yet.", '請選一件不太沉重的事，例如工作、人際，或一個還沒做的決定。')}</li>
        <li>{t('This is not counselling or therapy. If you are in crisis, call TelefonSeelsorge 0800 111 0 111 (Germany) or 1925 (Taiwan), both 24/7.', '這不是心理諮商或治療。如果你正處在危機中，請撥台灣安心專線 1925 或德國 TelefonSeelsorge 0800 111 0 111（都是 24 小時）。')}</li>
        <li>{t('You can stop at any time, without giving a reason.', '你可以隨時停止，不需要說明理由。')}</li>
      </ul>
      <h3>{t('Your data', '你的資料')}</h3>
      <ul>
        <li>{t('Use a nickname. It does not have to be your real name.', '請用暱稱，不必是你的真名。')}</li>
        <li>{t('Your AI key is never sent to us. Only the research team can read what is shared, with a password.', '你的 AI 金鑰不會傳給我們。分享的內容只有研究團隊能用密碼讀取。')}</li>
        <li>{t('The AI also keeps notes about you on this device, so it can pick up where you left off. They are not shared, and you can clear them any time.', 'AI 也會在這台裝置上記下你聊過的重點，下次能接著聊。這份紀錄不會分享出去，你隨時可以清除。')}</li>
        <li>{t('You can stop sharing at any time from the label at the top right. Stopping deletes what was shared from this browser.', '你隨時可以從右上角的標籤停止分享。停止時，會刪除從這個瀏覽器分享出去的內容。')}</li>
        <li>{t('If you say no, everything still works and nothing is sent to the research team.', '如果你不同意，所有功能照常運作，內容不會傳給研究團隊。')}</li>
      </ul>
      <label>
        <span>{t('Your nickname', '你的暱稱')}</span>
        <input autoComplete="off" maxLength={40} placeholder={t('e.g. Moonfish', '例如：月亮魚')} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && go(true)} />
      </label>
      <div className="v4-acts">
        <button className="v4-btn" disabled={!n} onClick={() => go(true)}>{t('Agree and start', '同意並開始')}</button>
        <button className="v4-btn is-line" disabled={!n} onClick={() => go(false)}>{t("No thanks, don't share", '不用了，不要分享')}</button>
      </div>
    </Window>
  )
}

export function KeyWindow({ done, close }: { done: (has: boolean) => void; close: () => void }) {
  const [v, setV] = useState('')
  const [has, setHas] = useState(!!getKey())
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const k = cleanKey(v)
  const save = async () => {
    if (!k || busy) return
    setBusy(true)
    setErr('')
    const r = await tryKey(k)
    setBusy(false)
    if (r === 'wrong') return setErr(t('Anthropic does not accept this key. Please check that you copied all of it.', 'Anthropic 不接受這把金鑰。請檢查是不是整把都有複製到。'))
    if (r === 'offline') return setErr(t('Could not reach Anthropic to check the key. Please check your connection and try again.', '連不到 Anthropic，無法檢查金鑰。請確認網路後再試一次。'))
    setKey(k)
    done(true)
    close()
  }
  return (
    <Window label={t('Your AI key', '你的 AI 金鑰')} close={close}>
      <h2>{t('Your AI key', '你的 AI 金鑰')}</h2>
      <p>{has ? t('Your key is saved in this browser. Paste another one to replace it.', '你的金鑰已存在這個瀏覽器。要換一把，就貼上新的。') : t('The AI needs your own Anthropic API key before it can answer.', 'AI 需要你自己的 Anthropic API 金鑰才能回覆。')}</p>
      <label>
        <span>{t('Anthropic API key', 'Anthropic API 金鑰')}</span>
        <input type="password" autoComplete="off" spellCheck={false} placeholder="sk-ant-…" value={v} onChange={(e) => (setV(e.target.value), setErr(''))} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      {err && <p className="ai-warn" role="alert">{err}</p>}
      <ul>
        <li>{t('The key stays in this browser and is sent only to Anthropic, together with your conversation. The research team never sees it.', '金鑰只存在這個瀏覽器，只會和你的對話一起傳給 Anthropic。研究團隊看不到。')}</li>
        <li>{t('Use a key with a monthly spending limit. On a shared computer, press “Forget my key” when you are done.', '請使用設有每月消費上限的金鑰。在共用電腦上，用完請按「刪除我的金鑰」。')}</li>
        <li>{t('Get a key at console.anthropic.com → API keys.', '到 console.anthropic.com → API keys 取得金鑰。')}</li>
      </ul>
      <div className="v4-acts">
        <button className="v4-btn" disabled={!k || busy} onClick={save}>{busy ? t('Checking…', '檢查中…') : t('Save key', '儲存金鑰')}</button>
        {has && <button className="v4-btn is-line" onClick={() => (setKey(''), setHas(false), done(false))}>{t('Forget my key', '刪除我的金鑰')}</button>}
        <button className="v4-btn is-ghost" onClick={close}>{t('Close', '關閉')}</button>
      </div>
    </Window>
  )
}

// stop or start sharing, and clear what the AI remembers (its own screen still has to be designed)
export function ShareWindow({ c, set, notes, forget, close }: { c: Consent; set: (c: Consent) => void; notes: number; forget: () => void; close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const stop = async () => {
    setBusy(true)
    const ok = await stopSharing(c.sids)
    setBusy(false)
    if (!ok) return setErr(t('Could not reach the study server. Not everything was deleted; please try again.', '連不上研究伺服器，還沒有全部刪除，請再試一次。'))
    set({ ...c, share: false, sids: [] })
    close()
  }
  return (
    <Window label={t('Sharing with the study', '與研究分享')} close={close}>
      <h2>{c.share ? t(`Sharing as ${c.name}`, `以「${c.name}」分享中`) : t('Not shared', '未分享')}</h2>
      <p>{c.share ? t('Your chats and maps are sent to the research team as you go.', '你的對話和地圖會隨著進度傳給研究團隊。') : t('Nothing is sent to the research team. If you start sharing, this map and what you already wrote on it are sent too.', '沒有任何內容傳給研究團隊。開始分享後，這張地圖和你已經寫的內容也會一起傳過去。')}</p>
      {err && <p className="ai-warn" role="alert">{err}</p>}
      <div className="v4-acts">
        {c.share ? (
          <button className="v4-btn is-line" disabled={busy} onClick={stop}>{busy ? t('Deleting…', '刪除中…') : t('Stop sharing and delete', '停止分享並刪除')}</button>
        ) : (
          <button className="v4-btn" onClick={() => (startSharing(), set({ ...c, share: true }), close())}>{t('Start sharing', '開始分享')}</button>
        )}
      </div>
      <h3>{t('What the AI remembers', 'AI 記得的事')}</h3>
      <p>{notes ? t(`${notes} notes about what you talked about, on this device only. They are never shared.`, `關於你聊過的事，共 ${notes} 條，只存在這台裝置上，不會分享出去。`) : t('Nothing yet.', '目前沒有。')}</p>
      <div className="v4-acts">
        <button className="v4-btn is-line" disabled={!notes} onClick={forget}>{t('Clear it', '清除')}</button>
        <button className="v4-btn is-ghost" onClick={close}>{t('Close', '關閉')}</button>
      </div>
    </Window>
  )
}
