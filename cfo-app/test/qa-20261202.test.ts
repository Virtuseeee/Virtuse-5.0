// Staging check of 2 December 2026: wording and number formats.
import { describe, expect, it } from 'vitest'
import { parseRule } from '../src/core/rules'
import { app } from '../src/ui/strings-app'
import { ux } from '../src/ui/strings-ux'

const SYMS = ['BTC', 'VWCE']

describe('QA 2 December 2026', () => {
  it('reads English and Slovak amounts in a rule', () => {
    expect(parseRule('Tell me when net worth falls below €150,000', SYMS)).toMatchObject({ kind: 'networth_below', value: 150000 })
    expect(parseRule('Tell me when cash falls below €10,000', SYMS)).toMatchObject({ kind: 'cash_below', value: 10000 })
    expect(parseRule('Daj vedieť, keď čistý majetok klesne pod 150 000 €', SYMS)).toMatchObject({ value: 150000 })
    expect(parseRule('Daj vedieť, keď sa BTC pohne o viac ako 2,5 % za deň', SYMS)).toMatchObject({ kind: 'move', value: 2.5 })
  })

  it('every ready-made rule is understood, in both languages', () => {
    for (const lang of ['sk', 'en'] as const) {
      for (const [, text] of app(lang).ruleTemplates) expect(parseRule(text, SYMS), text).not.toBeNull()
    }
  })

  it('English puts the euro sign first', () => {
    for (const [, text] of app('en').ruleTemplates) expect(text).not.toMatch(/\d\s?€/)
  })

  it('uses one word for liabilities', () => {
    expect(app('sk').kinds.debt).toBe('Záväzky')
    expect(app('sk').goalKinds.debt_free).toBe('Splatiť záväzky')
    expect(app('en').liabilities).toBe('Liabilities')
    expect(app('en').allLiabilities).toBe('Total liabilities')
    expect(ux('en').tiles.debts).toBe('Liabilities')
    expect(ux('en').tiles.cash).toBe('Cash')
  })

  it('chart ranges are written out', () => {
    expect(Object.values(app('sk').ranges)).toEqual(['3 mesiace', '1 rok', '3 roky', 'Všetko'])
  })

  it('the price sources line is Slovak on the Slovak page', () => {
    expect(ux('sk').sourceLine('Yahoo Finance (last close)', 'ECB euro reference rates')).toBe('Yahoo Finance (posledná uzávierka) · referenčné kurzy ECB')
  })
})
