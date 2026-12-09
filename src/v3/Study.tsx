// The study around the map: the consent modal (first visit), the sharing badge's panel, and the history of earlier maps.
import { t } from './lang.ts'
import { useState } from 'react'
import { removeAll, type Consent } from './cloud.ts'
import { titleOf, type Entry } from './history.ts'

// First visit: a modal that cannot be dismissed; a nickname is needed for either choice (it also names their maps in the history).
export function ConsentModal({ done }: { done: (c: Consent) => void }) {
  const [name, setName] = useState('')
  const n = name.trim().slice(0, 40)
  return (
    <>
      <div className="tm-dim tm-dim-modal" />
      <div className="tm-keypanel tm-consent" role="dialog" aria-modal="true" aria-labelledby="tm-consent-h">
        <span className="tm-tag">{t("Research study", "研究參與")}</span>
        <h2 id="tm-consent-h">{t("Taking part in the Thought Map study", "參與「念頭地圖」研究")}</h2>
        <p>{t("This is a research prototype. If you agree, what you write here and the maps you build are sent to the research team (Tyler Lin and Nicole Lin) so we can study how the AI helps.", "這是一個研究原型。如果你同意，你在這裡寫的內容和建立的地圖會傳給研究團隊（Tyler Lin 和 Nicole Lin），讓我們研究 AI 如何提供幫助。")}</p>
        <h3 className="tm-consent-sub">{t("Before you start", "使用前須知")}</h3>
        <ul className="tm-keynotes tm-before">
          <li>{t("You'll talk with the AI about something that has been on your mind lately, then sort it into a map together. It takes about 15–20 minutes.", "你會跟 AI 聊一件最近卡在心裡的事，再一起整理成一張地圖，大約 15–20 分鐘。")}</li>
          <li>{t("Please pick something not too heavy: work, a relationship, a decision you haven't made yet.", "請選一件不太沉重的事，例如工作、人際，或一個還沒做的決定。")}</li>
          <li>{t("This is not counselling or therapy. If you are in crisis, call TelefonSeelsorge 0800 111 0 111 (Germany) or 1925 (Taiwan), both 24/7.", "這不是心理諮商或治療。如果你正處在危機中，請撥台灣安心專線 1925 或德國 TelefonSeelsorge 0800 111 0 111（都是 24 小時）。")}</li>
          <li>{t("You can stop at any time, without giving a reason.", "你可以隨時停止，不需要說明理由。")}</li>
        </ul>
        <h3 className="tm-consent-sub">{t("Your data", "你的資料")}</h3>
        <ul className="tm-keynotes">
          <li>{t("Use a nickname. It does not have to be your real name.", "請用暱稱，不必是你的真名。")}</li>
          <li>{t("Your AI key is never sent. Only the research team can read what is shared, with a password.", "你的 AI 金鑰永遠不會被傳送。分享的內容只有研究團隊能用密碼讀取。")}</li>
          <li>{t("You can stop sharing at any time from the label at the bottom left. Stopping deletes what was shared from this browser.", "你隨時可以從左下角的標籤停止分享。停止時，會刪除從這個瀏覽器分享出去的內容。")}</li>
          <li>{t("If you say no, everything still works and stays on this device only.", "如果你不同意，所有功能照常運作，內容只會留在這台裝置上。")}</li>
        </ul>
        <label className="tm-field">
          <span>{t("Your nickname", "你的暱稱")}</span>
          <input id="tm-nick" autoFocus autoComplete="off" maxLength={40} placeholder={t("e.g. Moonfish", "例如：月亮魚")} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && n && done({ name: n, share: true, sids: [] })} />
        </label>
        <span className="tm-actions">
          <button className="solid" disabled={!n} onClick={() => done({ name: n, share: true, sids: [] })}>
            {t("Agree and start", "同意並開始")}
          </button>
          <button disabled={!n} onClick={() => done({ name: n, share: false, sids: [] })}>
            {t("No thanks, keep it on this device", "不用了，只留在這台裝置上")}
          </button>
        </span>
        {!n && <p className="tm-soft">{t("Type a nickname to continue.", "輸入暱稱以繼續。")}</p>}
      </div>
    </>
  )
}

// the sharing label's panel: stop sharing (deletes what was uploaded) or start
export function SharePanel({ c, set, close }: { c: Consent; set: (c: Consent) => void; close: () => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const stop = async () => {
    setBusy(true)
    const ok = await removeAll(c.sids)
    setBusy(false)
    if (!ok) return setErr(t('Could not reach the study server. Nothing was deleted yet; please try again.', '連不上研究伺服器，還沒有刪除任何東西，請再試一次。'))
    set({ ...c, share: false, sids: [] })
    close()
  }
  return (
    <div className="tm-histpop" role="dialog" aria-label={t("Sharing with the study", "與研究分享")}>
      <span className="tm-tag">{c.share ? t(`Sharing as ${c.name}`, `以 ${c.name} 分享中`) : t('Not shared', '未分享')}</span>
      <p>{c.share ? t('Your maps are sent to the research team as you go.', '你的地圖會隨著你的進度傳給研究團隊。') : t('Your maps stay on this device only.', '你的地圖只留在這台裝置上。')}</p>
      {err && <p className="tm-err">{err}</p>}
      <span className="tm-actions">
        {c.share ? (
          <button disabled={busy} onClick={stop}>
            {busy ? t('Deleting…', '刪除中…') : t('Stop sharing and delete', '停止分享並刪除')}
          </button>
        ) : (
          <button className="solid" onClick={() => (set({ ...c, share: true }), close())}>
            {t("Start sharing", "開始分享")}
          </button>
        )}
        <button onClick={close}>{t("Close", "關閉")}</button>
      </span>
    </div>
  )
}

const day = (t: number) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
// earlier maps in this browser; clicking one opens it (the current map is filed in its place)
export function HistoryPanel({ list, pick, close }: { list: Entry[]; pick: (sid: string) => void; close: () => void }) {
  return (
    <div className="tm-histpop" role="dialog" aria-label={t("Earlier maps", "之前的地圖")}>
      <span className="tm-tag">{t("Earlier maps", "之前的地圖")}</span>
      {list.length ? (
        <ul className="tm-histlist">
          {list.map((e) => (
            <li key={e.state.sid ?? e.at}>
              <button onClick={() => e.state.sid && pick(e.state.sid)}>
                <b>{titleOf(e.state)}</b>
                <small>
                  {day(e.at)} · {e.state.msgs.filter((m) => m.role === 'ai').length}{t(' replies', ' 則回覆')}{e.state.phase === 'map' ? t(' · map', ' · 地圖') : ''}
                  {e.state.ended ? t(' · finished', ' · 已完成') : ''}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tm-soft">{t("No earlier maps yet. When you press “New map”, the one you were on is kept here.", "還沒有之前的地圖。按下「新地圖」時，原本那張會保存在這裡。")}</p>
      )}
      <span className="tm-actions">
        <button onClick={close}>{t("Close", "關閉")}</button>
      </span>
    </div>
  )
}
