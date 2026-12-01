// Change of a total over a period, from dated points the app really has:
// month-end Bitcoin values (demo and fresh imports) or daily snapshots of the
// user's own data. No point close enough to the start of the period = no figure.

export const PERIODS = ['1d', '7d', '30d', '90d', '6m', 'ytd', '1y', 'all'] as const
export type Period = (typeof PERIODS)[number]
export interface Point { date: string; value: number }

const DAY = 86400000
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`)
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)

/** First day of the period (YYYY-MM-DD); '' for all time. '1d' is handled by the caller from day moves. */
export function periodStart(period: Period, today: string): string {
  const t = ms(today)
  switch (period) {
    case '1d': return iso(t - DAY)
    case '7d': return iso(t - 7 * DAY)
    case '30d': return iso(t - 30 * DAY)
    case '90d': return iso(t - 90 * DAY)
    case '6m': { const d = new Date(t); d.setUTCMonth(d.getUTCMonth() - 6); return iso(d.getTime()) }
    case '1y': { const d = new Date(t); d.setUTCFullYear(d.getUTCFullYear() - 1); return iso(d.getTime()) }
    case 'ytd': return iso(ms(`${today.slice(0, 4)}-01-01`) - DAY)
    case 'all': return ''
  }
}

/**
 * The point to compare with: the one nearest to the start of the period, if it
 * lies within half the period (plus a day) of it. For "all" the first point.
 */
export function basePoint(points: Point[], period: Period, today: string): Point | null {
  const past = points.filter((p) => p.date < today)
  if (!past.length) return null
  if (period === 'all') return past[0]
  const start = ms(periodStart(period, today))
  const span = ms(today) - start
  let best: Point | null = null
  for (const p of past) if (!best || Math.abs(ms(p.date) - start) < Math.abs(ms(best.date) - start)) best = p
  return best && Math.abs(ms(best.date) - start) <= span / 2 + DAY ? best : null
}

export function changeOver(points: Point[], now: number, period: Period, today: string): number | null {
  const base = basePoint(points, period, today)
  return base ? now - base.value : null
}

/** Last day of a YYYY-MM month, or `today` when the month is still running. */
export function monthEnd(month: string, today: string): string {
  const [y, m] = month.split('-').map(Number)
  const end = iso(Date.UTC(y, m, 0))
  return end > today ? today : end
}
