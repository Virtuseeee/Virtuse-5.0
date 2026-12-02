// Switches for the parts of the app that wait for a legal or business decision.
// They come from flags.json, served next to the app, so a part can be switched
// off by uploading one small file: no new build. The file is the same for every
// visitor and nothing about the user is sent to fetch it.
//
// When the file cannot be read, the two parts that send data off the device
// (AI answers, bank connection) stay off; the rest keeps working.

export interface Flags {
  /** AI answers through the Worker (/cfo/ask). */
  ai: boolean
  /** Bank connection through Enable Banking (/cfo/bank). */
  bank: boolean
  /** True while the Enable Banking application is a sandbox one (test banks only). */
  bankTest: boolean
  /** Tax page, the tax card on the overview and the tax note in Radar. */
  tax: boolean
  /** Analyses page (topics queue). */
  research: boolean
  /** Rules and goals proposed from the user's own numbers. */
  ideas: boolean
  /** The ready-made list of instruments offered in the watchlist. */
  watchlist: boolean
  /** The Subscription card (AI answers and the bank connection are paid). */
  paid: boolean
}

export const FALLBACK_FLAGS: Flags = { ai: false, bank: false, bankTest: true, tax: true, research: true, ideas: true, watchlist: true, paid: false }

/** Only known keys with a true/false value are taken; anything else keeps the fallback. */
export function readFlags(raw: unknown, base: Flags = FALLBACK_FLAGS): Flags {
  const out = { ...base }
  if (!raw || typeof raw !== 'object') return out
  for (const k of Object.keys(base) as (keyof Flags)[]) {
    const v = (raw as Record<string, unknown>)[k]
    if (typeof v === 'boolean') out[k] = v
  }
  return out
}

/** ES module live binding: set once in main.tsx before the first render. */
export let FLAGS: Flags = FALLBACK_FLAGS
export function setFlags(f: Flags): void {
  FLAGS = f
}
