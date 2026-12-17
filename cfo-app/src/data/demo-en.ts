// English wording for the demo persona's own labels. The demo data is written
// in Slovak (account names, goal names, bank descriptions); in the English UI
// they are shown translated. Merchant names stay as they are. Only exact, known
// demo strings are replaced, so anything the visitor types is left alone.

import type { Profile } from '../core/model'

const WORDS: Record<string, string> = {
  'Sporiaci účet': 'Savings account',
  'Byt v Bratislave': 'Flat in Bratislava',
  'Dôchodkové sporenie (tretí pilier)': 'Pension savings (third pillar)',
  'Hypotéka': 'Mortgage',
  'Bežný účet': 'Current account',
  'Rezerva na 6 mesiacov': 'Six-month reserve',
  'Splatiť hypotéku': 'Pay off the mortgage',
  'BTC sa pohne o viac ako 5 % za deň': 'BTC moves more than 5% in a day',
  'Firma s.r.o.': 'Employer Ltd',
  'Banka': 'Bank',
  'Vlastný účet': 'Own account',
  'Mzda': 'Salary',
  'Splátka hypotéky': 'Mortgage payment',
  'Nákup BTC': 'Bitcoin purchase',
  'Vklad ETF': 'ETF deposit',
  'Elektrina': 'Electricity',
  'Predplatné': 'Subscription',
  'Platba kartou': 'Card payment',
  'Prevod na sporiaci účet': 'Transfer to savings account',
}

const word = (s: string) => WORDS[s] ?? s
/** Bank descriptions are "counterparty · note": each part is looked up on its own. */
const line = (s: string) => s.split(' · ').map(word).join(' · ')

export function demoInEnglish(p: Profile): Profile {
  return {
    ...p,
    manualAssets: p.manualAssets.map((a) => ({ ...a, name: word(a.name) })),
    liabilities: p.liabilities.map((l) => ({ ...l, name: word(l.name) })),
    goals: p.goals?.map((g) => ({ ...g, name: word(g.name) })),
    rules: p.rules?.map((r) => ({ ...r, text: word(r.text) })),
    banks: p.banks?.map((b) => ({ ...b, name: word(b.name), txs: b.txs.map((t) => ({ ...t, description: line(t.description) })) })),
  }
}
