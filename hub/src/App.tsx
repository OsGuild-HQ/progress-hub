import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, type Cohort, type Meta, type ModelStatus } from './api'
import { Icon, Logo, Avatar, shortWeek } from './components/ui'
import { store, stored, useData } from './hooks'
import { go, useRoute } from './router'
import CohortPage from './pages/Cohort'
import SpartansPage from './pages/Spartans'
import SpartanPage from './pages/Spartan'
import AsksPage from './pages/Asks'
import AskPage from './pages/Ask'
import ReportsPage from './pages/Reports'
import HowPage from './pages/How'
import ModelPage from './pages/Model'

interface HubCtx {
  meta: Meta
  week: string
  setWeek: (w: string) => void
  mentor: string
  setMentor: (m: string) => void
  cohort: Cohort | null
  reloadCohort: () => void
  model: ModelStatus | null
  toast: (msg: string) => void
}

const Ctx = createContext<HubCtx | null>(null)
export const useHub = () => useContext(Ctx)!

export default function App() {
  const { data: meta, error } = useData(api.meta, [])
  if (error) return <Offline error={error} />
  if (!meta) return <div className="loading">Reading progress files…</div>
  return <Hub meta={meta} />
}

function Hub({ meta }: { meta: Meta }) {
  const route = useRoute()
  const [week, setWeekState] = useState(() => {
    const w = stored('ph.week', meta.defaultWeek)
    return meta.weeks.includes(w) ? w : meta.defaultWeek
  })
  const [mentor, setMentorState] = useState(() => stored('ph.mentor', ''))
  const [toastMsg, setToast] = useState<string | null>(null)
  const { data: cohort, reload: reloadCohort } = useData(() => api.cohort(week), [week])
  const { data: model } = useData(api.model, [])

  useEffect(() => {
    if (!toastMsg) return
    const t = setTimeout(() => setToast(null), 2200)
    return () => clearTimeout(t)
  }, [toastMsg])

  const ctx = useMemo<HubCtx>(
    () => ({
      meta,
      week,
      setWeek: (w) => (setWeekState(w), store('ph.week', w)),
      mentor,
      setMentor: (m) => (setMentorState(m), store('ph.mentor', m)),
      cohort,
      reloadCohort,
      model,
      toast: setToast,
    }),
    [meta, week, mentor, cohort, reloadCohort, model],
  )

  const page = route.parts[0] ?? 'cohort'
  let body: ReactNode
  if (page === 'spartans' && route.parts[1]) body = <SpartanPage login={route.parts[1]} />
  else if (page === 'spartans') body = <SpartansPage />
  else if (page === 'asks') body = <AsksPage />
  else if (page === 'ask') body = <AskPage route={route} />
  else if (page === 'reports') body = <ReportsPage kind={route.parts[1]} name={route.parts[2]} />
  else if (page === 'how') body = <HowPage />
  else if (page === 'model') body = <ModelPage />
  else body = <CohortPage />

  const me = meta.mentors.find((m) => m.login === mentor)
  const asks = cohort?.rows.filter((r) => r.support.length && (!mentor || r.mentor === mentor)).length

  return (
    <Ctx.Provider value={ctx}>
      <header className="top">
        <a className="brand" href="#/cohort">
          <Logo />
          Progress Hub
        </a>
        <span className="cohort-name">{meta.cohort}</span>
        {cohort?.pathwayWeek ? (
          <span className="wk-pill hide-xs" title={cohort.weekHuman}>
            Week {cohort.pathwayWeek} of {meta.pathway.length}
          </span>
        ) : null}
        <span className="grow" />
        <SearchBox />
        <label className="sr-only" htmlFor="week">Week</label>
        <select id="week" className="select hide-s" value={week} onChange={(e) => ctx.setWeek(e.target.value)}>
          {meta.weeks.map((w) => (
            <option key={w} value={w}>
              {shortWeek(w)}
              {w === meta.defaultWeek ? ' (last week)' : ''}
            </option>
          ))}
        </select>
        <select
          className="select hide-s"
          aria-label="Viewing as mentor"
          value={mentor}
          onChange={(e) => ctx.setMentor(e.target.value)}
        >
          <option value="">All mentors</option>
          {meta.mentors.map((m) => (
            <option key={m.login} value={m.login}>
              {m.name}
            </option>
          ))}
        </select>
        <Avatar initials={me?.initials ?? 'ALL'} me />
      </header>
      <div className="shell">
        <nav className="side" aria-label="Main">
          <NavItem to="/cohort" icon="grid" on={page === 'cohort'}>Cohort</NavItem>
          <NavItem to="/spartans" icon="users" on={page === 'spartans'} count={meta.spartanCount}>Spartans</NavItem>
          <NavItem to="/asks" icon="inbox" on={page === 'asks'} count={asks || undefined}>Mentor asks</NavItem>
          <NavItem to="/ask" icon="chat" on={page === 'ask'}>Ask the Hub</NavItem>
          <p className="h3">Workspace</p>
          <NavItem to="/reports" icon="report" on={page === 'reports'}>Reports</NavItem>
          <NavItem to="/how" icon="book" on={page === 'how'}>How it works</NavItem>
          <NavItem to="/model" icon="chip" on={page === 'model'}>Local model</NavItem>
          <div className="foot">
            <a className="model-pill" href="#/model" title={model?.error ?? model?.host}>
              <span className={`dot ${model?.installed ? 'ok' : model ? 'stalled' : ''}`} />
              <span className="grow">
                <b>{model?.model ?? 'model'}</b>
                <br />
                {model == null ? 'checking…' : model.installed ? 'local · ready' : 'offline'}
              </span>
            </a>
          </div>
        </nav>
        <main className="main">{body}</main>
      </div>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </Ctx.Provider>
  )
}

