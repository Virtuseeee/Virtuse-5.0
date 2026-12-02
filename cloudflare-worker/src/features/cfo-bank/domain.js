// Pure rules for the CFO bank link: input checks and the shapes sent back to
// the app. What the bank returns passes through in memory and is reduced to
// what the app needs; nothing is stored or logged.

export const MAX_CONSENT_S = 90 * 86400;
export const MAX_TX_PAGES = 10;

const UUIDISH = /^[A-Za-z0-9-]{8,64}$/;
const COUNTRY = /^[A-Z]{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATE = /^[A-Za-z0-9_-]{16,64}$/;

export const cleanCountry = (v) => (typeof v === 'string' && COUNTRY.test(v) ? v : null);
export const cleanId = (v) => (typeof v === 'string' && UUIDISH.test(v) ? v : null);
export const cleanDate = (v) => (typeof v === 'string' && DATE.test(v) ? v : null);

export function cleanStart(body) {
  const b = body || {};
  const name = typeof b.aspsp?.name === 'string' ? b.aspsp.name.trim() : '';
  const country = cleanCountry(b.aspsp?.country);
  const psuType = b.psu_type === 'business' ? 'business' : b.psu_type === 'personal' ? 'personal' : null;
  const state = typeof b.state === 'string' && STATE.test(b.state) ? b.state : null;
  if (!name || name.length > 120 || !country || !psuType || !state) return null;
  const max = Number.isFinite(b.max_consent_s) && b.max_consent_s > 0 ? Math.min(b.max_consent_s, MAX_CONSENT_S) : MAX_CONSENT_S;
  return { name, country, psuType, state, maxConsentS: max, lang: b.lang === 'sk' ? 'sk' : 'en' };
}

export const cleanCode = (v) => (typeof v === 'string' && v.length >= 4 && v.length <= 1024 && /^[\x21-\x7e]+$/.test(v) ? v : null);

export function bankList(raw) {
  const list = Array.isArray(raw?.aspsps) ? raw.aspsps : [];
  return list
    .filter((a) => typeof a?.name === 'string' && typeof a?.country === 'string')
    .map((a) => ({
      name: a.name,
      country: a.country,
      psu_types: Array.isArray(a.psu_types) ? a.psu_types.filter((t) => t === 'personal' || t === 'business') : ['personal'],
      max_consent_s: Number.isFinite(a.maximum_consent_validity) ? a.maximum_consent_validity : null,
      sandbox: Boolean(a.sandbox),
      beta: Boolean(a.beta),
    }))
    .sort((x, y) => x.name.localeCompare(y.name));
}

const tail = (iban) => (typeof iban === 'string' && iban.length >= 4 ? iban.replace(/\s+/g, '').slice(-4) : null);

export function sessionView(raw) {
  if (!raw || typeof raw.session_id !== 'string') return null;
  const accounts = (Array.isArray(raw.accounts) ? raw.accounts : [])
    .filter((a) => typeof a?.uid === 'string')
    .map((a) => ({
      uid: a.uid,
      key: typeof a.identification_hash === 'string' ? a.identification_hash.slice(0, 64) : a.uid,
      // Product or details first: `name` is often the holder's name, not the account's.
      name: String(a.product || a.details || a.name || '').replace(/\s+/g, ' ').trim().slice(0, 80),
      iban_tail: tail(a.account_id?.iban),
      currency: typeof a.currency === 'string' ? a.currency : null,
    }));
  return {
    session_id: raw.session_id,
    valid_until: typeof raw.access?.valid_until === 'string' ? raw.access.valid_until : null,
    aspsp: { name: String(raw.aspsp?.name || ''), country: String(raw.aspsp?.country || '') },
    accounts,
  };
}

const BALANCE_ORDER = ['CLBD', 'ITBD', 'CLAV', 'ITAV', 'XPCD', 'OPBD', 'OPAV', 'INFO', 'OTHR'];

export function pickBalance(raw) {
  const list = (Array.isArray(raw?.balances) ? raw.balances : []).filter((b) => b?.balance_amount && Number.isFinite(parseFloat(b.balance_amount.amount)));
  if (!list.length) return null;
  const rank = (t) => {
    const i = BALANCE_ORDER.indexOf(t);
    return i < 0 ? BALANCE_ORDER.length : i;
  };
  const b = [...list].sort((x, y) => rank(x.balance_type) - rank(y.balance_type))[0];
  return { amount: parseFloat(b.balance_amount.amount), currency: String(b.balance_amount.currency || ''), type: String(b.balance_type || ''), date: b.reference_date || (b.last_change_date_time || '').slice(0, 10) || null };
}

export function txView(t) {
  const amount = parseFloat(t?.transaction_amount?.amount);
  if (!Number.isFinite(amount)) return null;
  const date = t.booking_date || t.value_date || t.transaction_date;
  if (!cleanDate(date)) return null;
  const out = t.credit_debit_indicator === 'DBIT';
  const party = out ? t.creditor?.name : t.debtor?.name;
  const info = Array.isArray(t.remittance_information) ? t.remittance_information.join(' ') : '';
  const parts = [];
  for (const p of [party, info, t.bank_transaction_code?.description]) {
    const v = typeof p === 'string' ? p.replace(/\s+/g, ' ').trim() : '';
    if (v && !parts.some((x) => x.toLowerCase() === v.toLowerCase())) parts.push(v);
  }
  const description = parts.join(' · ').slice(0, 200);
  return { date, amount: out ? -Math.abs(amount) : Math.abs(amount), currency: String(t.transaction_amount.currency || ''), description, status: String(t.status || '') };
}

export function txList(pages) {
  const txs = [];
  let pending = 0;
  for (const p of pages) {
    for (const raw of Array.isArray(p?.transactions) ? p.transactions : []) {
      const t = txView(raw);
      if (!t) continue;
      if (t.status && t.status !== 'BOOK') { pending++; continue; }
      txs.push({ date: t.date, amount: t.amount, currency: t.currency, description: t.description });
    }
  }
  return { txs, pending };
}

// Error code Enable Banking returned, or a fixed word. Never bank data.
export function ebError(res) {
  const code = res?.body?.error;
  return typeof code === 'string' && /^[A-Z0-9_]{2,60}$/.test(code) ? code : `HTTP_${res?.status || 0}`;
}
