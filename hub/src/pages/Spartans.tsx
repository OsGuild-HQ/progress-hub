import { useHub } from '../App'
import { SpartanTable } from './Cohort'

export default function SpartansPage() {
  const { cohort, week, mentor, meta } = useHub()
  if (!cohort) return <div className="loading">Reading progress files…</div>
  const rows = [...cohort.rows]
    .filter((r) => !mentor || r.mentor === mentor)
    .sort((a, b) => a.name.localeCompare(b.name))
  const byMentor = meta.mentors
    .map((m) => ({ m, rows: rows.filter((r) => r.mentor === m.login) }))
    .filter((g) => g.rows.length)
  const unassigned = rows.filter((r) => !meta.mentors.some((m) => m.login === r.mentor))
  return (
    <>
      <div className="head">
        <div>
          <div className="crumb">{meta.cohort}</div>
          <h1 className="h1">Spartans</h1>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            {rows.length} people, one folder each under <span className="mono">contributors/</span>. Grouped by mentor.
          </p>
        </div>
      </div>
      <div className="stack gap20">
        {byMentor.map(({ m, rows }) => (
          <section className="card" key={m.login}>
            <div className="card-h">
              <h2 className="h2 grow">{m.name}</h2>
              <span className="mono small dim">@{m.login} · {rows.length} Spartans</span>
            </div>
            <div className="scroll"><SpartanTable rows={rows} week={week} /></div>
          </section>
        ))}
        {unassigned.length > 0 && (
          <section className="card">
            <div className="card-h"><h2 className="h2">No mentor yet</h2></div>
            <div className="scroll"><SpartanTable rows={unassigned} week={week} /></div>
          </section>
        )}
      </div>
    </>
  )
}
