import { Fragment, type ReactNode } from 'react'
import { go } from '../router'

// A small, safe Markdown renderer for model answers and bot reports: it builds
// React elements (never HTML strings), and only links http(s) URLs.

const INLINE =
  /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s)>\]]+|@[a-z0-9][a-z0-9-]{1,38}|_[^_\s][^_]*_)/gi

function inline(text: string, names: Record<string, string>, key = ''): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let i = 0
  for (const m of text.matchAll(INLINE)) {
    const tok = m[0]
    const at = m.index ?? 0
    if (at > last) out.push(text.slice(last, at))
    const k = `${key}-${i++}`
    if (tok.startsWith('**')) out.push(<strong key={k}>{inline(tok.slice(2, -2), names, k)}</strong>)
    else if (tok.startsWith('`')) out.push(<code key={k}>{tok.slice(1, -1)}</code>)
    else if (tok.startsWith('[')) {
      const mm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok)!
      out.push(link(mm[2], mm[1], k))
    } else if (tok.startsWith('http')) out.push(link(tok, tok.replace(/^https?:\/\/github\.com\//, ''), k))
    else if (tok.startsWith('@')) {
      const login = tok.slice(1).toLowerCase()
      out.push(
        login in names ? (
          <a key={k} href={`#/spartans/${login}`}>{tok}</a>
        ) : (
          tok
        ),
      )
    } else if (tok.startsWith('_')) out.push(<em key={k}>{tok.slice(1, -1)}</em>)
    last = at + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

function link(href: string, label: string, key: string): ReactNode {
  const contrib = /contributors\/([^/]+)\//.exec(href)
  if (contrib) {
    return (
      <a key={key} href={`#/spartans/${contrib[1]}`} onClick={(e) => (e.preventDefault(), go(`/spartans/${contrib[1]}`))}>
        {label}
      </a>
    )
  }
  if (!/^https?:\/\//.test(href)) return <Fragment key={key}>{label}</Fragment>
  return (
    <a key={key} href={href} target="_blank" rel="noreferrer noopener">
      {label}
    </a>
  )
}

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

export function Markdown({ text, names = {} }: { text: string; names?: Record<string, string> }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let n = 0
  while (i < lines.length) {
    const line = lines[i]
    const k = `b${n++}`
    if (!line.trim()) {
      i++
      continue
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(line)
    if (h) {
      const Tag = `h${Math.min(h[1].length, 4)}` as 'h1'
      blocks.push(<Tag key={k}>{inline(h[2], names, k)}</Tag>)
      i++
      continue
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      blocks.push(<hr key={k} />)
      i++
      continue
    }
    if (line.trim().startsWith('|') && /^\s*\|?[\s:-]+\|/.test(lines[i + 1] ?? '')) {
      const head = cells(line)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(cells(lines[i++]))
      blocks.push(
        <div className="scroll" key={k}>
          <table>
            <thead>
              <tr>{head.map((c, j) => <th key={j}>{inline(c, names, `${k}h${j}`)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c, names, `${k}${ri}${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }
    const listRe = /^\s*([-*+]|\d+[.)])\s+(.*)$/
    if (listRe.test(line)) {
      const ordered = /^\s*\d/.test(line)
      const items: string[] = []
      while (i < lines.length && listRe.test(lines[i])) {
        let item = listRe.exec(lines[i])![2]
        i++
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !listRe.test(lines[i])) item += ' ' + lines[i++].trim()
        items.push(item)
      }
      const List = ordered ? 'ol' : 'ul'
      blocks.push(
        <List key={k}>
          {items.map((it, j) => (
            <li key={j}>{inline(it, names, `${k}${j}`)}</li>
          ))}
        </List>,
      )
      continue
    }
    const para: string[] = [line.trim()]
    i++
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*([-*+]|\d+[.)])\s|\s*\|)/.test(lines[i])) {
      para.push(lines[i++].trim())
    }
    blocks.push(<p key={k}>{inline(para.join(' '), names, k)}</p>)
  }
  return <div className="md">{blocks}</div>
}
