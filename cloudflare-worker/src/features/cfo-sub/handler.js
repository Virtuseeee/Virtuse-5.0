// POST /cfo/sub/checkout { plan: 'month'|'year', lang }  -> { url } of a Stripe Checkout Session
// POST /cfo/sub/claim    { session_id, lang }            -> { key, active, plan, until, ends }
// POST /cfo/sub/status   { key }                         -> { active, plan, until, ends }
// POST /cfo/sub/portal   { key, lang }                   -> { url } of the Stripe customer portal
//
// Rules and the key format in domain.js. The key email is sent once per
// subscription, from /claim or from the Stripe webhook, whichever comes first
// (Resend's Idempotency-Key makes the second one a no-op).
// CFO_SUB_KEY_TO (staging) sends every key email to that address instead.

import { clientIp, readJson } from '../../http/request.js';
import { json } from '../../http/responses.js';
import { createStripeClient } from '../../infra/stripe.js';
import { ipHash } from '../../shared/crypto.js';
import WAITLIST_STRINGS from '../../generated/waitlist-strings.js';
import {
  PLANS, SESSION_RE, STATUS_CACHE_S, SUB_CHECKOUTS_PER_HOUR, SUB_LOOKUPS_PER_HOUR, SUB_PREFIX, SUB_TEXT,
  appUrl, checkoutParams, isCfoSession, langOf, makeKey, paidRequired, renderKeyEmail, subIdOfKey, subOn, subView,
} from './domain.js';

const stripeFor = (ctx) => createStripeClient(ctx.env.STRIPE_SECRET_KEY, ctx.fetch);

