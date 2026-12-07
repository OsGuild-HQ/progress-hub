import { useState, type ReactNode } from 'react'
import type { Row, Status } from '../api'
import { api } from '../api'
import { useHub } from '../App'
import { Avatar, Bar, Icon, Rhythm, StatusChip, StatusGlyph, relWeek } from '../components/ui'
import { go } from '../router'

export const SUGGESTIONS = [
  "Who hasn't reported this week?",
  'Summarise this week and tell me where to focus',
  'Who is ready to mentor others?',
  'Suggest pairings for this week',
]

export default function CohortPage() {
  const { meta, cohort, week, mentor, toast } = useHub()
  const [filter, setFilter] = useState<Status | 'all'>('all')
  const [question, setQuestion] = useState('')
  const [writing, setWriting] = useState(false)

  if (!cohort || cohort.week !== week) return <div className="loading">Reading progress files…</div>

  const mine = cohort.rows.filter((r) => !mentor || r.mentor === mentor)
  const rows = filter === 'all' ? mine : mine.filter((r) => r.status === filter)
  const needs = mine.filter((r) => r.status === 'help' || r.status === 'stalled')
  const count = (s: Status) => mine.filter((r) => r.status === s).length
  const asks = mine.filter((r) => r.support.length).length
  const active = mine.filter((r) => r.status !== 'inactive').length

  const exportWeek = async () => {
    setWriting(true)
    try {
      const r = await api.writeWeekly(week)
      toast(`Wrote reports/weekly/${r.name}.md`)
      go(`/reports/weekly/${r.name}`)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setWriting(false)
    }
  }

  const ask = (q: string, login?: string) => go('/ask', { q, login, send: '1' })

  return (
    <>
      <div className="head">
        <div>
          <div className="crumb">{meta.cohort}{mentor ? ` · ${meta.mentors.find((m) => m.login === mentor)?.name}'s Spartans` : ''}</div>
          <h1 className="h1">{cohort.pathwayLabel ?? `Week ${cohort.week}`}</h1>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            {cohort.weekHuman} · read from {mine.length} Spartans' progress files · {cohort.stats.reported} reported
          </p>
        </div>
        <div className="row gap8">
          <button className="btn" onClick={exportWeek} disabled={writing}>
            <Icon name="download" /> {writing ? 'Writing…' : 'Export week'}
          </button>
          <button className="btn pri" onClick={() => ask('Summarise this week for me and tell me where to focus my mentorship.')}>
            <Icon name="chat" /> Ask the Hub
          </button>
        </div>
      </div>

      <div className="grid4" style={{ marginBottom: 20 }}>
        <Stat icon={<span className="st-ok" style={{ background: 'none', border: 0 }}><StatusGlyph status="ok" /></span>} label="On track" value={count('ok')} detail={`of ${active} Spartans`} />
        <Stat icon={<span style={{ color: 'var(--help)' }}><StatusGlyph status="help" /></span>} label="Need help" value={count('help')} detail="blockers or asks in their file" />
        <Stat icon={<span style={{ color: 'var(--stall)' }}><StatusGlyph status="stalled" /></span>} label="Stalled" value={count('stalled')} detail="no report this week" />
        <Stat icon={<Icon name="inbox" />} label="Mentor asks" value={asks} detail="under Support Needed" onClick={() => go('/asks')} />
      </div>

      <div className="two">
        <div className="stack gap20">
          <section className="card">
            <div className="card-h">
              <h2 className="h2 grow">Spartans</h2>
              <div className="row gap8 wrap" role="group" aria-label="Filter">
                {(
                  [
                    ['all', `All ${mine.length}`],
                    ['help', `Need help ${count('help')}`],
                    ['stalled', `Stalled ${count('stalled')}`],
                    ['ok', `On track ${count('ok')}`],
                  ] as const
                ).map(([k, label]) => (
                  <button key={k} className={`btn sm ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)} aria-pressed={filter === k}>
                    {k !== 'all' && <StatusGlyph status={k} />}
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="scroll">
              <SpartanTable rows={rows} week={week} />
            </div>
          </section>

          <section className="card">
            <div className="card-h">
              <h2 className="h2">Reports, last 8 weeks</h2>
              <span className="muted small">One square per week: on track, needs help, missing</span>
            </div>
            <div className="card-b stack gap8">
              {mine.map((r) => (
                <div key={r.login} className="row gap12">
                  <span className="row gap8" style={{ width: 160 }}>
                    <span style={{ color: `var(--${r.status === 'stalled' ? 'stall' : r.status === 'help' ? 'help' : 'ok'})` }}>
                      <StatusGlyph status={r.status} />
                    </span>
                    <a href={`#/spartans/${r.login}`} style={{ color: 'var(--text)' }}>{r.name.split(' ')[0]}</a>
                  </span>
                  <Rhythm cells={r.rhythm} current={week} />
                  <span className="dim mono small">{r.rhythm.filter((c) => c.state === 'ok' || c.state === 'help').length}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="stack gap20">
          <section className="card">
            <div className="card-h">
              <h2 className="h2 grow">Needs you</h2>
              <span className="tag">{needs.length}</span>
            </div>
            {needs.length === 0 && <div className="empty">Everyone is moving. Nothing needs you this week.</div>}
            {needs.map((r) => (
              <div className="need" key={r.login}>
                <div className="row gap8">
                  <Avatar initials={r.initials} />
                  <b className="grow white" style={{ fontWeight: 500 }}>{r.name}</b>
                  <StatusChip status={r.status} />
                </div>
                <q>{r.support[0] ?? r.quote}</q>
                <div className="dim mono small">
                  {r.status === 'stalled'
                    ? `last report ${relWeek(r.lastReport, week)}`
                    : `${r.support.length ? 'Support Needed' : r.quoteSource} · ${r.flags.join(', ')}`}
                </div>
                <div className="row gap8" style={{ marginTop: 10 }}>
                  <a className="btn sm" href={`#/spartans/${r.login}`}><Icon name="file" /> Open file</a>
                  <button
                    className="btn sm"
                    onClick={() => ask(`Draft a short note from me to ${r.name} about this week.`, r.login)}
                  >
                    <Icon name="pen" /> Draft note
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="card">
            <div className="card-h">
              <span className="bot-ic"><Icon name="chat" /></span>
              <h2 className="h2">Ask the Hub</h2>
            </div>
            <form
              className="card-b stack gap12"
              onSubmit={(e) => {
                e.preventDefault()
                if (question.trim()) ask(question.trim())
              }}
            >
              <textarea
                className="field"
                rows={3}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask about the cohort or one Spartan"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && question.trim()) {
                    e.preventDefault()
                    ask(question.trim())
                  }
                }}
              />
              <div className="sugg">
                {SUGGESTIONS.slice(0, 3).map((s) => (
                  <button type="button" key={s} className="btn sm" onClick={() => ask(s)}>{s}</button>
                ))}
              </div>
              <button className="btn pri" type="submit" disabled={!question.trim()}>
                <Icon name="send" /> Ask
              </button>
            </form>
          </section>
        </aside>
      </div>
    </>
  )
}

function Stat(props: { icon: ReactNode; label: string; value: number; detail: string; onClick?: () => void }) {
  return (
    <div
      className="card stat"
      onClick={props.onClick}
      style={props.onClick ? { cursor: 'pointer' } : undefined}
    >
      <div className="k">{props.icon}{props.label}</div>
      <div className="v">{props.value}</div>
      <div className="d">{props.detail}</div>
    </div>
  )
}

export function SpartanTable({ rows, week }: { rows: Row[]; week: string }) {
  if (!rows.length) return <div className="empty">No Spartans match this filter.</div>
  return (
    <table>
      <thead>
        <tr>
          <th>Spartan</th>
          <th>Last 8 weeks</th>
          <th>Status</th>
          <th>Objectives</th>
          <th>Last report</th>
          <th>From their file</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.login} onClick={() => go(`/spartans/${r.login}`)}>
            <td>
              <div className="who">
                <Avatar initials={r.initials} />
                <div>
                  <a href={`#/spartans/${r.login}`} onClick={(e) => e.stopPropagation()} style={{ color: 'inherit' }}>
                    <b>{r.name}</b>
                  </a>
                  <span>@{r.login}</span>
                </div>
              </div>
            </td>
            <td>
              <Rhythm cells={r.rhythm.slice(-6)} current={week} />
            </td>
            <td><StatusChip status={r.status} /></td>
            <td>
              <span className="row gap8">
                <Bar done={r.objectivesDone} total={r.objectivesTotal} />
                <span className="mono small">{r.objectivesDone}/{r.objectivesTotal}</span>
              </span>
            </td>
            <td className={`small ${r.status === 'stalled' ? '' : 'muted'}`} style={{ whiteSpace: 'nowrap', ...(r.status === 'stalled' ? { color: 'var(--stall)' } : {}) }}>
              <span className="row gap4"><Icon name="clock" size={13} />{relWeek(r.lastReport, week)}</span>
            </td>
            <td className="quote-cell" title={r.quote}>{r.quote}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
