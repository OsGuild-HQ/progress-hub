import { useCallback, useRef, useState } from 'react'
import { streamAsk } from './api'

export interface Turn {
  id: number
  question: string
  login: string | null
  week: string
  answer: string
  thinking: string
  state: 'streaming' | 'done' | 'error' | 'stopped'
  error?: string
  model?: string
  sources?: string[]
  ms?: number
  tokens?: number
  startedAt: number
}

let nextId = 1

/** A conversation with the local model, streamed token by token. */
export function useAsk(initial: Turn[] = []) {
  const [turns, setTurns] = useState<Turn[]>(initial)
  const ctrl = useRef<AbortController | null>(null)
  const current = useRef(turns)
  current.current = turns
  const busy = turns.some((t) => t.state === 'streaming')

  const patch = (id: number, fn: (t: Turn) => Partial<Turn>) =>
    setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...fn(t) } : t)))

  const ask = useCallback(
    async (
      question: string,
      opts: { week: string; login?: string | null; think?: boolean; keepHistory?: boolean },
    ) => {
      ctrl.current?.abort()
      const controller = new AbortController()
      ctrl.current = controller
      const id = nextId++
      const turn: Turn = {
        id,
        question,
        login: opts.login ?? null,
        week: opts.week,
        answer: '',
        thinking: '',
        state: 'streaming',
        startedAt: Date.now(),
      }
      const history = opts.keepHistory
        ? current.current
            .filter((t) => t.state === 'done')
            .slice(-3)
            .flatMap((t) => [
              { role: 'user' as const, content: t.question },
              { role: 'assistant' as const, content: t.answer },
            ])
        : []
      setTurns((ts) => (opts.keepHistory ? [...ts, turn] : [turn]))
      try {
        await streamAsk(
          { question, week: opts.week, login: opts.login, think: opts.think, history },
          (e) => {
            if (e.t === 'meta') patch(id, () => ({ model: e.model, sources: e.sources }))
            else if (e.t === 'think') patch(id, (t) => ({ thinking: t.thinking + e.v }))
            else if (e.t === 'text') patch(id, (t) => ({ answer: t.answer + e.v }))
            else if (e.t === 'done')
              patch(id, (t) => ({
                state: 'done',
                tokens: e.tokens,
                ms: e.ms || Date.now() - t.startedAt,
              }))
            else if (e.t === 'error') patch(id, () => ({ state: 'error', error: e.v }))
          },
          controller.signal,
        )
        patch(id, (t) => (t.state === 'streaming' ? { state: 'done' } : {}))
      } catch (err) {
        if (controller.signal.aborted) patch(id, () => ({ state: 'stopped' }))
        else patch(id, () => ({ state: 'error', error: (err as Error).message }))
      }
    },
    [],
  )

  const stop = useCallback(() => ctrl.current?.abort(), [])
  const reset = useCallback(() => {
    ctrl.current?.abort()
    setTurns([])
  }, [])

  return { turns, ask, stop, reset, busy }
}
