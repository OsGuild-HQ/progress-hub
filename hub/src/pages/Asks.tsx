import { api, type Ask } from '../api'
import { useHub } from '../App'
import { Answer } from '../components/Answer'
import { Avatar, Icon, StatusChip, relWeek } from '../components/ui'
import { useData } from '../hooks'
import { useAsk } from '../useAsk'
import { ReadTable } from './Spartan'

export default function AsksPage() {
  const { week, mentor, meta } = useHub()
  const { data, error } = useData(() => api.asks(week), [week])
  if (error) return <div className="err">{error}</div>
  if (!data) return <div className="loading">Reading asks…</div>
  const mine = data.filter((a) => !mentor || a.mentor === mentor)
  const name = meta.mentors.find((m) => m.login === mentor)?.name
  return (
    <>
      <div className="head">
        <div>
          <h1 className="h1">Mentor asks</h1>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            Everyone who wrote under <span className="mono">Support Needed</span> or{' '}
            <span className="mono">Blockers</span>, or didn't report, for {week}
            {name ? `, mentored by ${name}` : ''}.
          </p>
        </div>
      </div>
      {mine.length === 0 && <div className="card empty">No asks this week. Nothing is waiting on you.</div>}
      <div className="stack gap16">
        {mine.map((a) => (
          <AskCard key={a.login} a={a} />
        ))}
      </div>
    </>
  )
}

function AskCard({ a }: { a: Ask }) {
  const { week, meta } = useHub()
  const draft = useAsk()
  const mentorName = meta.mentors.find((m) => m.login === a.mentor)?.name
  const prompt = a.support.length
    ? `Draft my reply to ${a.name}'s ask: "${a.support[0]}". Offer something concrete.`
    : a.status === 'stalled'
      ? `Draft a short, friendly check-in to ${a.name}, who hasn't reported for ${a.missingStreak} weeks. No pressure.`
      : `Draft a short note to ${a.name} offering help with their blocker: "${a.blockers[0]}".`
  return (
    <section className="card">
      <div className="card-h">
        <Avatar initials={a.initials} />
        <div className="grow">
          <a href={`#/spartans/${a.login}`} className="white" style={{ fontWeight: 500 }}>{a.name}</a>
          <div className="dim mono small">
            @{a.login}
            {mentorName ? ` · mentor ${mentorName}` : ''} · last report {relWeek(a.lastReport, week)}
          </div>
        </div>
        <StatusChip status={a.status} />
      </div>
      <div className="split" style={{ padding: 18, gap: 24 }}>
        <div className="stack gap12">
          {a.support.map((s) => (
            <blockquote key={s} style={{ margin: 0, padding: '10px 14px', borderLeft: '3px solid var(--lime)', background: 'var(--well)', borderRadius: 6 }}>
              <span className="h3" style={{ display: 'block', marginBottom: 4 }}>Asked</span>
              <span className="white" style={{ fontSize: 15 }}>“{s}”</span>
            </blockquote>
          ))}
          {a.read.length > 0 && <ReadTable rows={a.read.filter((r) => r.key !== 'Mentor ask' && r.key !== 'Week')} />}
        </div>
        <div className="stack gap12">
          {draft.turns.length === 0 ? (
            <div className="stack gap12">
              <span className="h3">Your reply</span>
              <p className="muted" style={{ margin: 0 }}>Draft a reply from {a.name.split(' ')[0]}'s file with the local model, then edit and send it yourself.</p>
              <div className="row gap8 wrap">
                <button className="btn pri" onClick={() => draft.ask(prompt, { week, login: a.login })}>
                  <Icon name="pen" /> Draft reply
                </button>
                <a className="btn" href={`#/spartans/${a.login}`}><Icon name="file" /> Open file</a>
              </div>
            </div>
          ) : (
            draft.turns.map((t) => (
              <div key={t.id} className="stack gap8">
                <span className="h3">Draft reply · {t.model ?? 'local model'}</span>
                <Answer
                  turn={t}
                  compact
                  actions={
                    <button className="btn sm" onClick={() => draft.ask(prompt, { week, login: a.login })}>
                      <Icon name="refresh" /> Again
                    </button>
                  }
                />
              </div>
            ))
          )}
          {draft.busy && (
            <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={draft.stop}>
              <Icon name="stop" /> Stop
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
