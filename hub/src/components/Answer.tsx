import type { ReactNode } from 'react'
import { useHub } from '../App'
import { copy, download } from '../hooks'
import type { Turn } from '../useAsk'
import { Markdown } from './Markdown'
import { Icon, Logo } from './ui'

/** One streamed answer from the local model: header, optional thinking, Markdown body. */
export function Answer({ turn, actions, compact }: { turn: Turn; actions?: ReactNode; compact?: boolean }) {
  const { cohort, toast } = useHub()
  const names = cohort?.names ?? {}
  const streaming = turn.state === 'streaming'
  const waiting = streaming && !turn.answer
  return (
    <div className={compact ? '' : 'card answer'}>
      {!compact && (
        <div className="answer-h">
          <span className="bot-ic"><Logo size={15} /></span>
          <b>Progress Hub</b>
          <span className="mono">
            {turn.login ? `read @${turn.login}'s files` : `read ${turn.sources?.length ?? '…'} Spartans' files`}
            {' · '}
            {turn.week}
          </span>
          <span className="grow" />
          <span className="mono">
            {turn.model ?? 'local model'}
            {turn.ms ? ` · ${(turn.ms / 1000).toFixed(1)}s` : ''}
            {turn.tokens ? ` · ${turn.tokens} tok` : ''}
          </span>
        </div>
      )}
      {turn.thinking && (
        <details className="think" open={streaming && !turn.answer}>
          <summary>
            {streaming && !turn.answer ? 'Thinking…' : `Thought for ${turn.thinking.split(/\s+/).length} words`}
          </summary>
          <pre>{turn.thinking}</pre>
        </details>
      )}
      {waiting && !turn.thinking && (
        <p className="dim mono small" style={{ margin: 0 }}>
          Reading progress files<span className="caret" />
        </p>
      )}
      {turn.answer && (
        <div>
          <Markdown text={turn.answer} names={names} />
          {streaming && <span className="caret" />}
        </div>
      )}
      {turn.state === 'error' && <div className="err" style={{ marginTop: 10 }}>{turn.error}</div>}
      {turn.state === 'stopped' && <p className="dim small mono">Stopped.</p>}
      {turn.state === 'done' && turn.answer && (
        <div className="row wrap gap8" style={{ marginTop: 14 }}>
          <button className="btn sm" onClick={async () => toast((await copy(turn.answer)) ? 'Copied' : 'Copy failed')}>
            <Icon name="copy" /> Copy
          </button>
          {!compact && (
            <button
              className="btn sm"
              onClick={() =>
                download(
                  `progress-hub-${turn.week}${turn.login ? '-' + turn.login : ''}.md`,
                  `# ${turn.question}\n\n_${turn.model} · ${turn.week} · AI-generated from progress files; check it._\n\n${turn.answer}\n`,
                )
              }
            >
              <Icon name="download" /> Export .md
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  )
}
