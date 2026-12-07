import { useEffect, useRef, type ReactNode } from 'react'
import { api, type FileView, type ReadRow, type Spartan } from '../api'
import { useHub } from '../App'
import { Answer } from '../components/Answer'
import { Avatar, Bar, Icon, Rhythm, StatusChip, relWeek } from '../components/ui'
import { useData } from '../hooks'
import { go } from '../router'
import { useAsk } from '../useAsk'

const DIRECTION = (name: string) =>
  `Give me mentorship direction for ${name} this week: exactly three numbered steps. ` +
  'Each step is a bold title of a few words, then one or two sentences, then the evidence in ' +
  'brackets (a section and line number from their file). Then one line starting "Watch:" with ' +
  'what to check on next week.'

export default function SpartanPage({ login }: { login: string }) {
  const { week } = useHub()
  const { data, error } = useData(() => api.spartan(login, week), [login, week])
  if (error) return <div className="err">{error}</div>
  if (!data || data.login.toLowerCase() !== login.toLowerCase())
    return <div className="loading">Reading @{login}'s files…</div>
  return <SpartanView s={data} key={`${data.login}-${data.week}`} />
}

function SpartanView({ s }: { s: Spartan }) {
  const { week } = useHub()
  const direction = useAsk()
  const first = s.name.split(' ')[0]

  return (
    <>
      <div className="crumb">
        <a href="#/spartans">Spartans</a> / {s.name}
      </div>
      <div className="head">
        <div className="row gap16">
          <Avatar initials={s.initials} size="lg" />
          <div>
            <h1 className="h1">{s.name}</h1>
            <div className="row wrap gap8" style={{ marginTop: 8 }}>
              <span className="mono small dim">@{s.login}</span>
              <StatusChip status={s.status} />
              {s.pathwayLabel && <span className="tag">{s.pathwayLabel}</span>}
              <span className="tag">{s.level}</span>
              {s.mentorName && <span className="muted small">mentor {s.mentorName}</span>}
              <span className="muted small">· last report {relWeek(s.lastReport, week)}</span>
            </div>
          </div>
        </div>
        <div className="row gap8">
          <a className="btn" href={`https://github.com/${s.login}`} target="_blank" rel="noreferrer noopener">
            <Icon name="external" /> View on GitHub
          </a>
          <button
            className="btn pri"
            onClick={() =>
              go('/ask', {
                q: s.support.length
                  ? `Draft my reply to ${s.name}'s ask: "${s.support[0]}"`
                  : `Draft a short note from me to ${s.name} about this week.`,
                login: s.login,
                send: '1',
              })
            }
          >
            <Icon name="chat" /> {s.support.length ? 'Reply to ask' : 'Draft note'}
          </button>
        </div>
      </div>

      {s.pathway.length > 0 && (
        <section className="card path" style={{ marginBottom: 20 }} aria-label="Genesis pathway">
          {s.pathway.map((p) => {
            const now = p.state.startsWith('now')
            const cls = now ? `now ${p.state.slice(4)}` : p.state
            const sub = now
              ? p.state === 'now-ok'
                ? 'Now · on track'
                : p.state === 'now-stalled'
                  ? 'Now · no report'
                  : 'Now · need help'
              : p.state === 'done'
                ? 'Reported'
                : p.state === 'missed'
                  ? 'No report'
                  : 'Next'
            return (
              <div key={p.n} className={`step ${cls}`}>
                <div className="ic">{p.state === 'done' ? <Icon name="check" /> : p.n}</div>
                <b>Week {p.n} · {p.stage}</b>
                <span>{sub}</span>
              </div>
            )
          })}
        </section>
      )}

      <div className="split">
        <div className="stack gap20">
          {s.file ? <FileCard file={s.file} /> : <div className="card empty">No month file yet.</div>}
          <section className="card">
            <div className="card-h"><h2 className="h2">Report history</h2></div>
            {s.history.length === 0 && <div className="empty">No weekly reports yet.</div>}
            {s.history.map((h) => (
              <div key={h.week} className="list-btn" style={{ cursor: 'default' }}>
                <Icon name="git" />
                <span className="grow">
                  {h.headline}
                  {h.blocked && <span className="chip st-help" style={{ marginLeft: 8, height: 20 }}>blocker</span>}
                  {h.asked && <span className="chip st-help" style={{ marginLeft: 6, height: 20 }}>ask</span>}
                </span>
                <span className="mono small dim">{h.path.split('/').pop()}:{h.line}</span>
                <span className="mono small dim" style={{ width: 70, textAlign: 'right' }}>{h.week.slice(5)}</span>
              </div>
            ))}
          </section>
        </div>

        <div className="stack gap20">
          <section className="card">
            <div className="card-h">
              <span className="bot-ic"><Icon name="spark" /></span>
              <h2 className="h2">What the Hub read</h2>
            </div>
            <div className="card-b">
              <ReadTable rows={s.read} rhythm={<Rhythm cells={s.rhythm} current={week} lg />} />
            </div>
          </section>

          <section className="card">
            <div className="card-h"><h2 className="h2 grow">Objectives</h2><span className="tag">{s.objectivesDone}/{s.objectivesTotal}</span></div>
            <div className="card-b stack gap8">
              {s.objectives.length === 0 && <span className="muted">No plan for this month.</span>}
              {s.objectives.map((o) => (
                <div key={o.id} className="row gap8" style={{ alignItems: 'flex-start' }}>
                  <span style={{ color: o.done ? 'var(--green)' : 'var(--faint)', marginTop: 1 }}>
                    <Icon name={o.done ? 'check' : 'circle'} size={15} />
                  </span>
                  <span className="mono small dim" style={{ width: 24 }}>{o.id}</span>
                  <span className="grow" style={{ color: o.done ? 'var(--muted)' : 'var(--text)' }}>{o.text}</span>
                  <span className="mono small dim">line {o.line}</span>
                </div>
              ))}
              {s.links.length > 0 && (
                <div className="stack gap4" style={{ marginTop: 8 }}>
                  <span className="h3">Links in this week's report</span>
                  {s.links.map((l) => (
                    <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener" className="mono small">
                      {l.objectives.length > 0 && `[${l.objectives.join(', ')}] `}
                      {l.ref} {l.kind === 'pull' ? 'PR' : 'issue'}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-h">
              <h2 className="h2 grow">Mentorship direction</h2>
              <span className="tag">mentors only</span>
            </div>
            <div className="card-b">
              {direction.turns.length === 0 ? (
                <div className="stack gap12">
                  <p className="muted" style={{ margin: 0 }}>
                    Progress Hub drafts three next steps from {first}'s own file, using the local model. Nothing
                    leaves this machine.
                  </p>
                  <button className="btn pri" onClick={() => direction.ask(DIRECTION(s.name), { week, login: s.login })}>
                    <Icon name="spark" /> Draft direction
                  </button>
                </div>
              ) : (
                direction.turns.map((t) => (
                  <Answer
                    key={t.id}
                    turn={t}
                    compact
                    actions={
                      <>
                        <button className="btn sm" onClick={() => direction.ask(DIRECTION(s.name), { week, login: s.login })}>
                          <Icon name="refresh" /> Regenerate
                        </button>
                        <button
                          className="btn sm"
                          onClick={() =>
                            go('/ask', { q: `Draft a short message from me to ${s.name} based on this direction.`, login: s.login, send: '1' })
                          }
                        >
                          <Icon name="pen" /> Draft message to {first}
                        </button>
                      </>
                    }
                  />
                ))
              )}
              {direction.busy && (
                <button className="btn sm" style={{ marginTop: 12 }} onClick={direction.stop}>
                  <Icon name="stop" /> Stop
                </button>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}

export function ReadTable({ rows, rhythm }: { rows: ReadRow[]; rhythm?: ReactNode }) {
  return (
    <div className="kv">
      {rows.map((r) => (
        <ReadRowView key={r.key} r={r} />
      ))}
      {rhythm && (
        <>
          <div className="k">Rhythm</div>
          <div className="stack gap4">{rhythm}<span className="dim small">last 8 weeks</span></div>
          <div className="r">files</div>
        </>
      )}
    </div>
  )
}

function ReadRowView({ r }: { r: ReadRow }) {
  let value: ReactNode
  if (r.kind === 'status') value = <StatusChip status={r.value as Spartan['status']} />
  else if (r.kind === 'progress') {
    const [d, t] = r.value as [number, number]
    value = (
      <span className="row gap8">
        <span style={{ width: 90 }}><Bar done={d} total={t} wide /></span>
        <b className="white" style={{ fontWeight: 500 }}>{d} of {t}</b>
      </span>
    )
  } else if (r.kind === 'list') {
    const items = r.value as string[]
    value =
      items.length === 1 && items[0] === 'None' ? (
        <span className="muted">None</span>
      ) : (
        <ul>{items.map((it) => <li key={it} className="white">{it}</li>)}</ul>
      )
  } else value = <span className="white">{r.value as string}</span>
  return (
    <>
      <div className="k">{r.key}</div>
      <div>{value}</div>
      <div className="r">{r.ref}</div>
    </>
  )
}

function lineClass(text: string) {
  if (/^#{1,3}\s/.test(text)) return 'h'
  if (/^\s*-\s\[[xX]\]/.test(text)) return 'x'
  if (/^\s*<!--/.test(text)) return 'c'
  return ''
}

function FileCard({ file }: { file: FileView }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !file.weekRange) return
    const target = el.querySelector<HTMLElement>(`[data-n="${file.weekRange[0]}"]`)
    if (target) el.scrollTop = target.offsetTop - 12
  }, [file])
  const [a, b] = file.weekRange ?? [0, -1]
  return (
    <section className="card">
      <div className="file-h">
        <Icon name="file" size={14} />
        <span className="white">{file.path}</span>
        <span className="tag">{file.lines.length} lines</span>
        <span className="grow" />
        <span className="row gap8 small" style={{ fontFamily: 'var(--sans)' }}>
          <span className="sq"><i className="help" /></span><span className="muted">blocker</span>
          <span className="sq"><i style={{ background: 'var(--lime)' }} /></span><span className="muted">ask</span>
        </span>
      </div>
      <div className="code" ref={ref} tabIndex={0} aria-label={`Contents of ${file.path}`}>
        {file.lines.map((text, i) => {
          const n = i + 1
          const hl = file.highlight[String(n)]
          const inWeek = n >= a && n <= b
          return (
            <div key={n} data-n={n} className={`l ${hl ?? (inWeek ? 'wk' : '')}`}>
              <span className="n">{n}</span>
              <span className={lineClass(text)}>{text || ' '}</span>
            </div>
          )
        })}
      </div>
    </section>
  )
}
