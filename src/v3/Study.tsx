// The study around the map: the consent modal (first visit), the sharing badge's panel, and the history of earlier maps.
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
        <span className="tm-tag">Research study</span>
        <h2 id="tm-consent-h">Taking part in the Thought Map study</h2>
        <p>This is a research prototype. If you agree, what you write here and the maps you build are sent to the research team (Tyler Lin and Nicole Lin) so we can study how the AI helps.</p>
        <ul className="tm-keynotes">
          <li>Use a nickname. It does not have to be your real name.</li>
          <li>Your AI key is never sent. Only the research team can read what is shared, with a password.</li>
          <li>You can stop sharing at any time from the label at the bottom left. Stopping deletes what was shared from this browser.</li>
          <li>If you say no, everything still works and stays on this device only.</li>
        </ul>
        <label className="tm-field">
          <span>Your nickname</span>
          <input id="tm-nick" autoFocus autoComplete="off" maxLength={40} placeholder="e.g. Moonfish" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && n && done({ name: n, share: true, sids: [] })} />
        </label>
        <span className="tm-actions">
          <button className="solid" disabled={!n} onClick={() => done({ name: n, share: true, sids: [] })}>
            Agree and start
          </button>
          <button disabled={!n} onClick={() => done({ name: n, share: false, sids: [] })}>
            No thanks, keep it on this device
          </button>
        </span>
        {!n && <p className="tm-soft">Type a nickname to continue.</p>}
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
    if (!ok) return setErr('Could not reach the study server. Nothing was deleted yet; please try again.')
    set({ ...c, share: false, sids: [] })
    close()
  }
  return (
    <div className="tm-histpop" role="dialog" aria-label="Sharing with the study">
      <span className="tm-tag">{c.share ? `Sharing as ${c.name}` : 'Not shared'}</span>
      <p>{c.share ? 'Your maps are sent to the research team as you go.' : 'Your maps stay on this device only.'}</p>
      {err && <p className="tm-err">{err}</p>}
      <span className="tm-actions">
        {c.share ? (
          <button disabled={busy} onClick={stop}>
            {busy ? 'Deleting…' : 'Stop sharing and delete'}
          </button>
        ) : (
          <button className="solid" onClick={() => (set({ ...c, share: true }), close())}>
            Start sharing
          </button>
        )}
        <button onClick={close}>Close</button>
      </span>
    </div>
  )
}

const day = (t: number) => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
// earlier maps in this browser; clicking one opens it (the current map is filed in its place)
export function HistoryPanel({ list, pick, close }: { list: Entry[]; pick: (sid: string) => void; close: () => void }) {
  return (
    <div className="tm-histpop" role="dialog" aria-label="Earlier maps">
      <span className="tm-tag">Earlier maps</span>
      {list.length ? (
        <ul className="tm-histlist">
          {list.map((e) => (
            <li key={e.state.sid ?? e.at}>
              <button onClick={() => e.state.sid && pick(e.state.sid)}>
                <b>{titleOf(e.state)}</b>
                <small>
                  {day(e.at)} · {e.state.msgs.filter((m) => m.role === 'ai').length} replies{e.state.phase === 'map' ? ' · map' : ''}
                  {e.state.ended ? ' · finished' : ''}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tm-soft">No earlier maps yet. When you press “New map”, the one you were on is kept here.</p>
      )}
      <span className="tm-actions">
        <button onClick={close}>Close</button>
      </span>
    </div>
  )
}
