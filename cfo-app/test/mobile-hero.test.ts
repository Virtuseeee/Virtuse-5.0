import { describe, expect, it } from 'vitest'
import { chartPoints } from '../src/ui/mobile-hero'

// month-end points like the demo and fresh imports have
const series = [
  { date: '2025-10-31', value: 150 },
  { date: '2025-11-30', value: 155 },
  { date: '2025-12-31', value: 160 },
  { date: '2026-06-30', value: 165 },
  { date: '2026-10-31', value: 168 },
  { date: '2026-11-30', value: 170 },
]
const today = '2026-12-17'

describe('chartPoints (phone overview line)', () => {
  it('ends at today with today’s total', () => {
    const pts = chartPoints(series, 175, '1y', today)
    expect(pts[pts.length - 1]).toEqual({ date: today, value: 175 })
  })
  it('a year starts at the point the change compares with', () => {
    const pts = chartPoints(series, 175, '1y', today)
    expect(pts[0].date).toBe('2025-12-31')
    expect(pts.map((p) => p.date)).toEqual(['2025-12-31', '2026-06-30', '2026-10-31', '2026-11-30', today])
  })
  it('all time draws every point', () => {
    expect(chartPoints(series, 175, 'all', today).length).toBe(series.length + 1)
  })
  it('a short period with month-end data still draws a line, from a real date', () => {
    const pts = chartPoints(series, 175, '7d', today)
    expect(pts.length).toBeGreaterThanOrEqual(2)
    expect(series.map((s) => s.date)).toContain(pts[0].date)
  })
  it('does not draw a today point twice', () => {
    const pts = chartPoints([...series, { date: today, value: 999 }], 175, 'all', today)
    expect(pts.filter((p) => p.date === today)).toEqual([{ date: today, value: 175 }])
  })
})
