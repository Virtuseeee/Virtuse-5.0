// Follow-up of 9 December 2026: amounts with cents as typed, close dates named per group.
import { describe, expect, it } from 'vitest'
import { eurExact } from '../src/core/format'
import { closeNote, joinDates } from '../src/ui/parts'

const sp = (x: string) => x.replace(/[  ]/g, ' ')

describe('P2-3: cents as typed', () => {
  it('shows cents only when the amount has them', () => {
    expect(sp(eurExact(12346.5, 'sk'))).toBe('12 346,50 €')
    expect(sp(eurExact(12000, 'sk'))).toBe('12 000 €')
    expect(eurExact(12346.5, 'en')).toBe('€12,346.50')
  })
})

describe('P2-4: close dates say which prices they belong to', () => {
  it('one date, or several in order, with the group named', () => {
    expect(joinDates(['2026-12-08', '2026-12-07', '2026-12-07'], 'sk')).toBe('7. decembra 2026 a 8. decembra 2026')
    expect(closeNote(['2026-12-07'], 'sk')).toBe('Akcie a fondy: posledná uzávierka 7. decembra 2026, cenník Virtuse.')
    expect(closeNote(['2026-12-07', '2026-12-08'], 'sk')).toBe('Akcie a fondy: posledné uzávierky 7. decembra 2026 a 8. decembra 2026, cenník Virtuse.')
    expect(closeNote([undefined], 'sk')).toBe('')
  })
})
