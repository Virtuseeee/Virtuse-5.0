// The /cfo/bank/* routes when CFO_BANK_PROVIDER = "igdrasil".
//
// Same five routes and answer shapes as the Enable Banking path, so the app
// changes little:
//   banks   -> { banks: [], hosted: true }   Igdrasil shows its own bank picker
//   start   { aspsp?, lang }                  -> { url, connection_id }
//   session { connection_id }                 -> { session_id, valid_until, aspsp, accounts }
//   data    { account, date_from }            -> { balance, txs, pending, more, date_from }
//   end     { session_id, erase? }            -> { ok }
//
// Each subscriber is one Igdrasil "company". Its external_ref is an HMAC of the
// Stripe subscription id (never the key, never a name), so the same
// subscription finds the same company on any device, and the Worker works out
// the company itself on every call: a user can only reach their own accounts.
// The Worker stores nothing; Igdrasil keeps the fetched data until the
// connection is erased (end with erase: true deletes the company).

import { json } from '../../http/responses.js';
import { hmacSha256Hex } from '../../shared/crypto.js';
import { createIgdrasil } from '../../infra/igdrasil.js';
import { subIdOfKey } from '../cfo-sub/domain.js';
import { cleanCountry, cleanDate, MAX_TX_PAGES } from './domain.js';
import { accountList, balanceView, cleanUuid, connectionView, igError, nextCursor, txList } from './igdrasil-domain.js';

export const igdrasilReady = (env) => Boolean(env.IGD_CLIENT_ID && env.IGD_CLIENT_SECRET && env.CFO_KEY_SECRET);

export async function companyRef(secret, subId) {
  return `vcfo-${(await hmacSha256Hex(secret, `igdrasil-ref:${subId}`)).slice(0, 32)}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Retry-After in seconds, capped so a request never waits long.
const retryAfterMs = (res) => Math.min(Math.max(Number(res.headers?.retryAfter) || 2, 1), 5) * 1000;

const bad = (origin, what) => json(400, { error: 'bad_request', field: what }, origin);
const upstream = (origin, res) => json(502, { error: 'bank', code: igError(res) }, origin);

export async function handleIgdrasil(ctx, action, body) {
  const { env, origin, now, fetch: fetchImpl } = ctx;

  if (action === 'banks') return json(200, { banks: [], hosted: true }, origin);

  // The key's signature names the subscription; whether it is still paid was
  // checked by the gate (end works for a lapsed one too, to let people leave).
  const subId = await subIdOfKey(env.CFO_KEY_SECRET, body.key);
  if (!subId) return json(402, { error: 'subscription', code: 'subscription' }, origin);

  const igd = createIgdrasil({ clientId: env.IGD_CLIENT_ID, clientSecret: env.IGD_CLIENT_SECRET, fetchImpl, now });
  const co = await igd.ensureCompany(await companyRef(env.CFO_KEY_SECRET, subId));
  const companyId = co.ok ? cleanUuid(co.body?.id) : null;
  if (!companyId) return upstream(origin, co);

  if (action === 'start') {
    let bank = null;
    if (body.aspsp != null) {
      const name = typeof body.aspsp?.name === 'string' ? body.aspsp.name.trim() : '';
      const country = cleanCountry(body.aspsp?.country);
      if (!name || name.length > 120 || !country) return bad(origin, 'aspsp');
      bank = { name, country };
    }
    const res = await igd.createLink(companyId, { returnUrl: env.CFO_BANK_REDIRECT_URL || `${origin}/cfo/`, bank });
    const url = res.body?.url;
    if (!res.ok || typeof url !== 'string' || !url.startsWith('https://')) return upstream(origin, res);
    return json(200, { url, connection_id: res.body.id }, origin);
  }

  if (action === 'session') {
    const connectionId = cleanUuid(body.connection_id);
    if (!connectionId) return bad(origin, 'connection_id');
    const res = await igd.getConnection(companyId, connectionId);
    if (res.status === 404 || res.status === 403) return json(410, { error: 'bank', code: 'not_found' }, origin);
    const view = res.ok ? connectionView(res.body) : null;
    if (!view) return upstream(origin, res);
    if (view.status !== 'connected' || !view.active) return json(409, { error: 'bank', code: view.failure || view.status || 'not_connected' }, origin);
    const acc = await igd.listAccounts(companyId);
    if (!acc.ok) return upstream(origin, acc);
    return json(200, { session_id: view.connection_id, valid_until: view.valid_until, aspsp: view.bank, accounts: accountList(acc.body) }, origin);
  }

  if (action === 'data') {
    const account = cleanUuid(body.account);
    if (!account) return bad(origin, 'account');
    const from = cleanDate(body.date_from) || new Date(now - 90 * 86400_000).toISOString().slice(0, 10);
    const acc = await igd.getAccount(companyId, account);
    if (acc.status === 404 || acc.status === 403) return json(410, { error: 'bank', code: 'not_found' }, origin);
    if (!acc.ok) return upstream(origin, acc);
    const feed = acc.body?.feed?.status;
    if (feed && feed !== 'active') return json(410, { error: 'bank', code: `feed_${String(feed).replace(/[^a-z_]/gi, '').slice(0, 30)}` }, origin);
    const pages = [];
    let cursor = null;
    for (let i = 0; i < MAX_TX_PAGES; i++) {
      const res = await igd.listTransactions(companyId, { accountId: account, fromDate: from, cursor });
      if (!res.ok) return upstream(origin, res);
      pages.push(res.body);
      cursor = nextCursor(res.body);
      if (!cursor) break;
    }
    const pend = await igd.listPending(companyId, account);
    const pending = pend.ok && Array.isArray(pend.body?.data) ? pend.body.data.length : 0;
    const { txs, more } = txList(pages);
    return json(200, { balance: balanceView(acc.body), txs, pending, more, date_from: from }, origin);
  }

  if (action === 'end') {
    const connectionId = cleanUuid(body.session_id);
    if (!connectionId && body.erase !== true) return bad(origin, 'session_id');
    // Erase: deleting the company removes every account and transaction Igdrasil
    // holds and withdraws the bank consent itself. Right after a connection was
    // ended Igdrasil may answer 409 for a moment, so delete first and retry once.
    if (body.erase === true) {
      let del = await igd.deleteCompany(companyId);
      if (del.status === 409) {
        await (ctx.sleep || sleep)(retryAfterMs(del));
        del = await igd.deleteCompany(companyId);
      }
      if (del.ok || del.status === 404) return json(200, { ok: true, erased: true }, origin);
      console.error('cfo-bank igdrasil: erase ' + igError(del));
      // Not erased: at least stop the bank feed.
      if (connectionId) await igd.endConnection(companyId, connectionId);
      return json(200, { ok: false, erased: false, code: igError(del) }, origin);
    }
    const res = await igd.endConnection(companyId, connectionId);
    return json(200, { ok: res.ok || res.status === 404 }, origin);
  }

  return json(404, { error: 'Not found' }, origin);
}
