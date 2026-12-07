// Types and calls for the `progress-bot serve` API.

export type Status = 'ok' | 'help' | 'stalled' | 'inactive'

export interface Mentor {
  login: string
  name: string
  initials: string
}

export interface Meta {
  cohort: string
  root: string
  today: string
  defaultWeek: string
  weeks: string[]
  pathway: string[]
  pathwayStart: string | null
  pathwayWeek: number | null
  mentors: Mentor[]
  spartanCount: number
}

export interface RhythmCell {
  week: string
  monday: string
  state: Status
}

export interface Row {
  login: string
  name: string
  initials: string
  level: string
  mentor: string | null
  focus: string
  status: Status
  flags: string[]
  missingStreak: number
  reported: boolean
  objectivesDone: number
  objectivesTotal: number
  lastReport: string | null
  quote: string
  quoteSource: string
  blockers: string[]
  support: string[]
  evidence: number
  rhythm: RhythmCell[]
}

export interface Cohort {
  week: string
  weekHuman: string
  pathwayWeek: number | null
  pathwayLabel: string | null
  stats: {
    total: number
    ok: number
    help: number
    stalled: number
    asks: number
    blocked: number
    reported: number
  }
  rows: Row[]
  names: Record<string, string>
}

export interface ReadRow {
  key: string
  kind: 'text' | 'status' | 'progress' | 'list'
  value: string | [number, number] | string[]
  ref: string
  tone?: 'ok' | 'help'
}

export interface FileView {
  path: string
  month: string
  lines: string[]
  highlight: Record<string, 'blocker' | 'ask'>
  weekRange: [number, number] | null
}

export interface Spartan extends Row {
  week: string
  weekHuman: string
  pathwayLabel: string | null
  languages: string[]
  mentorName: string | null
  objectives: { id: string; text: string; done: boolean; category: string; line: number }[]
  entry: Record<string, string[]> | null
  links: { url: string; ref: string; kind: string; objectives: string[] }[]
  file: FileView | null
  read: ReadRow[]
  history: {
    week: string
    monday: string
    path: string
    line: number
    headline: string
    blocked: boolean
    asked: boolean
  }[]
  pathway: { n: number; stage: string; week: string; state: string }[]
}

export interface Ask extends Row {
  read: ReadRow[]
  file: FileView | null
}

export interface ModelStatus {
  host: string
  model: string
  reachable: boolean
  installed: boolean
  models: string[]
  capabilities?: string[]
  quantization?: string
  runner?: string
  error?: string
}

export interface ReportRef {
  kind: 'weekly' | 'monthly'
  name: string
  path: string
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(path)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? `${res.status} ${res.statusText}`)
  }
  return res.json() as Promise<T>
}

const wk = (week: string) => `?week=${encodeURIComponent(week)}`

export const api = {
  meta: () => get<Meta>('/api/meta'),
  cohort: (week: string) => get<Cohort>(`/api/cohort${wk(week)}`),
  asks: (week: string) => get<Ask[]>(`/api/asks${wk(week)}`),
  spartan: (login: string, week: string) =>
    get<Spartan>(`/api/spartans/${encodeURIComponent(login)}${wk(week)}`),
  model: () => get<ModelStatus>('/api/model'),
  reports: () => get<ReportRef[]>('/api/reports'),
  report: (kind: string, name: string) =>
    get<{ markdown: string }>(`/api/reports/${kind}/${encodeURIComponent(name)}`),
  writeWeekly: async (week: string) => {
    const res = await fetch('/api/reports/weekly', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ week }),
    })
    if (!res.ok) throw new Error(`Could not write the report (${res.status})`)
    return (await res.json()) as { name: string; path: string; markdown: string }
  },
}

export type AskEvent =
  | { t: 'meta'; model: string; week: string; sources: string[] }
  | { t: 'think'; v: string }
  | { t: 'text'; v: string }
  | { t: 'done'; tokens?: number; ms?: number }
  | { t: 'error'; v: string }

export interface AskRequest {
  question: string
  week: string
  login?: string | null
  think?: boolean
  history?: { role: 'user' | 'assistant'; content: string }[]
}

/** POST /api/ask and call onEvent for every streamed NDJSON event. */
export async function streamAsk(
  req: AskRequest,
  onEvent: (e: AskEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
    signal,
  })
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error ?? `The Hub API returned ${res.status}`)
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (line) onEvent(JSON.parse(line) as AskEvent)
    }
  }
}
