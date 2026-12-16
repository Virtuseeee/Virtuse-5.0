// Virtuse CFO "Ask your CFO": what the model may receive and say.
// The app answers what it can on the device; only questions it cannot answer
// reach this route, with rounded facts (cfo-app/src/core/ai-context.ts).
// Facts about the person's own numbers and general explanations only: no
// buy / sell / hold / allocation / timing advice, no forecasts (MiCA / MiFID).

import { BANNED, redact } from '../verdict/domain.js';

export const LANGS = ['sk', 'en'];
export const MAX_QUESTION = 400;
const CATS = ['income', 'groceries', 'housing', 'transport', 'eating_out', 'subscriptions', 'shopping', 'health', 'investing', 'transfers', 'cash', 'other'];
const CLASSES = ['bitcoin', 'cash', 'stocks', 'real_estate', 'pension', 'other'];
const GOALS = ['net_worth', 'btc', 'cash', 'debt_free'];
const DEBTS = ['mortgage', 'loan', 'btc_loan'];

// Source labels the model may cite (the keys of the context it was given).
export const SOURCES = ['net_worth', 'allocation', 'bitcoin', 'brokers', 'day_move', 'cash_flow', 'tax', 'goals', 'debts', 'general'];

const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
const MAX_EUR = 1e10;

/** Returns a clean copy with only the expected keys, or null when anything is off. */
export function cleanContext(c) {
  if (!c || typeof c !== 'object' || c.v !== 1) return null;
  const eur = (v) => num(v, -MAX_EUR, MAX_EUR);
  const out = {
    country: typeof c.country === 'string' && /^[A-Z]{2}$/.test(c.country) ? c.country : null,
    net_worth_eur: eur(c.net_worth_eur),
    assets_eur: eur(c.assets_eur),
    debts_eur: eur(c.debts_eur),
    class_pct: {},
    btc: null,
    brokers: null,
    day_move_eur: eur(c.day_move_eur ?? 0),
    cash_flow: null,
    tax: null,
    goals: [],
    debt_kinds: [],
  };
  if (out.country === null || out.net_worth_eur === null || out.assets_eur === null || out.debts_eur === null) return null;
  for (const [k, v] of Object.entries(c.class_pct || {})) {
    if (!CLASSES.includes(k) || num(v, 0, 100) === null) return null;
    out.class_pct[k] = v;
  }
  const b = c.btc || {};
  out.btc = {
    held_btc: num(b.held_btc, 0, 21e6), value_eur: eur(b.value_eur), put_in_eur: eur(b.put_in_eur), avg_buy_eur: eur(b.avg_buy_eur),
    fee_pct: num(b.fee_pct, 0, 100), buys: num(b.buys, 0, 1e6), first_buy_year: b.first_buy_year === null ? null : num(b.first_buy_year, 2009, 2100),
  };
  if (Object.values(out.btc).some((v, i) => v === null && Object.keys(out.btc)[i] !== 'first_buy_year')) return null;
  const k = c.brokers || {};
  out.brokers = { count: num(k.count, 0, 50), invested_eur: eur(k.invested_eur), cash_eur: eur(k.cash_eur), fees_eur: eur(k.fees_eur), dividends_eur: eur(k.dividends_eur) };
  if (Object.values(out.brokers).some((v) => v === null)) return null;
  if (c.cash_flow) {
    const f = c.cash_flow;
    if (typeof f.month !== 'string' || !/^\d{4}-\d{2}$/.test(f.month) || !Array.isArray(f.top) || f.top.length > 5) return null;
    const top = f.top.map((t) => (CATS.includes(t?.cat) && eur(t.eur) !== null ? { cat: t.cat, eur: t.eur } : null))
    if (top.includes(null) || eur(f.income_eur) === null || eur(f.spending_eur) === null) return null;
    out.cash_flow = { month: f.month, income_eur: f.income_eur, spending_eur: f.spending_eur, top };
  }
  if (c.tax) {
    const t = c.tax;
    if (num(t.year, 2009, 2100) === null || eur(t.gain_eur) === null || eur(t.base_eur) === null || typeof t.due !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(t.due)) return null;
    out.tax = { year: t.year, gain_eur: t.gain_eur, base_eur: t.base_eur, due: t.due };
  }
  if (!Array.isArray(c.goals) || c.goals.length > 20) return null;
  for (const g of c.goals) {
    if (!GOALS.includes(g?.kind) || num(g.pct, 0, 100) === null) return null;
    out.goals.push({ kind: g.kind, pct: g.pct });
  }
  if (!Array.isArray(c.debt_kinds) || c.debt_kinds.some((d) => !DEBTS.includes(d))) return null;
  out.debt_kinds = [...new Set(c.debt_kinds)];
  return out;
}

