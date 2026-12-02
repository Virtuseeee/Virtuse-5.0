// Virtuse Brief inside the app: the newest issues from the site's own issue
// lists (same origin on staging.virtuse.com) and the hub's Brief panel
// (latest issue + BTC/EUR 90 days + sign-up). Nothing about the user is sent.

import { useEffect, useState } from 'react'
import * as F from '../core/format'
import type { Lang } from '../core/format'
import { ux } from './strings-ux'

export interface Issue { date: string; title: string; excerpt?: string; slug: string; image?: string; og_image?: string; read_min?: number; essay?: boolean }

const SITE = 'https://virtuse.com'
const cache: Partial<Record<Lang, Promise<Issue[]>>> = {}

export function loadIssues(lang: Lang): Promise<Issue[]> {
  cache[lang] ??= fetch(lang === 'sk' ? '/news/issues-sk.json' : '/news/issues.json', { cache: 'no-cache', signal: AbortSignal.timeout(8000) })
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((d: { issues?: Issue[] }) => (d.issues ?? []).filter((x) => x && x.slug && x.title && !x.essay))
    .catch(() => {
      delete cache[lang] // try again next time
      return []
    })
  return cache[lang]!
}

export function useIssues(lang: Lang): Issue[] | null {
  const [list, setList] = useState<Issue[] | null>(null)
  useEffect(() => {
    let live = true
    setList(null)
    loadIssues(lang).then((l) => { if (live) setList(l) })
    return () => { live = false }
  }, [lang])
  return list
}

const utm = 'utm_source=cfo&utm_medium=app'
export const issueUrl = (i: Issue, lang: Lang) => `${SITE}/article.html?slug=${encodeURIComponent(i.slug)}${lang === 'sk' ? '&lang=sk' : ''}&${utm}`
export const newsUrl = (lang: Lang, hash = '') => `${SITE}/${lang === 'sk' ? 'sk/' : ''}news.html?${utm}${hash}`
const cover = (i: Issue) => {
  const src = i.image || i.og_image
  if (!src) return null
  return src.startsWith('/') ? src : /^https:\/\/(virtuse\.com|blog\.virtuse\.com)\//.test(src) ? src : null
}

/** BTC/EUR daily closes for 90 days from CoinGecko, one request per 10 minutes. */
export function useBtc90(): number[] | null {
  const [c, setC] = useState<number[] | null>(null)
  useEffect(() => {
    const KEY = 'vcfo-btceur90'
    try {
      const sv = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
      if (sv && Date.now() - sv.t < 600_000) return setC(sv.c)
    } catch { /* storage blocked */ }
    let live = true
    fetch('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=eur&days=90&interval=daily')
      .then((r) => (r.ok ? r.json() : null))
      .then((k) => {
        const v = ((k?.prices ?? []) as [number, number][]).map((x) => Number(x[1])).filter((n) => n > 0)
        if (v.length < 10) return
        try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), c: v })) } catch { /* ignore */ }
        if (live) setC(v)
      })
      .catch(() => {})
    return () => { live = false }
  }, [])
  return c
}

/** Virtuse Brief Pulse: today's Bitcoin and macro headlines (the same public feed as the Brief page). */
export interface PulseItem { title: string; title_sk?: string; excerpt?: string; excerpt_sk?: string; source: string; tag?: string; url: string; published?: string }
export interface Pulse { updated: string; items: PulseItem[]; what_moved?: string; what_moved_sk?: string }

const PULSE_URL = 'https://virtuse-newsletter.virtuse-ai.workers.dev/pulse.json'
let pulseCache: Promise<Pulse | null> | null = null

