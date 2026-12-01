export type Lang = 'sk' | 'en'

const LOCALE: Record<Lang, string> = { sk: 'sk-SK', en: 'en-IE' }

export function eur(n: number, lang: Lang, digits = 0): string {
  return new Intl.NumberFormat(LOCALE[lang], {
    style: 'currency',
    currency: 'EUR',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n)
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
  }).format(n)
  return lang === 'sk' ? `${s} %` : `${s}%`
}

/** "30. novembra 2026" / "30 Nov 2026": Slovak dates name the month in full. */
export function date(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: lang === 'sk' ? 'long' : 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso))
}

export function money(n: number, currency: string, lang: Lang): string {
  try {
    return new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 }).format(n)
  } catch {
    return `${Math.round(n)} ${currency}`
  }
}

export function qty(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 6 }).format(n)
}

/** Compact euro for chart axes: "75 tis. €" / "€75k". */
export function eurShort(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', notation: 'compact', maximumFractionDigits: 0 }).format(n)
}

/** "1 mesiac", "3 mesiace", "5 mesiacov", "21,3 mesiaca" / "1 month", "21.3 months". */
export function months(n: number, lang: Lang, digits = 1): string {
  const s = new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: digits }).format(n)
  const whole = Number.isInteger(Number(n.toFixed(digits)))
  const v = Number(n.toFixed(digits))
  if (lang === 'en') return `${s} ${v === 1 ? 'month' : 'months'}`
  return `${s} ${!whole ? 'mesiaca' : v === 1 ? 'mesiac' : v >= 2 && v <= 4 ? 'mesiace' : 'mesiacov'}`
}
