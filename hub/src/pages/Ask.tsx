import { useEffect, useRef, useState } from 'react'
import { useHub } from '../App'
import { Answer } from '../components/Answer'
import { Avatar, Icon, StatusGlyph, relWeek } from '../components/ui'
import { store, stored } from '../hooks'
import { go, type Route } from '../router'
import { useAsk } from '../useAsk'
import { SUGGESTIONS } from './Cohort'

export default function AskPage({ route }: { route: Route }) {
  const { meta, cohort, week, model, mentor } = useHub()
  const chat = useAsk()
  const [q, setQ] = useState('')
  const [login, setLogin] = useState<string>(route.query.get('login') ?? '')
  const [think, setThink] = useState(() => stored('ph.think', '0') === '1')
  const [earlier, setEarlier] = useState<string[]>(() => {
    try {
      return JSON.parse(stored('ph.earlier', '[]')) as string[]
    } catch {
      return []
    }
  })
  const end = useRef<HTMLDivElement>(null)
  const handled = useRef<string | null>(null)

  const send = (question: string, who = login) => {
    const text = question.trim()
    if (!text || chat.busy) return
    chat.ask(text, { week, login: who || null, think, keepHistory: true })
    setQ('')
    const next = [text, ...earlier.filter((e) => e !== text)].slice(0, 8)
    setEarlier(next)
    store('ph.earlier', JSON.stringify(next))
  }

  // Questions handed over from other pages: #/ask?q=...&login=...&send=1
  useEffect(() => {
    const key = route.query.toString()
    const question = route.query.get('q')
    if (!question || handled.current === key) return
    handled.current = key
    const who = route.query.get('login') ?? ''
    setLogin(who)
    if (route.query.get('send') === '1') send(question, who)
    else setQ(question)
    // Drop the query so reloading doesn't ask again.
    history.replaceState(null, '', '#/ask')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [chat.turns.length])

  const rows = (cohort?.rows ?? []).filter((r) => !mentor || r.mentor === mentor || r.login === login)
  const scoped = rows.filter((r) => !login || r.login === login)
  const person = rows.find((r) => r.login === login)
  const offline = model && !model.installed

  return (
    <>
      <div className="head">
        <div>
          <h1 className="h1">Ask the Hub</h1>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            Summaries and mentorship direction from what Spartans wrote themselves, answered by{' '}
            <span className="mono white">{model?.model ?? 'the local model'}</span> on this machine.
          </p>
        </div>
        <button className="btn" onClick={chat.reset} disabled={!chat.turns.length}>
          <Icon name="plus" /> New question
        </button>
      </div>

      <div className="two">
        <div className="stack gap20">
          {offline && (
            <div className="err">
              {model?.error} <a href="#/model">Model settings</a>
            </div>
          )}
          {chat.turns.length === 0 && (
            <section className="card card-b stack gap12">
              <span className="h3">Try asking</span>
              <div className="sugg">
                {[...SUGGESTIONS, person ? `What should I do for ${person.name} this week?` : 'Compare this week with last week'].map((s) => (
                  <button key={s} className="btn sm" onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <p className="dim small" style={{ margin: 0 }}>
                Answers use only the progress files of the {login ? 'selected Spartan' : `${scoped.length} Spartans`} for{' '}
                {week}. Flags point at who may need help; they are not scores.
              </p>
            </section>
          )}

          {chat.turns.map((t) => (
            <div key={t.id}>
              <div className="turn-q">
                <Avatar initials={meta.mentors.find((m) => m.login === mentor)?.initials ?? 'ME'} me />
                <div>
                  <div className="dim small">
                    You{t.login ? ` · about @${t.login}` : ''} ·{' '}
                    {new Date(t.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                  <div className="q">{t.question}</div>
                </div>
              </div>
              <Answer turn={t} />
            </div>
          ))}
          <div ref={end} />

          <form
            className="card composer stack gap12"
            onSubmit={(e) => {
              e.preventDefault()
              send(q)
            }}
          >
            <textarea
              className="field"
              rows={3}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={person ? `Ask about ${person.name}` : 'Ask about the cohort or one Spartan'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(q)
                }
              }}
              aria-label="Your question"
            />
            <div className="row wrap gap12">
              <select className="select" value={login} onChange={(e) => setLogin(e.target.value)} aria-label="Scope">
                <option value="">Whole cohort</option>
                {rows.map((r) => (
                  <option key={r.login} value={r.login}>
                    {r.name}
                  </option>
                ))}
              </select>
              <label className="toggle" title="Let the model reason before it answers. Slower, sometimes better.">
                <input
                  type="checkbox"
                  checked={think}
                  onChange={(e) => (setThink(e.target.checked), store('ph.think', e.target.checked ? '1' : '0'))}
                />
                <Icon name="brain" size={14} /> Think first
              </label>
              <span className="grow" />
              {chat.busy ? (
                <button type="button" className="btn" onClick={chat.stop}>
                  <Icon name="stop" /> Stop
                </button>
              ) : (
                <button className="btn pri" type="submit" disabled={!q.trim()}>
                  <Icon name="send" /> Send
                </button>
              )}
            </div>
          </form>
        </div>

        <aside className="stack gap20">
          <section className="card">
            <div className="card-h stack" style={{ alignItems: 'flex-start', gap: 4 }}>
              <h2 className="h2">Sources</h2>
              <span className="dim small">Answers use only these files.</span>
            </div>
            <div>
              {scoped.map((r) => (
                <a key={r.login} className="list-btn" href={`#/spartans/${r.login}`}>
                  <span style={{ color: `var(--${r.status === 'stalled' ? 'stall' : r.status === 'help' ? 'help' : 'ok'})` }}>
                    <StatusGlyph status={r.status} />
                  </span>
                  <span className="grow">{r.name}</span>
                  <span className="dim mono small">{relWeek(r.lastReport, week)}</span>
                </a>
              ))}
            </div>
          </section>

          <section className="card card-b stack gap8">
            <h2 className="h2" style={{ marginBottom: 4 }}>Scope</h2>
            {(
              [
                ['Cohort', meta.cohort],
                ['Week', cohort?.pathwayLabel ? `${week} · ${cohort.pathwayLabel}` : week],
                ['Spartans', login ? `@${login}` : `${scoped.length}`],
                ['Model', `${model?.model ?? '…'}${model?.quantization ? ` · ${model.quantization}` : ''}`],
                ['Runs on', model?.host?.replace(/^https?:\/\//, '') ?? '…'],
                ['Visible to', 'You, locally'],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="row" style={{ justifyContent: 'space-between' }}>
                <span className="muted small">{k}</span>
                <span className="white small" style={{ fontWeight: 500, textAlign: 'right' }}>{v}</span>
              </div>
            ))}
          </section>

          {earlier.length > 0 && (
            <section className="card">
              <div className="card-h"><h2 className="h2">Earlier questions</h2></div>
              {earlier.map((e) => (
                <button key={e} className="list-btn" onClick={() => send(e)} disabled={chat.busy}>
                  <Icon name="chat" />
                  <span className="grow">{e}</span>
                </button>
              ))}
            </section>
          )}
          {person && (
            <button className="btn ghost" onClick={() => go(`/spartans/${person.login}`)}>
              <Icon name="arrow" /> Open {person.name}'s file
            </button>
          )}
        </aside>
      </div>
    </>
  )
}