export function loadPulse(): Promise<Pulse | null> {
  // The Worker allows virtuse.com origins only; the dev server proxies /pulse.json.
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  // A hung request counts as a failure after 8 seconds, so the card falls back instead of waiting.
  pulseCache ??= fetch(local ? '/pulse.json' : PULSE_URL, { signal: AbortSignal.timeout(8000) })
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status))
      return r.json()
    })
    .then((d: Pulse & { archive?: { items?: PulseItem[] } }) => {
      const ok = (x: PulseItem) => x && typeof x.title === 'string' && /^https:\/\//.test(x.url ?? '')
      const items = [...(d.items ?? []), ...(d.archive?.items ?? [])].filter(ok)
      return items.length ? { updated: d.updated, items, what_moved: d.what_moved, what_moved_sk: d.what_moved_sk } : null
    })
    .catch(() => {
      pulseCache = null
      return null
    })
  return pulseCache
}

/** undefined while loading, null when the feed is not available. */
export function usePulse(): Pulse | null | undefined {
  const [p, setP] = useState<Pulse | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    loadPulse().then((x) => { if (live) setP(x) })
    return () => { live = false }
  }, [])
  return p
}

export function Spark({ values, color = 'var(--c)', h = 56, fill = true }: { values: number[]; color?: string; h?: number; fill?: boolean }) {
  if (values.length < 2) return null
  const lo = Math.min(...values), hi = Math.max(...values), W = 300
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, h - 4 - ((v - lo) / (hi - lo || 1)) * (h - 8)])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const id = `sp${Math.round(lo)}${values.length}`
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${h}`} preserveAspectRatio="none" aria-hidden="true" style={{ height: h }}>
      {fill && <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".3" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>}
      {fill && <path d={`${d} L${W} ${h} L0 ${h} Z`} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function BriefPanel({ lang, price }: { lang: Lang; price?: number }) {
  const u = ux(lang)
  const issues = useIssues(lang)
  const days = useBtc90()
  // The last point is the price the rest of the app uses, so the page shows one Bitcoin price.
  const btc = days && price ? [...days.slice(0, -1), price] : days
  const iss = issues?.[0]
  const img = iss ? cover(iss) : null
  const chg = btc ? (btc[btc.length - 1] / btc[0] - 1) * 100 : 0
  return (
    <section className="brief-sec acc-orange">
      <h2 className="dek">{u.briefTitle} <span>{u.briefSpan}</span></h2>
      <div className="brief2">
        {iss ? (
          <a className="issue2" href={issueUrl(iss, lang)} target="_blank" rel="noopener">
            {img && <img src={img} alt="" loading="lazy" onError={(e) => e.currentTarget.remove()} />}
            <div className="issue2-body">
              <span className="k">{u.briefLatest(F.date(iss.date, lang), iss.read_min ?? 3)}</span>
              <h3>{iss.title}</h3>
              {iss.excerpt && <p>{iss.excerpt}</p>}
              <span className="more">{u.briefRead}</span>
            </div>
          </a>
        ) : (
          <div className="issue2 issue2-empty"><div className="issue2-body"><p className="muted">{issues === null ? '…' : u.newsNone}</p><a className="more" href={newsUrl(lang)} target="_blank" rel="noopener">{u.newsAll}</a></div></div>
        )}
        <div className="signup2">
          {btc && (
            <div className="btc-spark2">
              <div className="btc-top2"><span>{u.btc90}</span><b>{F.eur(btc[btc.length - 1], lang)}</b><em className={chg >= 0 ? 'up' : 'down'}>{chg >= 0 ? '+' : ''}{F.pct(chg, lang)}</em></div>
              <Spark values={btc} color="#f7931a" />
            </div>
          )}
          <h3>{u.briefGet} <span>{u.briefFree}</span></h3>
          <p>{u.briefLead}</p>
          <a className="btn-pill" href={newsUrl(lang, '#get-the-brief')} target="_blank" rel="noopener">{u.briefCta}</a>
          <p className="fine">{u.briefFine} <a href={newsUrl(lang)} target="_blank" rel="noopener">{u.briefAll}</a></p>
        </div>
      </div>
    </section>
  )
}
