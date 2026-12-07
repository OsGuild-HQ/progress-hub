import { Icon } from '../components/ui'

const SAMPLE = `# Plan — 2026-11

## Open-Source Contributions

- [x] C1: Claim one good-first-issue
- [ ] C2: Open a first PR

## Week of 2026-11-30

### Accomplished
- Ran \`architect map\` on the repo

### Issues & PRs
- [C1] https://github.com/org/repo/issues/12

### Blockers
- Tests fail on Windows

### Support Needed
- Can we pair for 20 minutes?

### Next Week
- Try WSL, then rerun the tests`

const SIGNALS = [
  ['profile.md', 'Who they are', 'Name, level, mentor and focus from the YAML at the top.'],
  ['- [x] C1: …', 'Objectives', 'Ticked boxes in the month plan, counted per month.'],
  ['## Week of …', 'Report rhythm', 'One section per Monday. A missing one marks the Spartan as stalled.'],
  ['### Blockers', 'Need help', 'Anything but "None" flags the Spartan for their mentor.'],
  ['### Support Needed', 'Mentor asks inbox', 'Lands in Mentor asks, with a reply you can draft.'],
  ['### Issues & PRs', 'Evidence', 'GitHub links, tagged [C1] against the objective they count toward.'],
] as const

export default function HowPage() {
  return (
    <>
      <div className="head">
        <div>
          <div className="crumb">Progress Hub · how it works · part of Architect v2</div>
          <h1 className="h1" style={{ fontSize: 44 }}>
            One folder per Spartan.
            <br />
            One bot that reads them all.
          </h1>
          <p className="muted" style={{ margin: '12px 0 0', maxWidth: 640 }}>
            Spartans write their progress in plain Markdown. Progress Hub reads every file, spots who is moving and
            who is stuck, and answers mentors with a summary and a next step for each person, using a model that runs
            on this machine.
          </p>
        </div>
      </div>
      <div className="row gap16" style={{ alignItems: 'stretch', flexWrap: 'wrap' }}>
        <section className="stack gap12" style={{ flex: '1 1 300px' }}>
          <span className="mono small dim">01 · Spartan writes</span>
          <h2 className="h2">Each Spartan keeps a month file</h2>
          <div className="card">
            <div className="file-h"><Icon name="file" size={14} />contributors/your-handle/2026-11.md</div>
            <div className="code" style={{ maxHeight: 420 }}>
              {SAMPLE.split('\n').map((t, i) => (
                <div className="l" key={i}>
                  <span className="n">{i + 1}</span>
                  <span className={/^#/.test(t) ? 'h' : /\[x\]/.test(t) ? 'x' : ''}>{t || ' '}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="stack gap12" style={{ flex: '1 1 300px' }}>
          <span className="mono small dim">02 · Hub reads</span>
          <h2 className="h2">progress-bot turns each file into signals</h2>
          <div className="card">
            {SIGNALS.map(([src, title, text]) => (
              <div key={title} className="row gap12" style={{ padding: '12px 16px', borderBottom: '1px solid var(--line-soft)', alignItems: 'flex-start' }}>
                <span className="mono small" style={{ width: 130, color: 'var(--green)', flex: 'none' }}>{src}</span>
                <span>
                  <b className="white" style={{ fontWeight: 500 }}>{title}</b>
                  <br />
                  <span className="muted small">{text}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="stack gap12" style={{ flex: '1 1 280px' }}>
          <span className="mono small dim">03 · Mentor asks</span>
          <h2 className="h2">Ask for a cohort summary or one Spartan</h2>
          <div className="card card-b stack gap12">
            <p className="muted" style={{ margin: 0 }}>
              <b className="white">Ask the Hub</b> sends the week's facts from these files to a local model through
              Ollama (MiMo by default) and streams the answer back. Nothing goes to a hosted service.
            </p>
            <p className="muted" style={{ margin: 0 }}>
              Flags point mentors at people who may need help early. They are not scores, and they are not a ranking.
            </p>
            <a className="btn pri" href="#/ask"><Icon name="chat" /> Try it</a>
          </div>
        </section>
      </div>
    </>
  )
}
