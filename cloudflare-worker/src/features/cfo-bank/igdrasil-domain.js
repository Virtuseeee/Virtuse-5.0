// Pure mapping from Igdrasil answers to the shapes the CFO app already reads
// from the Enable Banking path (domain.js): accounts, balance, transactions.
// What the bank returns passes through in memory; nothing is stored or logged.

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const cleanUuid = (v) => (typeof v === 'string' && UUID.test(v) ? v.toLowerCase() : null);

const tail = (iban) => (typeof iban === 'string' && iban.length >= 4 ? iban.replace(/\s+/g, '').slice(-4) : null);
// Bank texts use backslashes as field separators ("Zalando\\ \\Berlin\\").
const one = (s) => (typeof s === 'string' ? s.replace(/\\+/g, ' ').replace(/\s+/g, ' ').trim() : '');

// Bank connection session -> what the app needs after the return.
// status: created | connected | failed | expired; connection.status: active | revoked | expired.
export function connectionView(raw) {
  if (!raw || typeof raw.id !== 'string') return null;
  return {
    connection_id: raw.id,
    status: String(raw.status || ''),
    failure: typeof raw.failure_code === 'string' ? raw.failure_code : null,
    bank: { name: String(raw.bank?.name || ''), country: String(raw.bank?.country || '') },
    active: raw.connection?.status === 'active',
    valid_until: typeof raw.connection?.consent_expires_at === 'string' ? raw.connection.consent_expires_at : null,
  };
}

// Igdrasil names an account "Transaction account · ••6334"; the tail is shown separately.
const accountName = (a) => one(a.product || a.name).replace(/\s*·\s*••\d{2,6}$/, '').slice(0, 80);

export function accountView(a) {
  if (!a || typeof a.id !== 'string') return null;
  return {
    uid: a.id,
    key: a.id,
    name: accountName(a),
    iban_tail: tail(a.iban),
    currency: typeof a.currency === 'string' ? a.currency : null,
    bank: String(a.bank_name || ''),
    synced_at: typeof a.feed?.last_synced_at === 'string' ? a.feed.last_synced_at : null,
  };
}

export const accountList = (raw) => (Array.isArray(raw?.data) ? raw.data : []).map(accountView).filter(Boolean);

// Booked balance first, then available. null until the first sync has a balance.
export function balanceView(a) {
  for (const [b, type] of [[a?.balance, 'booked'], [a?.available_balance, 'available']]) {
    const amount = parseFloat(b?.amount);
    if (b && Number.isFinite(amount)) return { amount, currency: String(b.currency || a.currency || ''), type, date: DATE.test(b.date || '') ? b.date : null };
  }
  return null;
}

// Description: counterparty, then the first line of the bank text, without repeats.
export function txView(t) {
  const amount = parseFloat(t?.amount);
  const date = t?.date || t?.value_date;
  if (!Number.isFinite(amount) || typeof date !== 'string' || !DATE.test(date)) return null;
  const firstLine = typeof t.description === 'string' ? t.description.split('\n')[0] : '';
  const parts = [];
  for (const p of [t.counterparty, firstLine, t.reference]) {
    const v = one(p);
    if (v && !parts.some((x) => x.toLowerCase().includes(v.toLowerCase()) || v.toLowerCase().includes(x.toLowerCase()))) parts.push(v);
  }
  return { date, amount, currency: String(t.currency || ''), description: parts.join(' · ').slice(0, 200) };
}

// Pages of GET bank-transactions -> { txs, more }. Booked rows only; pending
// rows come from a separate endpoint and are only counted.
export function txList(pages) {
  const txs = [];
  for (const p of pages) for (const raw of Array.isArray(p?.data) ? p.data : []) {
    const t = txView(raw);
    if (t) txs.push(t);
  }
  const last = pages[pages.length - 1];
  return { txs, more: Boolean(last?.has_more) };
}

export const nextCursor = (page) => (page?.has_more && typeof page.next_cursor === 'string' && page.next_cursor ? page.next_cursor : null);

// Error code Igdrasil returned ({ error: { code } }), or a fixed word. Never bank data.
export function igError(res) {
  const code = res?.body?.error?.code;
  return typeof code === 'string' && /^[a-z0-9_]{2,60}$/i.test(code) ? code : `HTTP_${res?.status || 0}`;
}