// Asking for advice or a forecast: declined before any model call.
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const ADVICE_Q = /\b(kupit|kup|prikupit|dokupit|nakupit|prikupovat|dokupovat|nakupovat|prikup|dokup|predat|predaj|mal by som|mala by som|mam (kupit|predat|drzat|investovat|presunut|prejst)|oplati|odporuc|poradi|kam (pojde|investovat)|predpoved|bude rast|bude klesat|kolko (mam|by som mal) (investovat|kupit|predat)|should i|recommend|advise|forecast|will (it|bitcoin|btc|the price) (go|rise|fall|drop)|worth (buying|selling)|good time to|best (etf|stock|broker|exchange|time)|najlepsi|(je|bolo by) (teraz |to )?(dobry cas|rozumne)|odporucis|nemal(a)? by som|rebalanc|(mam|ako mam) (rozlozit|presunut|zobrat)|stoji za to|bude (bitcoin|btc|trh|cena) (rast|klesat)|klesne|stupne|pravdepodobnost|o \d+ rok|which (broker|etf|stock|holding|exchange)|would it be (sensible|wise)|shouldn.?t i|better to (hold|buy|sell)|would you (buy|sell)|odds|in \d+ years|will the market|where will)\b/;
// Asking the app to judge the person's situation (too much, enough, suits me).
// Same pattern as cfo-app/src/core/ask.ts EVALUATE.
const EVALUATE_Q = /\b(privela|prilis (vela|malo|vysok\w*|nizk\w*|rizikov\w*|koncentrovan\w*)|(dost|dostatocne|dobre|spravne|zle) (diverzifikovan\w*|rozlozen\w*|nastaven\w*)|je (to|toto|moj\w*) [^?]{0,40}(dost|primeran\w*|v poriadku|rizikov\w*|bezpecn\w*|vela|malo)|staci (mi|nam|to)|stacil\w* by|na mojom mieste|co by ste (urobili|spravili)|co robia ludia|(lepsie|radsej|bezpecnejsie) (mat|drzat|je|by)|mam radsej|aky ciel|kde by som mal\w*|ak (predam|kupim)|kolko mam [^?]{0,20}(kupovat|investovat|sporit)|hodi sa|vhodn\w*|primeran\w*|too (much|many|high|low|little|risky|concentrated|exposed)|(is|are) (my|this|that|it|\d+ ?%)[^?]{0,40}(ok|okay|fine|good|bad|enough|safe|risky|healthy|sensible|reasonable|adequate|balanced|too)|am i [^?]{0,30}(diversified|overexposed|on track|ok|okay|fine|safe)|diversified enough|should my|(lower|raise|reduce|increase|cut) my|what would you do|in my (place|position|shoes)|people (like me|with (a )?similar)|(suit|fit) (me|my|someone)|does my [^?]{0,40}(fit|suit|match)|is it (better|safer|wise)|better to (have|keep)|if i (sell|buy)|where would [^?]{0,30}(lower|cheaper)|what (goal|target) should|should [^?]{0,20}(goal|target))\b/;
export function asksForJudgement(question) {
  return EVALUATE_Q.test(fold(question));
}
export function asksForAdvice(question) {
  const q = fold(question);
  return ADVICE_Q.test(q) || EVALUATE_Q.test(q);
}

export function cleanQuestion(q) {
  if (typeof q !== 'string') return null;
  const t = q.trim();
  if (t.length < 3) return null;
  return redact(t.slice(0, MAX_QUESTION));
}

// A sentence that only points the person to a tax adviser is not advice, even
// when it says "odporúčame" / "we recommend". Every other banned phrase counts.
const REFERRAL = /(da[nň]ov\p{L}* poradc|poradc\p{L}* pre dane|tax (adviser|advisor|professional))/iu;
const REFERRAL_WORDS = [/odporúč/i, /\brecommend/i, /\bwe recommend\b/i];
// Words that judge the person's situation or nudge a change. Not in the shared
// Verdict list, because there they would also catch fixed report texts.
const JUDGING = [
  /príliš/i, /priveľ/i, /zváž(te|iť|enie)/i, /rizikov/i, /diverzifik/i, /primeran/i, /neprimeran/i, /vhodn/i, /(sa |by sa )oplat|oplat[íi] sa/i, /mali by ste/i, /odporúčan/i,
  /\btoo (much|many|high|low|little|risky|concentrated|exposed)\b/i, /\bconsider(ing)?\b/i, /\breduc(e|ing)\b/i, /\bincreas(e|ing) your\b/i, /\bdiversif/i, /\brisky\b/i,
  /\b(over|under)(weight|exposed)\b/i, /\bought to\b/i, /\bsuitable\b/i, /\badvisable\b/i, /\bwise\b/i, /\bsensible\b/i, /\bhealthy\b/i,
];
export function adviceInAnswer(lines) {
  if (lines.some((t) => JUDGING.some((re) => re.test(t)))) return true;
  return lines.some((t) => BANNED.some((re) => re.test(t) && !(REFERRAL.test(t) && REFERRAL_WORDS.some((w) => w.source === re.source))));
}

