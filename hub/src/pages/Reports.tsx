import { useState } from 'react'
import { api } from '../api'
import { useHub } from '../App'
import { Markdown } from '../components/Markdown'
import { Icon } from '../components/ui'
import { copy, download, useData } from '../hooks'
import { go } from '../router'

export default function ReportsPage({ kind, name }: { kind?: string; name?: string }) {
  const { week, cohort, toast } = useHub()
  const { data: list, reload } = useData(api.reports, [])
  const sel = kind && name ? { kind, name } : list?.[0]
  const { data: report } = useData(
    () => (sel ? api.report(sel.kind, sel.name) : Promise.resolve(null)),
    [sel?.kind, sel?.name],
  )
  const [busy, setBusy] = useState(false)

  const write = async () => {
    setBusy(true)
    try {
      const r = await api.writeWeekly(week)
      toast(`Wrote ${r.path}`)
      reload()
      go(`/reports/weekly/${r.name}`)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="head">
        <div>
          <h1 className="h1">Reports</h1>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            The Guild summaries <span className="mono">progress-bot</span> writes to <span className="mono">reports/</span>. The
            Monday workflow commits one every week.
          </p>
        </div>
        <button className="btn pri" onClick={write} disabled={busy}>
          <Icon name="report" /> {busy ? 'Writing…' : `Write ${week} summary`}
        </button>
      </div>
      <div className="two" style={{ gridTemplateColumns: '240px minmax(0,1fr)' }}>
        <section className="card">
          <div className="card-h"><h2 className="h2">Files</h2></div>
          {list?.length === 0 && <div className="empty small">No reports yet. Write this week's.</div>}
          {list?.map((r) => (
            <a
              key={r.path}
              className={`list-btn ${sel?.name === r.name && sel?.kind === r.kind ? 'on' : ''}`}
              href={`#/reports/${r.kind}/${r.name}`}
            >
              <Icon name="file" />
              <span className="grow mono">{r.name}</span>
              <span className="dim small">{r.kind}</span>
            </a>
          ))}
        </section>
        <section className="card">
          {sel && report ? (
            <>
              <div className="file-h">
                <Icon name="file" size={14} />
                <span className="white">reports/{sel.kind}/{sel.name}.md</span>
                <span className="grow" />
                <button className="btn sm" onClick={async () => toast((await copy(report.markdown)) ? 'Copied' : 'Copy failed')}>
                  <Icon name="copy" /> Copy
                </button>
                <button className="btn sm" onClick={() => download(`${sel.name}.md`, report.markdown)}>
                  <Icon name="download" /> .md
                </button>
              </div>
              <div className="card-b">
                <Markdown text={report.markdown} names={cohort?.names ?? {}} />
              </div>
            </>
          ) : (
            <div className="empty">Pick a report.</div>
          )}
        </section>
      </div>
    </>
  )
}
