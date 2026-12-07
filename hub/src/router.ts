import { useEffect, useState } from 'react'

// Hash routes: #/cohort, #/spartans, #/spartans/<login>, #/asks, #/ask?q=..., #/reports/<kind>/<name>

export interface Route {
  parts: string[]
  query: URLSearchParams
}

function read(): Route {
  const raw = window.location.hash.replace(/^#/, '') || '/cohort'
  const [path, qs = ''] = raw.split('?')
  return {
    parts: path.split('/').filter(Boolean).map(decodeURIComponent),
    query: new URLSearchParams(qs),
  }
}

export function go(path: string, query?: Record<string, string | null | undefined>) {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v) qs.set(k, v)
  // A nonce, so handing the same question to Ask twice sends it twice.
  if (qs.has('q')) qs.set('n', Date.now().toString(36))
  const s = qs.toString()
  window.location.hash = path + (s ? `?${s}` : '')
}

export function useRoute(): Route {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
