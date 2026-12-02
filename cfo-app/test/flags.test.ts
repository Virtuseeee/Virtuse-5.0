import { describe, expect, it } from 'vitest'
import { FALLBACK_FLAGS, readFlags } from '../src/core/flags'
import { aiEndpoint } from '../src/core/ai-client'
import { bankEndpoint } from '../src/core/bank-link'
import file from '../public/flags.json'

describe('switches', () => {
  it('keeps the parts that send data off the device closed without the file', () => {
    expect(FALLBACK_FLAGS.ai).toBe(false)
    expect(FALLBACK_FLAGS.bank).toBe(false)
    expect(readFlags(null)).toEqual(FALLBACK_FLAGS)
    expect(readFlags('x')).toEqual(FALLBACK_FLAGS)
  })
  it('takes only known true/false values', () => {
    const f = readFlags({ ai: true, bank: 'yes', tax: false, other: true })
    expect(f.ai).toBe(true)
    expect(f.bank).toBe(false)
    expect(f.tax).toBe(false)
    expect('other' in f).toBe(false)
  })
  it('the shipped file has every switch and nothing else', () => {
    expect(Object.keys(file).sort()).toEqual(Object.keys(FALLBACK_FLAGS).sort())
    for (const v of Object.values(file)) expect(typeof v).toBe('boolean')
  })
  it('a switched-off part has no endpoint on any host', () => {
    for (const h of ['staging.virtuse.com', 'virtuse.com', 'localhost']) {
      expect(aiEndpoint(h, false)).toBeNull()
      expect(bankEndpoint(h, false)).toBeNull()
    }
  })
  it('production and staging each talk to their own Worker', () => {
    expect(aiEndpoint('virtuse.com', true)).toContain('virtuse-newsletter.virtuse-ai')
    expect(aiEndpoint('staging.virtuse.com', true)).toContain('virtuse-newsletter-staging')
    expect(bankEndpoint('virtuse.com', true)).toContain('virtuse-newsletter.virtuse-ai')
    expect(bankEndpoint('staging.virtuse.com', true)).toContain('virtuse-newsletter-staging')
    expect(aiEndpoint('example.com', true)).toBeNull()
    expect(bankEndpoint('example.com', true)).toBeNull()
  })
})
