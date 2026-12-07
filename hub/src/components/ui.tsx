import type { ReactNode } from 'react'
import type { RhythmCell, Status } from '../api'

const PATHS: Record<string, ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.6.7 2.6 2.4 3 5.2" /></>,
  inbox: <><path d="M3 13l2.6-7.2A2 2 0 0 1 7.5 4.5h9a2 2 0 0 1 1.9 1.3L21 13v5.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 13h5l1.5 2.5h5L16 13h5" /></>,
  chat: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H9l-5 4.5z" />,
  report: <><path d="M4 20V4M4 20h16" /><path d="M8 16v-4M12 16V8M16 16v-6" /></>,
  book: <><path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z" /><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20" /></>,
  chip: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4.2-4.2" /></>,
  send: <path d="M4 12l16-8-6 16-2.5-6.5z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  download: <><path d="M12 4v11M7 10.5l5 5 5-5" /><path d="M4 20h16" /></>,
  external: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v4.5A1.5 1.5 0 0 1 16.5 20h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10" /></>,
  file: <><path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" /><path d="M14 3v5h5" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  alert: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17v.5" /></>,
  square: <rect x="5" y="5" width="14" height="14" rx="2" />,
  circle: <circle cx="12" cy="12" r="6" />,
  pen: <path d="M15 4l5 5L9 20H4v-5zM13 6l5 5" />,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: <><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" /><path d="M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M20 20v-4h-4" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  git: <><circle cx="6" cy="6" r="2.2" /><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="9" r="2.2" /><path d="M6 8.2v7.6M18 11.2c0 3.5-4 3.3-10.5 5.8" /></>,
  brain: <path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 6 17a3 3 0 0 0 3 3V4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5.2A3 3 0 0 1 18 17a3 3 0 0 1-3 3V4zM9 4h6M9 20h6" />,
}

export function Icon({ name, size }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={size ? { width: size, height: size } : undefined}
    >
      {PATHS[name] ?? PATHS.circle}
    </svg>
  )
}

/** The OSGuild "O" symbol from the brand refresh. */
export function Logo({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 164 156" width={size} height={(size * 156) / 164} aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M49.5 0H114.5A20 20 0 0 1 134.5 20V23.5A6 6 0 0 0 140.5 29.5H146A18 18 0 0 1 164 47.5V104.5A15 15 0 0 1 149 119.5H140.5A6 6 0 0 0 134.5 125.5V131A25 25 0 0 1 109.5 156H54.5A25 25 0 0 1 29.5 131V125.5A6 6 0 0 0 23.5 119.5H15A15 15 0 0 1 0 104.5V47.5A18 18 0 0 1 18 29.5H23.5A6 6 0 0 0 29.5 23.5V20A20 20 0 0 1 49.5 0ZM48.5 37.5H115.5A10 10 0 0 1 125.5 47.5V108.5A10 10 0 0 1 115.5 118.5H48.5A10 10 0 0 1 38.5 108.5V47.5A10 10 0 0 1 48.5 37.5ZM54 46H79.5A4 4 0 0 1 83.5 50V61.5A15 15 0 0 0 98.5 76.5H110A4 4 0 0 1 114 80.5V106A4 4 0 0 1 110 110H84.5A4 4 0 0 1 80.5 106V94.5A15 15 0 0 0 65.5 79.5H54A4 4 0 0 1 50 75.5V50A4 4 0 0 1 54 46Z"
      />
    </svg>
  )
}

const STATUS: Record<Status, { label: string; icon: string }> = {
  ok: { label: 'On track', icon: 'circle' },
  help: { label: 'Need help', icon: 'alert' },
  stalled: { label: 'Stalled', icon: 'square' },
  inactive: { label: 'Not reporting', icon: 'circle' },
}

export function statusLabel(s: Status) {
  return STATUS[s].label
}

export function StatusChip({ status }: { status: Status }) {
  const s = STATUS[status]
  return (
    <span className={`chip st-${status}`}>
      <StatusGlyph status={status} />
      {s.label}
    </span>
  )
}

/** Small filled glyph used in chips and lists: ● on track, ▲ need help, ■ stalled. */
export function StatusGlyph({ status }: { status: Status }) {
  const fill = 'currentColor'
  return (
    <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
      {status === 'help' ? (
        <path d="M6 1.5l5 9H1z" fill={fill} />
      ) : status === 'stalled' ? (
        <rect x="1.5" y="1.5" width="9" height="9" rx="1.5" fill={fill} />
      ) : (
        <circle cx="6" cy="6" r="4.5" fill={fill} />
      )}
    </svg>
  )
}

export function Avatar({ initials, size, me }: { initials: string; size?: 'lg'; me?: boolean }) {
  return <span className={`avatar ${size ?? ''} ${me ? 'me' : ''}`}>{initials}</span>
}

export function Bar({ done, total, wide }: { done: number; total: number; wide?: boolean }) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <span className={`bar ${wide ? 'wide' : ''}`} role="img" aria-label={`${done} of ${total}`}>
      <i style={{ width: `${pct}%` }} />
    </span>
  )
}

export function Rhythm({ cells, current, lg }: { cells: RhythmCell[]; current?: string; lg?: boolean }) {
  return (
    <span className={`sq ${lg ? 'lg' : ''}`}>
      {cells.map((c) => (
        <i
          key={c.week}
          className={`${c.state} ${c.week === current ? 'cur' : ''}`}
          title={`${c.week}: ${c.state === 'inactive' ? 'not expected' : statusLabel(c.state)}`}
        />
      ))}
    </span>
  )
}

/** The last report's Monday as "Nov 30", plus how many weeks behind the selected week it is. */
export function relWeek(monday: string | null, selected: string): string {
  if (!monday) return 'Never'
  const diff = Math.round(
    (Date.parse(selectedMonday(selected)) - Date.parse(monday)) / (7 * 864e5),
  )
  const day = new Date(monday + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
  return diff <= 0 ? day : `${day} · ${diff} wk${diff > 1 ? 's' : ''} behind`
}

/** Monday (YYYY-MM-DD) of an ISO week label like 2026-W49. */
export function selectedMonday(label: string): string {
  const m = /^(\d{4})-W(\d{2})$/.exec(label)
  if (!m) return label
  const year = Number(m[1])
  const week = Number(m[2])
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const day = jan4.getUTCDay() || 7
  const monday = new Date(jan4)
  monday.setUTCDate(jan4.getUTCDate() - day + 1 + (week - 1) * 7)
  return monday.toISOString().slice(0, 10)
}

export function shortWeek(label: string) {
  const d = new Date(selectedMonday(label) + 'T00:00:00Z')
  return `${label.slice(5)} · ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
}
