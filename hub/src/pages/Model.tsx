import { Fragment } from 'react'
import { useHub } from '../App'
import { Icon } from '../components/ui'

export default function ModelPage() {
  const { model } = useHub()
  if (!model) return <div className="loading">Checking Ollama…</div>
  const rows: [string, string][] = [
    ['Model', model.model],
    ['Ollama', model.host],
    ['Status', model.installed ? 'Installed and ready' : model.reachable ? 'Not installed' : 'Ollama not reachable'],
    ['Runner', [model.runner, model.quantization].filter(Boolean).join(' · ') || '–'],
    ['Can do', model.capabilities?.join(', ') || '–'],
    ['Other local models', model.models.filter((m) => !m.startsWith(model.model)).join(', ') || 'none'],
  ]
  return (
    <>
      <div className="head">
        <div>
          <h1 className="h1">Local model</h1>
          <p className="muted" style={{ margin: '8px 0 0', maxWidth: 680 }}>
            Ask the Hub, mentorship direction and draft replies run on a model on this machine through Ollama. The
            contributor files are sent only to that local model.
          </p>
        </div>
      </div>
      <div className="split">
        <section className="card">
          <div className="card-h">
            <span className={`dot ${model.installed ? 'ok' : 'stalled'}`} />
            <h2 className="h2">{model.model}</h2>
          </div>
          <div className="card-b">
            <div className="kv" style={{ gridTemplateColumns: '150px minmax(0,1fr) 0' }}>
              {rows.map(([k, v]) => (
                <Fragment key={k}>
                  <div className="k">{k}</div>
                  <div className="white mono small" style={{ wordBreak: 'break-word' }}>{v}</div>
                  <div />
                </Fragment>
              ))}
            </div>
            {model.error && <div className="err" style={{ marginTop: 14 }}>{model.error}</div>}
          </div>
        </section>
        <section className="card card-b stack gap12">
          <h2 className="h2">Change the model</h2>
          <p className="muted" style={{ margin: 0 }}>Any Ollama chat model works. Set it when you start the Hub:</p>
          <pre className="code" style={{ background: 'var(--well)', borderRadius: 8, padding: 14, margin: 0 }}>
{`uv run progress-bot serve --model mimo-v2.6
# or
HUB_MODEL=llama3.1 OLLAMA_HOST=localhost:11434 \\
  uv run progress-bot serve`}
          </pre>
          <p className="muted small" style={{ margin: 0 }}>
            <Icon name="brain" size={13} /> MiMo can reason before answering. Tick <b className="white">Think first</b> in
            Ask the Hub to turn that on; answers then take longer but show the model's reasoning.
          </p>
        </section>
      </div>
    </>
  )
}
