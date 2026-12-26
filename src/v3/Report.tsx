// The AI report (/v3/report), for researchers and designers: round by round, what the AI heard in the person's words,
// why it asked what it asked, its guess at the core, and when and why it offered the map; then how the chat became cards.
// Sources: the v3 map saved in this browser (live) and any exported JSON files. Each source is { id, label, state },
// so a later cloud source (sessions uploaded by participants) only adds entries to the picker.
import { useEffect, useState } from 'react'
import { KEY, type Log, type Msg, type State } from './MapApp.tsx'
import { CLOUD, getCloud, listCloud, V4_ID, type CloudRow } from './cloud.ts'
import { cardsLog, offeredAt, rounds, type Round } from './report.ts'
import { partsOf, type Act } from './acts.ts'
import './report.css'

type Source = { id: string; label: string; state: State | null; cloud?: CloudRow }
const PW = 'thought-map-v3-research-pw' // sessionStorage only: gone when the tab closes
const KIND: Record<string, string> = { A: 'What happened', B: 'Thought', C: 'Felt', DE: 'Another way', NEXT: 'Next step' }
const isV3 = (r: CloudRow) => !r.id.startsWith(V4_ID) // v4 maps have their own report (/v4/report)
const HAVE = ['A', 'B', 'C', 'DE'] as const
const STUCK: Record<string, string> = {
  unclear: 'can’t tell what it is',
  deciding: 'stuck between options',
  starting: 'can’t begin',
  replaying: 'an event keeps replaying',
  'what-if': 'fear of something not yet happened',
  other: 'other',
}
const readLive = (): State | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    return null
  }
}
const when = (s: State | null) => {
  const t = s?.log?.[0]?.at ?? s?.cards?.find((c) => c.t)?.t
  return t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
}

