export type Lang = 'sk' | 'en'

/** One minus sign everywhere: Intl writes a hyphen, the app shows the typographic minus. */
export const minus = (s: string): string => s.replace(/-/g, '−')

const LOCALE: Record<Lang, string> = { sk: 'sk-SK', en: 'en-IE' }

export function eur(n: number, lang: Lang, digits = 0): string {
  return new Intl.NumberFormat(LOCALE[lang], {
    style: 'currency',
    currency: 'EUR',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n).replace(/-/g, '−')
}

/** A typed amount as entered: cents only when it has them ("12 346,50 €", "12 000 €"). */
export function eurExact(n: number, lang: Lang): string {
  return eur(n, lang, Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2)
}

export function btc(n: number, lang: Lang): string {
  return (
    new Intl.NumberFormat(LOCALE[lang], {
      minimumFractionDigits: 4,
      maximumFractionDigits: 8,
    }).format(n) + ' BTC'
  )
}

export function pct(n: number, lang: Lang, digits = 1): string {
  const s = new Intl.NumberFormat(LOCALE[lang], {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n).replace(/-/g, "−")
  return lang === 'sk' ? `${s} %` : `${s}%`
}

/** "30 novembra 2026" / "30 Nov 2026": Slovak dates name the month in full and, as on
 * virtuse.com, carry no dot after the day (Intl writes "30. novembra 2026"). */
export function date(iso: string, lang: Lang): string {
  const s = new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: lang === 'sk' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso))
  return lang === 'sk' ? s.replace(/^(\d{1,2})\.\s/, '$1 ') : s
}

export function money(n: number, currency: string, lang: Lang): string {
  try {
    return new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n).replace(/-/g, '−')
  } catch {
    return `${minus(String(Math.round(n)))} ${currency}`
  }
}

export function qty(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 6 }).format(n)
}

/** Compact euro for chart axes: "75 tisíc €", "1,2 milióna €" / "€75k". Slovak has no abbreviations. */
export function eurShort(n: number, lang: Lang): string {
  if (lang === 'en') return new Intl.NumberFormat(LOCALE.en, { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 0 }).format(n).replace(/-/g, '−')
  const abs = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (abs < 1000) return eur(n, lang)
  const num = (v: number, d: number) => new Intl.NumberFormat(LOCALE.sk, { maximumFractionDigits: d }).format(v)
  if (abs < 1_000_000) return `${sign}${num(Math.round(abs / 1000), 0)} tisíc €`
  const m = Math.round(abs / 100_000) / 10
  const word = !Number.isInteger(m) ? 'milióna' : m === 1 ? 'milión' : m <= 4 ? 'milióny' : 'miliónov'
  return `${sign}${num(m, 1)} ${word} €`
}

/** "september 2026" / "September 2026" from 'YYYY-MM'. With nameOnly just the month: "september" / "Sep". */
export function month(ym: string, lang: Lang, nameOnly = false): string {
  const [y, m] = ym.split('-').map(Number)
  if (!y || !m) return ym
  const opts: Intl.DateTimeFormatOptions = nameOnly ? { month: lang === 'sk' ? 'long' : 'short', timeZone: 'UTC' } : { month: 'long', year: 'numeric', timeZone: 'UTC' }
  return new Intl.DateTimeFormat(LOCALE[lang], opts).format(new Date(Date.UTC(y, m - 1, 1)))
}

/** "1 mesiac", "3 mesiace", "5 mesiacov", "21,3 mesiaca" / "1 month", "21.3 months". */
export function months(n: number, lang: Lang, digits = 1): string {
  const s = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: digits }).format(n)
  const whole = Number.isInteger(Number(n.toFixed(digits)))
  const v = Number(n.toFixed(digits))
  if (lang === 'en') return `${s} ${v === 1 ? 'month' : 'months'}`
  return `${s} ${!whole ? 'mesiaca' : v === 1 ? 'mesiac' : v >= 2 && v <= 4 ? 'mesiace' : 'mesiacov'}`
}

/** A typed amount: "12 346,50", "12346,5" or "12346.50". undefined when it is not a number. */
export function parseAmount(v: string): number | undefined {
  const t = v.replace(/[\s\u00a0\u202f€]/g, '')
  if (!t) return undefined
  const n = Number(t.includes(',') && t.includes('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(',', '.'))
  return Number.isFinite(n) ? n : undefined
}