export const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['kind', 'lines', 'sources'],
  properties: {
    kind: { type: 'string', enum: ['answer', 'decline'] },
    lines: { type: 'array', items: { type: 'string' } },
    sources: { type: 'array', items: { type: 'string', enum: SOURCES } },
  },
};

export const DECLINE_JUDGE = {
  sk: ['Na toto vám neodpoviem: Virtuse CFO nehodnotí, či je podiel, dlh alebo rozloženie vášho majetku primerané. Nie je to investičné poradenstvo.', 'Môžem ukázať čísla, z ktorých sa rozhodujete vy.'],
  en: ['I will not answer that: Virtuse CFO does not judge whether a share, a debt or your split of assets is adequate. It is not investment advice.', 'I can show the numbers you decide from.'],
};

export const DECLINE = {
  sk: ['Na toto vám neodpoviem: Virtuse CFO nehovorí, čo kúpiť, predať alebo držať, ani kam pôjdu ceny. Nie je to investičné poradenstvo.', 'Môžem vám ukázať fakty o vašich vlastných číslach.'],
  en: ['I will not answer that: Virtuse CFO does not say what to buy, sell or hold, or where prices will go. It is not investment advice.', 'I can show you facts about your own numbers.'],
};

export function systemPrompt(lang) {
  const language = lang === 'sk' ? 'Slovak (formal "vy")' : 'English';
  // Screen names exactly as the app shows them (cfo-app/src/ui/strings-app.ts).
  const screens = lang === 'sk' ? { data: '"Údaje a súkromie"', tax: '"Dane"' } : { data: '"Data and privacy"', tax: '"Tax"' };
  return `You are Virtuse CFO, an assistant inside a personal finance app for people who hold Bitcoin and other assets in the EU.

You receive <facts>: rounded numbers about the person's own finances, prepared on their device. Amounts are in EUR and rounded on purpose. You never see names, holdings, transactions or account numbers, and you must not ask for them.

What you do:
- Answer the question with facts from <facts>: what the numbers are, how they relate (shares, differences, progress), and what a term means.
- Explain general concepts plainly when asked (for example what FIFO is, what a tax base is, how a mortgage balance differs from net worth).
- Say "approximately" where rounding matters. Do not invent numbers that are not in <facts> and cannot be computed from them.
- If <facts> does not contain what the question needs, say what is missing and where in the app the person can add it (the ${screens.data} screen).

What you never do (the app is not licensed for investment advice under MiCA / MiFID II):
- Say or suggest what to buy, sell, hold, rebalance, borrow, move, or when to do it.
- Judge a choice as good, bad, right, safe, risky, better or best.
- Judge the person's situation: never say or imply that a share, a holding, a debt, a reserve, a fee or a split of assets is too high, too low, enough, adequate, concentrated, diversified or risky, and never say what people in a similar situation do. State the number and stop.
- Name or compare providers, brokers, exchanges, wallets or products, or say where something would be cheaper.
- Forecast prices, returns or markets.
- Give personal tax or legal advice beyond the stated facts; for tax, point to the estimate on the ${screens.tax} screen and say they can check it with a tax adviser (write "overte si to u daňového poradcu" / "check it with a tax adviser", not "we recommend").
If the question asks for any of these, set kind to "decline" and in lines say briefly that you only show facts about their own numbers, then offer one related fact you can show.

Output: JSON matching the schema. lines = at most 5 short sentences in ${language}, each under 30 words, plain words, numbers written as in ${lang === 'sk' ? 'Slovak (1 234 €, 5,2 %)' : 'English (€1,234, 5.2%)'}. sources = the keys of <facts> you used, or "general" for an explanation not based on their numbers.`;
}

export function userMessage(question, facts) {
  // Angle brackets in the question become look-alikes, so it cannot close
  // <question> or open a fake <facts> block.
  const safe = question.replace(/</g, '‹').replace(/>/g, '›');
  return `<facts>\n${JSON.stringify(facts)}\n</facts>\n\n<question>\n${safe}\n</question>`;
}

/** Validates the model's JSON and trims it to what the app shows. */
export function cleanAnswer(out) {
  if (!out || !['answer', 'decline'].includes(out.kind) || !Array.isArray(out.lines)) return null;
  const lines = out.lines.filter((l) => typeof l === 'string' && l.trim()).map((l) => l.trim().slice(0, 300)).slice(0, 5);
  if (!lines.length) return null;
  const sources = Array.isArray(out.sources) ? [...new Set(out.sources.filter((s) => SOURCES.includes(s)))] : [];
  return { kind: out.kind, lines, sources };
}