export default function Report() {
  const [live, setLive] = useState<State | null>(readLive)
  const [files, setFiles] = useState<Source[]>([])
  const [pick, setPick] = useState('live')
  // the study cloud: every participant who agreed, listed after the researcher password
  const [pw, setPw] = useState(() => sessionStorage.getItem(PW) ?? '')
  const [rows, setRows] = useState<CloudRow[] | null>(null)
  const [cloudMsg, setCloudMsg] = useState('')
  const [loaded, setLoaded] = useState<Record<string, State>>({})
  const [stamp, setStamp] = useState<Record<string, number>>({}) // the `updated` time of each loaded cloud map
  const connect = async (p = pw) => {
    setCloudMsg('Connecting…')
    const r = await listCloud(p)
    if (r === 'password') return (setRows(null), setCloudMsg('Wrong password.'))
    if (r === 'offline') return (setRows(null), setCloudMsg(CLOUD ? 'Could not reach the study server.' : 'No study server is set up yet.'))
    sessionStorage.setItem(PW, p)
    const mine = r.filter(isV3)
    setRows(mine)
    setCloudMsg(`${mine.length} shared ${mine.length === 1 ? 'map' : 'maps'} · live, checks every 5 s`)
  }
  useEffect(() => {
    if (sessionStorage.getItem(PW)) void connect(sessionStorage.getItem(PW)!)
  }, [])
  const connected = rows !== null
  // live: once connected, the list is fetched again every 5 s; the map on screen reloads whenever its participant's browser uploads a change
  useEffect(() => {
    if (!connected) return
    const t = setInterval(() => void listCloud(pw).then((r) => Array.isArray(r) && setRows(r.filter(isV3))), 5000)
    return () => clearInterval(t)
  }, [connected, pw])
  useEffect(() => {
    const row = rows?.find((r) => `cloud-${r.id}` === pick)
    if (!row || (stamp[pick] ?? 0) >= row.updated) return
    void getCloud(pw, row.id).then((st) => (st ? (setLoaded((p) => ({ ...p, [pick]: st })), setStamp((p) => ({ ...p, [pick]: row.updated }))) : setCloudMsg('Could not load that map.')))
  }, [rows, pick])
  const choose = (x: Source) => setPick(x.id)
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === KEY && setLive(readLive())
    addEventListener('storage', on)
    return () => removeEventListener('storage', on)
  }, [])
  const cloudSources: Source[] = (rows ?? []).map((r) => ({ id: `cloud-${r.id}`, label: `${r.name} · ${new Date(r.updated).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`, state: loaded[`cloud-${r.id}`] ?? null, cloud: r }))
  const sources: Source[] = [{ id: 'live', label: 'This browser (live)', state: live }, ...files, ...cloudSources]
  const cur = sources.find((x) => x.id === pick) ?? sources[0]
  const openFiles = async (list: FileList | null) => {
    const added: Source[] = []
    for (const f of Array.from(list ?? [])) {
      try {
        const st = JSON.parse(await f.text()) as State
        if (!Array.isArray(st?.msgs)) throw new Error('no msgs')
        added.push({ id: `${f.name}-${f.lastModified}`, label: f.name.replace(/\.json$/, ''), state: st })
      } catch {
        alert(`${f.name} is not a v3 thought-map export.`)
      }
    }
    if (!added.length) return
    setFiles((p) => [...p.filter((x) => !added.some((a) => a.id === x.id)), ...added])
    setPick(added[0].id)
  }
  const save = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(cur.state, null, 2)], { type: 'application/json' }))
    a.download = `thought-map-v3-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`
    a.click()
  }

  return (
    <div className="rp">
      <header className="rp-bar">
        <span className="rp-title">Thought map v3 · AI report</span>
        <span className="rp-note">For researchers and designers. Nothing here is shown to the person.</span>
        <span className="rp-actions">
          <label className="rp-btn">
            Open JSON…
            <input type="file" accept="application/json,.json" multiple hidden onChange={(e) => (void openFiles(e.target.files), (e.target.value = ''))} />
          </label>
          <button disabled={!cur.state} onClick={save}>
            Export JSON
          </button>
        </span>
      </header>
      <div className="rp-body">
        <nav className="rp-list" aria-label="Sessions">
          <form className="rp-cloud" onSubmit={(e) => (e.preventDefault(), void connect())}>
            <span className="rp-tag">Study participants</span>
            <input type="password" autoComplete="current-password" placeholder="Researcher password" aria-label="Researcher password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button disabled={!pw}>{rows ? 'Refresh' : 'Connect'}</button>
            {cloudMsg && <small>{cloudMsg}</small>}
          </form>
          <span className="rp-tag">Sessions</span>
          {sources.map((x) => (
            <button key={x.id} className={x.id === cur.id ? 'on' : ''} aria-current={x.id === cur.id} onClick={() => choose(x)}>
              <b>{x.label}</b>
              <small>
                {x.cloud && !x.state ? 'shared map · click to load' : x.state ? `${rounds(x.state).length} rounds${x.state.demo ? ' · demo' : ''}${when(x.state) ? ` · ${when(x.state)}` : ''}` : 'nothing saved yet'}
              </small>
            </button>
          ))}
        </nav>
        <main className="rp-main">{cur.state ? <Session s={cur.state} /> : cur.cloud ? <p className="rp-empty">Loading {cur.cloud.name}’s map…</p> : <p className="rp-empty">No v3 chat saved in this browser yet. Open /v3 (or /v3?demo), talk for a few turns, and this page fills in as you go.</p>}</main>
      </div>
    </div>
  )
}