// Best-effort cache of what Stripe said about one subscription. A refused or
// failed KV call only means one more call to Stripe.
function statusCache(kv) {
  return {
    async get(id) {
      try {
        const raw = await kv.get(`cfo:sub:${id}`);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    async set(id, view) {
      try {
        await kv.put(`cfo:sub:${id}`, JSON.stringify(view), { expirationTtl: STATUS_CACHE_S });
      } catch (e) {
        console.error('cfo-sub: status not cached', e?.name || e);
      }
    },
  };
}

// { active, plan, until, ends } for a key; { active: false, known: false } for
// a key that was not signed here. Throws when Stripe cannot be reached.
export async function keyStatus(ctx, key, { fresh = false } = {}) {
  const { env } = ctx;
  const id = await subIdOfKey(env.CFO_KEY_SECRET, key);
  if (!id) return { active: false, known: false };
  const cache = statusCache(env.RATE_LIMIT_KV);
  if (!fresh) {
    const hit = await cache.get(id);
    if (hit) return { ...hit, known: true, id };
  }
  const r = await stripeFor(ctx).request('GET', `/subscriptions/${encodeURIComponent(id)}`);
  if (r.status === 404) return { active: false, known: false };
  if (!r.ok) throw new Error(`stripe subscription ${r.status}`);
  const view = subView(env, r.data);
  await cache.set(id, view);
  return { ...view, known: true, id, customer: r.data.customer };
}

// Gate for the paid routes (/cfo/ask, /cfo/bank). Resolves null when the
// request may go on, else the response to send. Off unless CFO_PAID=1.
export async function requireSub(ctx, key, lang = 'en') {
  const { env, origin } = ctx;
  if (!paidRequired(env)) return null;
  const L = langOf(lang);
  const need = () => json(402, { error: SUB_TEXT.need[L], code: 'subscription' }, origin);
  if (!subOn(env) || !key) return need();
  try {
    return (await keyStatus(ctx, key)).active ? null : need();
  } catch (e) {
    console.error('cfo-sub: gate', e?.message || e);
    return json(502, { error: SUB_TEXT.fail[L] }, origin);
  }
}

// The email with the key for one paid Checkout Session. Never throws.
export async function sendKeyEmail(ctx, session) {
  const { env, services } = ctx;
  try {
    const buyer = session.customer_details?.email || session.customer_email;
    const to = env.CFO_SUB_KEY_TO || buyer;
    if (!to || !env.CFO_KEY_SECRET) return false;
    const lang = langOf(session.metadata?.lang);
    const key = await makeKey(env.CFO_KEY_SECRET, session.subscription);
    const mail = renderKeyEmail({ lang, key, plan: session.metadata?.plan, operator: (WAITLIST_STRINGS[lang] || WAITLIST_STRINGS.en).operator });
    await services.resend.sendEmail(
      { from: env.RESEND_SEND_FROM || 'Virtuse <plan@virtuse.com>', to: [to], reply_to: 'info@virtuse.com', subject: mail.subject, html: mail.html, tags: [{ name: 'kind', value: 'cfo_sub_key' }] },
      'Resend CFO key email failed',
      { idempotencyKey: `cfo-sub-key-${session.subscription}` },
    );
    return true;
  } catch (e) {
    console.error('cfo-sub: key email', e?.message || e);
    return false;
  }
}

// Called from the Stripe webhook for checkout.session.completed.
export async function onCfoCheckoutCompleted(ctx, session) {
  if (!isCfoSession(session) || !subOn(ctx.env)) return true;
  return sendKeyEmail(ctx, session);
}

export async function handleCfoSub(ctx) {
  const { request, env, origin, path, now } = ctx;
  const parsed = await readJson(request);
  if (!parsed.ok) return json(400, { error: 'Invalid JSON body' }, origin);
  const body = parsed.value || {};
  const lang = langOf(body.lang);
  if (!subOn(env)) return json(503, { error: SUB_TEXT.closed[lang], code: 'closed' }, origin);
  const action = path.slice(SUB_PREFIX.length);
  const day = new Date(now).toISOString().slice(0, 10);
  const limited = async (name, max) => {
    try {
      return await ctx.services.limiter.exceeded(`cfosub:${name}:${await ipHash(clientIp(request), day, env)}`, max, 60 * 60);
    } catch {
      return true;
    }
  };
  const tooMany = () => json(429, { error: SUB_TEXT.tooMany[lang], code: 'rate_limited' }, origin);

  try {
    if (action === 'checkout') {
      const plan = PLANS.includes(body.plan) ? body.plan : null;
      if (!plan) return json(400, { error: 'Invalid plan' }, origin);
      if (await limited('pay', SUB_CHECKOUTS_PER_HOUR)) return tooMany();
      const r = await stripeFor(ctx).request('POST', '/checkout/sessions', checkoutParams(env, origin, plan, lang, request.cf?.country));
      if (!r.ok || !r.data.url) {
        console.error('cfo-sub checkout: stripe', r.status, r.data?.error?.type, r.data?.error?.code, r.data?.error?.param);
        return json(502, { error: SUB_TEXT.checkoutFail[lang] }, origin);
      }
      return json(200, { ok: true, url: r.data.url }, origin);
    }

    if (await limited('look', SUB_LOOKUPS_PER_HOUR)) return tooMany();

    if (action === 'claim') {
      const sid = typeof body.session_id === 'string' ? body.session_id : '';
      if (!SESSION_RE.test(sid)) return json(400, { error: SUB_TEXT.unpaid[lang] }, origin);
      const r = await stripeFor(ctx).request('GET', `/checkout/sessions/${encodeURIComponent(sid)}`);
      if (!r.ok || !isCfoSession(r.data) || r.data.status !== 'complete') return json(402, { error: SUB_TEXT.unpaid[lang] }, origin);
      const key = await makeKey(env.CFO_KEY_SECRET, r.data.subscription);
      const status = await keyStatus(ctx, key, { fresh: true });
      await sendKeyEmail(ctx, r.data);
      return json(200, { key, active: status.active, plan: status.plan, until: status.until, ends: status.ends }, origin);
    }

    if (action === 'status') {
      const s = await keyStatus(ctx, body.key, { fresh: body.fresh === true });
      if (!s.known) return json(404, { error: SUB_TEXT.badKey[lang], code: 'unknown_key' }, origin);
      return json(200, { active: s.active, plan: s.plan, until: s.until, ends: s.ends }, origin);
    }

    if (action === 'portal') {
      const s = await keyStatus(ctx, body.key, { fresh: true });
      if (!s.known || !s.customer) return json(404, { error: SUB_TEXT.badKey[lang], code: 'unknown_key' }, origin);
      const r = await stripeFor(ctx).request('POST', '/billing_portal/sessions', { customer: s.customer, return_url: appUrl(env, origin), locale: lang });
      if (!r.ok || !r.data.url) {
        console.error('cfo-sub portal: stripe', r.status, r.data?.error?.type, r.data?.error?.code);
        return json(502, { error: SUB_TEXT.fail[lang] }, origin);
      }
      return json(200, { url: r.data.url }, origin);
    }

    return json(404, { error: 'Not found' }, origin);
  } catch (e) {
    console.error('cfo-sub: ' + (e?.message || e?.name || 'error'));
    return json(502, { error: SUB_TEXT.fail[lang] }, origin);
  }
}
