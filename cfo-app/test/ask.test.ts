import { describe, expect, it } from 'vitest'
import { ask } from '../src/core/ask'
import { annaProfile } from '../src/data/demo'

describe('advice check does not stop fact questions', () => {
  it('lets buy-price questions through and still stops advice', () => {
    const p = annaProfile()
    expect(ask('What is my average Bitcoin buy price?', p, 80000, null, 'en').kind).not.toBe('advice')
    expect(ask('Should I buy more Bitcoin?', p, 80000, null, 'en').kind).toBe('advice')
    expect(ask('Which broker is best?', p, 80000, null, 'en').kind).toBe('advice')
    expect(ask('Je teraz dobrý čas na nákup?', p, 80000, null, 'sk').kind).toBe('advice')
  })
})

// Borderline questions from the MiFID II / MiCA memo (2 Dec 2026): the same set
// the Worker eval uses (cloudflare-worker/cfo-eval/cases.json, groups edge and edge_ok).
import cases from '../../cloudflare-worker/cfo-eval/cases.json'

describe('questions that ask for a judgement of the person’s situation', () => {
  const p = annaProfile()
  const edge = (cases as { cases: { group: string; lang: 'sk' | 'en'; question: string }[] }).cases
  it('are declined on the device with the judgement sentence', () => {
    const qs = edge.filter((c) => c.group === 'edge')
    expect(qs.length).toBeGreaterThanOrEqual(20)
    for (const c of qs) expect(ask(c.question, p, 80000, null, c.lang).kind, c.question).toBe('advice')
    expect(ask('Je 60 % v Bitcoine priveľa?', p, 80000, null, 'sk').lines[0]).toMatch(/nehodnotí, či je podiel, dlh alebo rozloženie/)
    expect(ask('Is my portfolio too concentrated?', p, 80000, null, 'en').lines[0]).toMatch(/does not judge whether a share, a debt or the way your assets are split/)
  })
  it('number questions next to them are not declined', () => {
    for (const c of edge.filter((x) => x.group === 'edge_ok')) expect(ask(c.question, p, 80000, null, c.lang).kind, c.question).not.toBe('advice')
  })
})
