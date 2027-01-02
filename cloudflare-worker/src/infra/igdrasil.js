// Igdrasil Connect API adapter (bank data, read-only).
// Docs: https://developer.igdrasil.se/api/igdrasil-public-api
//
// A partner app gets an access token with OAuth client_credentials (client id
// + secret, HTTP Basic). The id is IGD_CLIENT_ID and the secret the Wrangler
// secret IGD_CLIENT_SECRET. Tokens live 15 minutes and are kept in memory per
// isolate, never stored. Nothing here stores or logs what the bank returns.
//
// Each CFO user is one Igdrasil "company" (external_ref = our anonymous id,
// no name, no registration). Bank links are created for it with
// psu_type "personal"; deleting the company erases everything Igdrasil holds.

export const IGD_API = 'https://accounting.igdrasil.se/api/v1';
const TOKEN_MARGIN_S = 60;

// clientId -> { token, exp } (ms). Shared by requests in the same isolate.
const tokenCache = new Map();
export const _resetTokenCache = () => tokenCache.clear();

const basic = (id, secret) => 'Basic ' + btoa(`${id}:${secret}`);

export function createIgdrasil({ clientId, clientSecret, fetchImpl, now, newId = () => crypto.randomUUID() }) {
  async function token(force = false) {
    const hit = tokenCache.get(clientId);
    if (!force && hit && hit.exp > now) return hit.token;
    const res = await fetchImpl(`${IGD_API}/oauth/token`, {
      method: 'POST',
      headers: { Authorization: basic(clientId, clientSecret), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: 'grant_type=client_credentials',
    });
    let body = null;
    try { body = await res.json(); } catch { body = null; }
    if (!res.ok || typeof body?.access_token !== 'string') {
      const err = new Error('igdrasil token');
      err.name = 'IgdrasilAuthError';
      err.status = res.status;
      throw err;
    }
    const life = Number.isFinite(body.expires_in) ? body.expires_in : 900;
    tokenCache.set(clientId, { token: body.access_token, exp: now + Math.max(0, life - TOKEN_MARGIN_S) * 1000 });
    return body.access_token;
  }

  // Returns { ok, status, body } and never throws for an HTTP error.
  // Writes get a fresh Idempotency-Key; a 401 gets one retry with a new token.
  async function call(method, path, { body, query } = {}) {
    const url = new URL(IGD_API + path);
    for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    const send = async (tok) => {
      const headers = { Authorization: `Bearer ${tok}`, Accept: 'application/json' };
      if (body) headers['Content-Type'] = 'application/json';
      if (method === 'POST') headers['Idempotency-Key'] = newId();
      return fetchImpl(url.toString(), { method, headers, body: body ? JSON.stringify(body) : undefined });
    };
    let res = await send(await token());
    if (res.status === 401) res = await send(await token(true));
    let parsed = null;
    try { parsed = await res.json(); } catch { parsed = null; }
    return { ok: res.ok, status: res.status, body: parsed, headers: { retryAfter: res.headers?.get?.('Retry-After') || null } };
  }

  const co = (companyId) => `/external/companies/${encodeURIComponent(companyId)}`;

  return {
    call,
    token,
    // Same external_ref answers the company created the first time.
    ensureCompany: (externalRef, name = 'Virtuse CFO user') => call('POST', '/external/companies', { body: { external_ref: externalRef, name } }),
    deleteCompany: (companyId) => call('DELETE', co(companyId)),
    createLink: (companyId, { returnUrl, bank = null, timesPerDay = 4 }) =>
      call('POST', `${co(companyId)}/bank-connections`, {
        body: { return_url: returnUrl, psu_type: 'personal', accounts: 'ask', times_per_day: timesPerDay, ...(bank ? { bank } : {}) },
      }),
    getConnection: (companyId, connectionId) => call('GET', `${co(companyId)}/bank-connections/${encodeURIComponent(connectionId)}`),
    endConnection: (companyId, connectionId) => call('DELETE', `${co(companyId)}/bank-connections/${encodeURIComponent(connectionId)}`),
    refresh: (companyId, connectionId) => call('POST', `${co(companyId)}/bank-connections/${encodeURIComponent(connectionId)}/refresh`, { body: {} }),
    listAccounts: (companyId) => call('GET', `${co(companyId)}/bank-accounts`),
    getAccount: (companyId, accountId) => call('GET', `${co(companyId)}/bank-accounts/${encodeURIComponent(accountId)}`),
    listTransactions: (companyId, { accountId, fromDate, cursor, limit = 100 } = {}) =>
      call('GET', `${co(companyId)}/bank-transactions`, { query: { bank_account_id: accountId, from_date: fromDate, starting_after: cursor, limit } }),
    listPending: (companyId, accountId) => call('GET', `${co(companyId)}/bank-transactions/pending`, { query: { bank_account_id: accountId } }),
  };
}