function NavItem(props: { to: string; icon: string; on: boolean; count?: number; children: ReactNode }) {
  return (
    <a className={`nav ${props.on ? 'on' : ''}`} href={`#${props.to}`} aria-current={props.on ? 'page' : undefined}>
      <Icon name={props.icon} />
      {props.children}
      {props.count != null && <span className="count">{props.count}</span>}
    </a>
  )
}

function SearchBox() {
  const { cohort } = useHub()
  const [q, setQ] = useState('')
  const hits = q.trim()
    ? (cohort?.rows ?? []).filter((r) =>
        `${r.name} ${r.login} ${r.focus}`.toLowerCase().includes(q.trim().toLowerCase()),
      )
    : []
  return (
    <div className="search-wrap">
      <label className="search">
        <Icon name="search" size={15} />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && hits[0]) {
              go(`/spartans/${hits[0].login}`)
              setQ('')
            }
            if (e.key === 'Escape') setQ('')
          }}
          size={1}
          placeholder="Search Spartans"
          aria-label="Search Spartans"
        />
      </label>
      {hits.length > 0 && (
        <div className="card" style={{ position: 'absolute', top: 46, left: 0, right: 0, zIndex: 20, overflow: 'hidden' }}>
          {hits.slice(0, 6).map((r) => (
            <button
              key={r.login}
              className="list-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => (go(`/spartans/${r.login}`), setQ(''))}
            >
              <Avatar initials={r.initials} />
              <span className="grow">
                {r.name} <span className="dim mono small">@{r.login}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Offline({ error }: { error: string }) {
  return (
    <div style={{ maxWidth: 560, margin: '12vh auto', padding: 24 }} className="stack gap16">
      <Logo size={36} />
      <h1 className="h1">The Hub API isn't running</h1>
      <p className="muted">
        The front end reads everything from <code className="mono">progress-bot serve</code>. Start it from the
        progress-hub folder, then reload:
      </p>
      <pre className="card mono" style={{ padding: 16, margin: 0, whiteSpace: 'pre-wrap' }}>
        uv run progress-bot --root demo serve --start 2026-11-16
      </pre>
      <p className="dim small mono">{error}</p>
    </div>
  )
}