function Session({ s }: { s: State }) {
  const r = rounds(s)
  const off = offeredAt(r)
  const cut = cardsLog(s)
  const comments = (s.log ?? []).filter((l): l is Extract<Log, { t: 'comment' }> => l.t === 'comment')
  const talks = (s.log ?? []).filter((l): l is Extract<Log, { t: 'talk' }> => l.t === 'talk')
  // was the conclusion kept? its card holds the same conversation (the voice's comment comes first)
  const ending = (k: Extract<Log, { t: 'talk' }>) => {
    if (k.end !== 'conclusion') return k.end === 'closed' ? 'closed without summing up' : 'still open'
    const c = s.cards.find((x) => x.side?.synth?.with === 'you' && x.side.on === k.voice && x.side.synth.turns.length === k.turns.length + 1)
    return `summed up, ${!c ? 'conclusion discarded or replaced' : c.side!.draft ? 'conclusion still a draft' : 'conclusion kept'}`
  }
  if (!r.length) return <p className="rp-empty">The chat has no AI reply yet.</p>
  return (
    <>
      <section className="rp-top" aria-label="When it offered the map">
        <span className="rp-tag">Enough to spread it out?</span>
        {off ? (
          <p>
            Offered the map in <a href={`#r${off.n}`}>round {off.n}</a>
            {off.notes ? (
              <>
                , with {HAVE.filter((k) => off.notes!.have?.[k]).map((k) => KIND[k].toLowerCase()).join(', ') || 'nothing tagged'} in.
                {off.notes.asked_because && <> Its reason: “{off.notes.asked_because}”</>}
              </>
            ) : (
              ' (a program reply: no AI notes).'
            )}
            {off.declined && ' They chose to keep talking.'}
          </p>
        ) : (
          <p>Not offered yet.</p>
        )}
        {s.risk && <p className="rp-risk">Risk was flagged in this chat: the map and summary were withheld.</p>}
      </section>
      <ol className="rp-rounds">
        {r.map((x) => (
          <RoundView key={x.n} x={x} first={off === x} />
        ))}
      </ol>
      {!!s.acts?.length && <Acts acts={s.acts} />}
      {!!comments.length && (
        <section className="rp-cards" aria-label="Side comments">
          <h2>Side comments</h2>
          <ul>
            {comments.map((c, i) => (
              <li key={i}>
                <span className="rp-chip">{c.persona}</span> on “{c.on}”{c.fact ? ` + “${c.fact}”` : ''}
                {c.failed ? <p className="rp-risk">Not shown: {c.failed.join('; ')}{c.text ? ` — it wrote: “${c.text}”` : ''}</p> : <p>“{c.text}” · trap: {c.trap}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!talks.length && (
        <section className="rp-cards" aria-label="Talks with a voice">
          <h2>Talks with a voice</h2>
          <ul>
            {talks.map((k, i) => (
              <li key={i}>
                <span className="rp-chip">{k.persona}</span> on “{k.on}” · {k.turns.filter((x) => x.who === 'you').length} rounds · {ending(k)}
                {k.turns.map((x, j) => (
                  <p key={j}>
                    <b>{x.who === 'you' ? 'They' : x.who}:</b> {x.text}
                  </p>
                ))}
                {k.conclusion && <p className="rp-soft" style={{ whiteSpace: 'pre-line' }}>{k.conclusion}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {cut && (
        <section className="rp-cards" aria-label="How the chat became cards">
          <h2>How the chat became cards{cut.fallback ? ' (program fallback, no AI)' : ''}</h2>
          <ul>
            {cut.made.map((c) => (
              <li key={c.id}>
                <span className={`rp-chip k-${c.kind}`}>{KIND[c.kind] ?? c.kind}</span> “{c.text}” <small>from their message {c.from}</small>
                <p>{c.why}</p>
              </li>
            ))}
          </ul>
          {!!cut.skipped.length && (
            <>
              <h3>Left out</h3>
              <ul>
                {cut.skipped.map((c, i) => (
                  <li key={i}>
                    “{c.text}”<p>{c.why}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  )
}

const said = (m: Msg) => (m.naming ? <i>put a word to it: {m.text}</i> : m.text)

function RoundView({ x, first }: { x: Round; first: boolean }) {
  const n = x.notes
  return (
    <li id={`r${x.n}`} className={`rp-round${first ? ' offered' : ''}`}>
      <span className="rp-n">Round {x.n}</span>
      <div className="rp-you">
        <span className="rp-tag">They wrote</span>
        {x.you.length ? x.you.map((m, i) => <p key={i}>{said(m)}</p>) : <p className="rp-soft">(nothing: they chose to keep talking)</p>}
      </div>
      {n ? (
        <dl className="rp-notes">
          <dt>Heard</dt>
          <dd>
            {n.heard?.length ? (
              n.heard.map((h, i) => (
                <span key={i} className="rp-heard">
                  <span className={`rp-chip k-${h.kind}`}>{KIND[h.kind] ?? h.kind}</span> “{h.text}”
                </span>
              ))
            ) : (
              <span className="rp-soft">{n.heard ? 'nothing new' : '(not recorded in this save)'}</span>
            )}
          </dd>
          <dt>Why this question</dt>
          <dd>{n.asked_because || <span className="rp-soft">(not recorded in this save)</span>}</dd>
          <dt>Its guess at the core</dt>
          <dd>{n.core}</dd>
          <dt>How they’re stuck</dt>
          <dd>{STUCK[n.stuck] ?? n.stuck}</dd>
          <dt>What would help next</dt>
          <dd>{n.help}</dd>
          <dt>Collected so far</dt>
          <dd className="rp-have">
            {HAVE.map((k) => (
              <span key={k} className={n.have?.[k] ? 'on' : ''}>
                {KIND[k]}
              </span>
            ))}
            <span className={n.named ? 'on' : ''}>feeling named</span>
            <span className={(n.events ?? 0) >= 3 ? 'on' : ''}>events: {n.events ?? '?'}/3</span>
            <span className={n.deAsked ? 'on' : ''}>another-way invitations: {n.deAsked ?? 0}/3</span>
          </dd>
        </dl>
      ) : (
        <p className="rp-soft rp-nonotes">No AI notes for this round: a program reply (no key, AI unavailable, or the safety message).</p>
      )}
      <div className="rp-ai">
        <span className="rp-tag">AI replied{x.offered ? ' · offered the map' : ''}{x.declined ? ' · they chose to keep talking' : ''}</span>
        <p>{x.ai.text}</p>
        {x.ai.options && <p className="rp-soft">Words offered: {x.ai.options.join(' / ')}</p>}
      </div>
    </li>
  )
}

// what they did, in order (acts.ts): how long each part took, then one line per action with the minute it happened
const PART: Record<string, string> = { 'chat-start': 'Chat', map: 'Map walk', 'walk-end': 'Free map', ended: 'Map after the summary' }
const ACT: Record<string, string> = {
  'chat-start': 'started the chat', map: 'map appeared', 'walk-end': 'guided walk finished', ended: 'pressed “That’s enough for now”',
  tour: 'tour', 'pick-voice': 'picked a voice', comment: 'side comment shown', 'comment-failed': 'side comment failed', keep: 'kept', discard: 'discarded',
  'talk-open': 'opened the talk with', 'talk-closed': 'closed the talk with', 'talk-summed': 'summed up the talk with', 'talk-failed': 'no answer from',
  challenge: 'answered a voice', 'my-view': 'wrote their own view', debate: 'two voices talked it over', kind: 'changed a card’s kind to', link: 'drew a line',
  move: 'moved a card', edit: 'edited a card', 'new-card': 'added a card', arrange: 'Arrange for me', 'undo-arrange': 'undid Arrange', enough: 'pressed enough',
  summary: 'opened the summary', 'new-map': 'started a new map', lang: 'switched language to', progress: 'progress ring',
}
function Acts({ acts }: { acts: Act[] }) {
  const t0 = acts[0].at
  const min = (at: number) => `${Math.floor((at - t0) / 60000)}:${String(Math.floor(((at - t0) % 60000) / 1000)).padStart(2, '0')}`
  const parts = partsOf(acts)
  const count = (e: string) => acts.filter((a) => a.e === e).length
  return (
    <section className="rp-cards" aria-label="What they did">
      <h2>What they did</h2>
      {!!parts.length && <p>{parts.map((p) => `${PART[p.part]} ${p.min} min`).join(' · ')}</p>}
      <p>
        Edits: {count('move')} moves, {count('link')} lines, {count('edit')} text edits, {count('kind')} kind changes, {count('new-card')} new cards
      </p>
      <ol className="rp-acts">
        {acts
          .filter((a) => !['move', 'link', 'edit', 'kind'].includes(a.e))
          .map((a, i) => (
            <li key={i}>
              <span className="rp-chip">{min(a.at)}</span> {ACT[a.e] ?? a.e}
              {a.d && <> {a.d}</>}
            </li>
          ))}
      </ol>
    </section>
  )
}
