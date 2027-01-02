// POST /cfo/bank/banks    { country }                       -> { banks: [...] }
// POST /cfo/bank/start    { aspsp:{name,country}, psu_type, state, max_consent_s, lang } -> { url }
// POST /cfo/bank/session  { code }                          -> { session_id, valid_until, aspsp, accounts }
// POST /cfo/bank/data     { session_id, account, date_from }  -> { balance, txs, pending }
// POST /cfo/bank/end      { session_id }                    -> { ok }
//
// Read-only bridge between the CFO app and Enable Banking (account
// information). The Worker signs the calls and stores nothing: the session id
// lives only in the user's encrypted profile, and balances and transactions
// pass through in memory on their way to the device.
//
// Vars: CFO_BANK_ENABLED = "1" opens it; CFO_BANK_PER_IP_DAY (default 120);
// CFO_BANK_REDIRECT_URL (default: /cfo/ on the calling site);
// CFO_BANK_PROVIDER = "igdrasil" switches to Igdrasil (igdrasil-handler.js),
// anything else keeps Enable Banking.
// Enable Banking: EB_APP_ID (var), EB_PRIVATE_KEY (secret).
// Igdrasil: IGD_CLIENT_ID (var), IGD_CLIENT_SECRET (secret), CFO_KEY_SECRET.

import { clientIp, readJson } from '../../http/request.js';
import { json } from '../../http/responses.js';
import { ipHash } from '../../shared/crypto.js';
import { createEnableBanking } from '../../infra/enable-banking.js';
import { requireSub } from '../cfo-sub/handler.js';
import { handleIgdrasil, igdrasilReady } from './igdrasil-handler.js';
import { MAX_TX_PAGES, bankList, cleanCode, cleanCountry, cleanDate, cleanId, cleanStart, ebError, pickBalance, sessionView, txList } from './domain.js';

export const BANK_PREFIX = '/cfo/bank/';

const bad = (origin, what) => json(400, { error: 'bad_request', field: what }, origin);
const upstream = (origin, res) => json(502, { error: 'bank', code: ebError(res) }, origin);

export async function handleCfoBank(ctx) {
  const { request, env, origin, now, path, fetch: fetchImpl, services } = ctx;
  const igdrasil = env.CFO_BANK_PROVIDER === 'igdrasil';
  const ready = igdrasil ? igdrasilReady(env) : Boolean(env.EB_APP_ID && env.EB_PRIVATE_KEY);
  if (env.CFO_BANK_ENABLED !== '1' || !ready) return json(503, { error: 'closed' }, origin);
  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: 'Invalid JSON body' }, origin);
  const body = parsed.value || {};

  const ip = clientIp(request);
  const day = new Date(now).toISOString().slice(0, 10);
  const ipKey = `cfobank:ip:${await ipHash(ip, day, env)}`;
  if (await services.limiter.exceeded(ipKey, parseInt(env.CFO_BANK_PER_IP_DAY || '120', 10), 86_400)) return json(429, { error: 'limit' }, origin);

  // Paid part (CFO_PAID=1). Disconnecting a bank (end) is always allowed.
  if (path.slice(BANK_PREFIX.length) !== 'end') {
    const gate = await requireSub(ctx, body.key, body.lang);
    if (gate) return gate;
  }

  if (igdrasil) {
    try {
      return await handleIgdrasil(ctx, path.slice(BANK_PREFIX.length), body);
    } catch (e) {
      console.error('cfo-bank igdrasil: ' + (e?.name || 'error'));
      return json(502, { error: 'bank', code: e?.name === 'IgdrasilAuthError' ? 'AUTH' : 'NETWORK' }, origin);
    }
  }

  const eb = createEnableBanking({ appId: env.EB_APP_ID, privateKey: env.EB_PRIVATE_KEY, fetchImpl, now });
  const psu = { ip: ip === 'unknown' ? null : ip, ua: request.headers.get('User-Agent') || '' };
  const action = path.slice(BANK_PREFIX.length);

  try {
    if (action === 'banks') {
      const country = cleanCountry(body.country);
      if (!country) return bad(origin, 'country');
      const res = await eb.call('GET', '/aspsps', { query: { country, service: 'AIS' } });
      if (!res.ok) return upstream(origin, res);
      return json(200, { banks: bankList(res.body) }, origin);
    }

    if (action === 'start') {
      const s = cleanStart(body);
      if (!s) return bad(origin, 'start');
      const validUntil = new Date(now + s.maxConsentS * 1000).toISOString();
      const res = await eb.call('POST', '/auth', {
        body: {
          access: { valid_until: validUntil, balances: true, transactions: true },
          aspsp: { name: s.name, country: s.country },
          state: s.state,
          redirect_url: env.CFO_BANK_REDIRECT_URL || `${origin}/cfo/`,
          psu_type: s.psuType,
          language: s.lang,
        },
      });
      if (!res.ok || typeof res.body?.url !== 'string' || !res.body.url.startsWith('https://')) return upstream(origin, res);
      return json(200, { url: res.body.url }, origin);
    }

    if (action === 'session') {
      const code = cleanCode(body.code);
      if (!code) return bad(origin, 'code');
      const res = await eb.call('POST', '/sessions', { body: { code } });
      const view = res.ok ? sessionView(res.body) : null;
      if (!view) return upstream(origin, res);
      return json(200, view, origin);
    }

    if (action === 'data') {
      const sessionId = cleanId(body.session_id);
      const account = cleanId(body.account);
      if (!sessionId || !account) return bad(origin, 'account');
      const from = cleanDate(body.date_from) || new Date(now - 90 * 86400_000).toISOString().slice(0, 10);
      const bal = await eb.call('GET', `/accounts/${account}/balances`, { psu });
      if (!bal.ok) return json(bal.status === 401 || bal.status === 403 || bal.status === 404 ? 410 : 502, { error: 'bank', code: ebError(bal) }, origin);
      const pages = [];
      let key = null;
      for (let i = 0; i < MAX_TX_PAGES; i++) {
        const res = await eb.call('GET', `/accounts/${account}/transactions`, { psu, query: { date_from: from, continuation_key: key } });
        if (!res.ok) return upstream(origin, res);
        pages.push(res.body);
        key = typeof res.body?.continuation_key === 'string' && res.body.continuation_key ? res.body.continuation_key : null;
        if (!key) break;
      }
      const { txs, pending } = txList(pages);
      return json(200, { balance: pickBalance(bal.body), txs, pending, more: Boolean(key), date_from: from }, origin);
    }

    if (action === 'end') {
      const sessionId = cleanId(body.session_id);
      if (!sessionId) return bad(origin, 'session_id');
      const res = await eb.call('DELETE', `/sessions/${sessionId}`);
      return json(200, { ok: res.ok || res.status === 404 }, origin);
    }

    return json(404, { error: 'Not found' }, origin);
  } catch (e) {
    console.error('cfo-bank: ' + (e?.name || 'error'));
    return json(502, { error: 'bank', code: 'NETWORK' }, origin);
  }
}
