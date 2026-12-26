// The back office of the v4 user test (/v4/report), for researchers: every shared map as the participant sees it, the whole talk beside it,
// what the AI considered before each reply, and what they did, when. Same password and backend as /v3/report (worker/).
// Sources: this browser's own test map (live), the study's cloud, and exported JSON files.
import { useEffect, useLayoutEffect, useState } from 'react'
import { getCloud, listCloud, V4_ID, type CloudRow } from '../v3/cloud.ts'
import { LANG, setLang, t, ZH } from '../v3/lang.ts'
import { fitView, type View } from '../v3/place.ts'
import { KIND_NAME, type Card } from '../../sandbox/brain-v4.ts'
import { V4, person } from '../v4/people.ts'
import { AiMap } from './AiMap.tsx'
import { KIND } from './kinds.ts'
import { boxes } from './layout.ts'
import { figures, lines, type Line } from './report.ts'
import { pack, type Saved, type SavedMsg } from './saved.ts'
import '../v4/app.css'
import './ai.css'
import './report.css'

type Source = { id: string; label: string; when: string; saved: Saved | null; cloud?: CloudRow }
const PW = 'thought-map-v3-research-pw' // sessionStorage only: gone when the tab closes
const LIVE = 'thought-map-v4-test'
const readLive = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(LIVE) ?? 'null')
    return s && Array.isArray(s.main) && s.main.length > 1 ? pack(s) : null
  } catch {
    return null
  }
}
const day = (at: number) => new Date(at).toLocaleString(LANG === 'zh' ? 'zh-TW' : 'en', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Report() {
  const [live, setLive] = useState(readLive)
  const [files, setFiles] = useState<Source[]>([])
  const [pick, setPick] = useState('')
  const [pw, setPw] = useState(() => sessionStorage.getItem(PW) ?? '')
  const [rows, setRows] = useState<CloudRow[] | null>(null)
  const [msg, setMsg] = useState('')
  const [loaded, setLoaded] = useState<Record<string, { at: number; saved: Saved }>>({})

  const connect = async () => {
    setMsg(t('Connecting…', '連線中…'))
    const r = await listCloud(pw)
    if (!Array.isArray(r)) {
      setRows(null)
      return setMsg(r === 'password' ? t('Wrong password.', '密碼不對。') : t('Could not reach the study server.', '連不上研究伺服器。'))
    }
    sessionStorage.setItem(PW, pw)
    setRows(r.filter((x) => x.id.startsWith(V4_ID)))
    setMsg(t('Live, checks every 5 s', '自動更新，每 5 秒檢查一次'))
  }
  useEffect(() => {
    if (sessionStorage.getItem(PW)) void connect()
    const on = (e: StorageEvent) => e.key === LIVE && setLive(readLive())
    addEventListener('storage', on)
    return () => removeEventListener('storage', on)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // live: the list every 5 s; the map on screen loads again whenever its participant's browser sent a change
  const connected = rows !== null
  useEffect(() => {
    if (!connected) return
    const every = setInterval(() => void listCloud(pw).then((r) => Array.isArray(r) && setRows(r.filter((x) => x.id.startsWith(V4_ID)))), 5000)
    return () => clearInterval(every)
  }, [connected, pw])

  const sources: Source[] = [
    ...(rows ?? []).map((r) => ({ id: r.id, label: r.name, when: day(r.updated), saved: loaded[r.id]?.saved ?? null, cloud: r })),
    ...files,
    ...(live ? [{ id: 'live', label: t('This browser', '這個瀏覽器'), when: t('live', '即時'), saved: live }] : []),
  ]
  const cur = sources.find((x) => x.id === pick) ?? sources[0]
  const need = cur?.cloud && (loaded[cur.id]?.at ?? 0) < cur.cloud.updated ? cur.cloud : null
  useEffect(() => {
    if (!need) return
    let off = false
    void getCloud<Saved>(pw, need.id).then((saved) => {
      if (off) return
      if (saved?.v === 4) setLoaded((p) => ({ ...p, [need.id]: { at: need.updated, saved } }))
      else setMsg(t('Could not load that map.', '這張地圖載入失敗。'))
    })
    return () => {
      off = true
    }
  }, [need?.id, need?.updated])

  const openFiles = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      try {
        const saved = JSON.parse(await f.text()) as Saved
        if (saved?.v !== 4 || !Array.isArray(saved.msgs)) throw new Error('not v4')
        const x = { id: `${f.name}-${f.lastModified}`, label: f.name.replace(/\.json$/, ''), when: t('file', '檔案'), saved }
        setFiles((p) => [...p.filter((y) => y.id !== x.id), x])
        setPick(x.id)
      } catch {
        alert(t(`${f.name} is not a v4 test map.`, `${f.name} 不是 v4 測試的檔案。`))
      }
    }
  }
  const save = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(cur.saved, null, 2)], { type: 'application/json' }))
    a.download = `thought-map-v4-${cur.label}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="v4 rp4 is-open" lang={LANG === 'en' ? 'en' : 'zh-Hant'}>
      <nav className="rp4-list" aria-label={t('Participants', '受測者')}>
        <h1>{t('User test · v4', '使用測試 · v4')}</h1>
        <form onSubmit={(e) => (e.preventDefault(), void connect())}>
          <input type="password" autoComplete="current-password" placeholder={t('Researcher password', '研究者密碼')} aria-label={t('Researcher password', '研究者密碼')} value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="v4-btn" disabled={!pw}>{rows ? t('Refresh', '更新') : t('Connect', '連線')}</button>
        </form>
        {msg && <small>{msg}</small>}
        <ul>
          {sources.map((x) => (
            <li key={x.id}>
              <button className={x === cur ? 'is-on' : ''} aria-current={x === cur || undefined} onClick={() => setPick(x.id)}>
                <b>{x.label}</b>
                <small>{x.when}</small>
              </button>
            </li>
          ))}
        </ul>
        {rows && !rows.length && <small>{t('No shared maps yet.', '還沒有人分享。')}</small>}
        <div className="v4-acts">
          <label className="v4-btn is-line">
            {t('Open JSON', '開啟 JSON')}
            <input className="v4-sr" type="file" accept="application/json,.json" multiple onChange={(e) => (void openFiles(e.target.files), (e.target.value = ''))} />
          </label>
          <button className="v4-btn is-line" disabled={!cur?.saved} onClick={save}>{t('Export JSON', '匯出 JSON')}</button>
          <button className="v4-btn is-ghost" onClick={() => setLang(ZH ? 'en' : 'zh')}>{ZH ? 'English' : '中文'}</button>
        </div>
      </nav>
      {cur?.saved ? <Session key={cur.id} s={cur.saved} /> : <p className="rp4-none">{cur ? t('Loading…', '載入中…') : t('Type the researcher password to see the shared maps.', '輸入研究者密碼，就能看到受測者分享的地圖。')}</p>}
    </div>
  )
}

function Session({ s }: { s: Saved }) {
  const [tab, setTab] = useState('main') // main | a character's id | acts
  const [open, setOpen] = useState(true)
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 })
  const [mark, setMark] = useState('')
  // every card in view, again whenever the map grows
  const shape = s.cards.map((c) => c.id).join() + s.loops.length
  useLayoutEffect(() => {
    const el = document.querySelector('.v4-map')
    if (el && s.cards.length) setView(fitView(boxes(s.cards), el.clientWidth, el.clientHeight, 80, 1))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, open])
  const chats = Object.entries(s.chats).filter(([, m]) => m.length)
  const name = (id: string) => person(id)?.name ?? id
  // a click on a card shows the message it was proposed in
  const origin = (c: Card) => {
    for (const [id, list] of [['main', s.msgs] as const, ...chats]) {
      const m = list.find((x) => x.card?.placed === c.id)
      if (!m) continue
      setTab(id)
      setMark(m.id)
      return setOpen(true)
    }
  }
  useEffect(() => {
    if (mark) document.getElementById(`m-${mark}`)?.scrollIntoView({ block: 'center' })
  }, [mark, tab])
  const f = figures(s)
  return (
    <>
      {open && (
        <section className="v4-panel" id="rp4-panel">
          <dl className="rp4-facts">
            {f.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {s.crisis && <p className="ai-warn">{t('Suicide or self-harm came up in this talk: cards and characters stopped there.', '這段對話提到想死或傷害自己：之後就不再提卡片和角色。')}</p>}
          <div className="rp4-tabs" role="tablist">
            {[['main', t('Thought Map', '念頭地圖')], ...chats.map(([id]) => [id, name(id)]), ['acts', t('What they did', '操作紀錄')]].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : ''} onClick={() => (setTab(id), setMark(''))}>{label}</button>
            ))}
          </div>
          <div className="v4-msgs" key={tab}>
            {tab === 'acts' ? <Acts list={lines(s, name)} /> : (tab === 'main' ? s.msgs : (s.chats[tab] ?? [])).map((m) => <Said key={m.id} m={m} marked={m.id === mark} name={name} />)}
          </div>
        </section>
      )}
      <AiMap
        view={view}
        setView={setView}
        cards={s.cards}
        loops={s.loops}
        locked
        onMove={() => {}}
        onPick={origin}
        left={
          <>
            <button className="v4-collapse" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="rp4-panel" aria-label={open ? t('Hide the talk', '收起對話') : t('Show the talk', '打開對話')}>
              <img src={`${V4}collapse.svg`} alt="" />
            </button>
            <span className="v4-chip">{s.cards.length ? t(`Map · ${s.cards.length} card${s.cards.length > 1 ? 's' : ''} · click one to see where it came from`, `地圖 · ${s.cards.length} 張卡片 · 點一張看它從哪句對話來`) : t('No cards yet', '還沒有卡片')}</span>
          </>
        }
        right={null}
      />
    </>
  )
}

const clock = (at?: number) => (at ? new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '')
const fate = (state: string) => (state === 'yes' ? t('They said yes', '他按了「好」') : state === 'no' ? t('They said not really', '他按了「不太對」') : state === 'skip' ? t('They wrote on without answering', '他沒有按，直接繼續聊') : t('Not answered yet', '還沒回答'))
function Said({ m, marked, name }: { m: SavedMsg; marked: boolean; name: (id: string) => string }) {
  return (
    <div id={`m-${m.id}`} className={`v4-msg is-${m.who}${marked ? ' is-marked' : ''}`}>
      {m.about && <span className="ai-about">{t(`About “${m.about.text}”`, `關於「${m.about.text}」`)}</span>}
      <p>{m.note ? t(`[pressed “${m.text}”]`, `［按了「${m.text}」］`) : m.text}</p>
      {m.card && (
        <div className={`ai-proposal is-${m.card.kind}`}>
          <span className="ai-tag">{m.card.focus ? `${KIND[m.card.kind]} · ${t('asked if it weighs most', '問這是不是最困擾他的')}` : (KIND[m.card.kind] ?? KIND_NAME[m.card.kind])}</span>
          <b>{m.card.text}</b>
          <small>{fate(m.card.state)}</small>
        </div>
      )}
      {m.loop && (
        <div className="ai-proposal is-loop">
          <span className="ai-tag">{t('Loop', '循環')}</span>
          <b>{m.loop.text}</b>
          <small>{fate(m.loop.state)}</small>
        </div>
      )}
      {m.suggest && <small>{t(`Suggested ${name(m.suggest)}`, `推薦了 ${name(m.suggest)}`)}</small>}
      {m.dbg?.thinking && (
        <details className="ai-dbg">
          <summary>{t('What the AI considered', 'AI 怎麼想')}</summary>
          <pre>{m.dbg.thinking}</pre>
        </details>
      )}
      {(m.dbg?.error || m.dbg?.refusal) && <small className="rp4-bad">{m.dbg.error ? t(`No reply: ${m.dbg.error}`, `沒有回覆：${m.dbg.error}`) : t(`Blocked by the platform (${m.dbg.refusal})`, `被平台擋下（${m.dbg.refusal}）`)}</small>}
      {m.at && <time dateTime={new Date(m.at).toISOString()}>{clock(m.at)}</time>}
    </div>
  )
}

function Acts({ list }: { list: Line[] }) {
  if (!list.length) return <p>{t('Nothing recorded.', '沒有紀錄。')}</p>
  const t0 = list[0].at
  const since = (at: number) => `${Math.floor((at - t0) / 60000)}:${String(Math.floor(((at - t0) % 60000) / 1000)).padStart(2, '0')}`
  return (
    <ol className="rp4-acts">
      {list.map((x, i) => (
        <li key={i}>
          <time title={day(x.at)}>{since(x.at)}</time> {x.text}
        </li>
      ))}
    </ol>
  )
}
