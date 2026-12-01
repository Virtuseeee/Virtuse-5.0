import { describe, expect, it } from 'vitest'
import { activity, summarize } from '../src/core/activity'
import * as F from '../src/core/format'
import { overview } from '../src/core/portfolio'
import { annaProfile } from '../src/data/demo'
import { demoInEnglish } from '../src/data/demo-en'

describe('demo persona in English', () => {
  const sk = annaProfile()
  const en = demoInEnglish(sk)
  it('leaves no Slovak label behind', () => {
    const texts = [...en.manualAssets.map((a) => a.name), ...en.liabilities.map((l) => l.name), ...(en.goals ?? []).map((g) => g.name), ...(en.rules ?? []).map((r) => r.text), ...(en.banks ?? []).flatMap((b) => [b.name, ...b.txs.map((t) => t.description)])]
    for (const t of texts) expect(t, t).not.toMatch(/účet|Hypot|Rezerva|Splat|Mzda|Platba|Predplat|Prevod|Nákup|Vklad|Elektrina|sporenie|pohne/)
    expect(texts).toContain('LIDL Petržalka · Card payment') // merchant names stay
  })
  it('changes no number', () => {
    expect(overview(en, 60000, null)).toEqual(overview(sk, 60000, null))
    expect(summarize(activity(en))).toEqual(summarize(activity(sk)))
  })
  it('cells carry no tab characters and name the account once', () => {
    for (const r of [...activity(sk), ...activity(en)]) {
      expect(r.description).not.toMatch(/\t/)
      expect(r.description).not.toContain(r.account)
    }
  })
})

describe('months in words', () => {
  it('declines in Slovak', () => {
    expect(F.months(1, 'sk')).toBe('1 mesiac')
    expect(F.months(2, 'sk')).toBe('2 mesiace')
    expect(F.months(5, 'sk')).toBe('5 mesiacov')
    expect(F.months(21.3, 'sk')).toBe('21,3 mesiaca')
    expect(F.months(1, 'en')).toBe('1 month')
    expect(F.months(21.3, 'en')).toBe('21.3 months')
  })
  it('names the month in Slovak dates', () => {
    expect(F.date('2026-12-01', 'sk')).toBe('1. decembra 2026')
    expect(F.date('2026-12-01', 'en')).toBe('1 Dec 2026')
  })
})
