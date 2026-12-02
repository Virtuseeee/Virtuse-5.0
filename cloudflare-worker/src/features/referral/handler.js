// Brief referral program: the use cases. See domain.js for the rules, store.js for the keys.
//
//   createReferrals(...).linkFor(email, lang)   personal invite URL (welcome email, invite page)
//   createReferrals(...).credit(email, ref)     a brand-new Brief contact signed up with a code
//   createReferrals(...).forget(email)          the referrer left the Brief
//   handleBriefInvite                           POST /brief/invite { email, hp, lang, turnstile? }
//   runReferrals                                daily cron: confirm after 7 days, hand out rewards
//
// Nothing here may break a Brief sign-up: callers catch and log every error.

import { EMAIL_MAX_LENGTH, EMAIL_RE, SIGNUP_MAX_BYTES } from '../../config.js';
import { clientIp, readJson } from '../../http/request.js';
import { json } from '../../http/responses.js';
import { createStripeClient } from '../../infra/stripe.js';
import { unsubscribeUrl } from '../newsletter/unsubscribe-link.js';
import {
  CRON_MAX_REFERRERS, PENDING_MAX_DAYS, REFERRAL_CODE_RE, REFERRAL_HOLD_DAYS,
  inviteUrl, needsCron, progress, referralCode, referralLang, rewardsEarned,
} from './domain.js';
import { renderLinkEmail, renderRewardEmail } from './emails.js';
import { createReferralStore } from './store.js';

const DAY_MS = 86400 * 1000;
const lower = (e) => String(e).trim().toLowerCase();

export function createReferrals({ env, resend }) {
  const store = createReferralStore(env.RATE_LIMIT_KV);
  const secret = env.UNSUB_SECRET;
  const from = () => env.RESEND_SEND_FROM || env.RESEND_FROM_EMAIL;

  async function linkFor(email, lang) {
    const code = await referralCode(secret, email);
    const rec = await store.ensure(code, email, lang);
    return { code, url: inviteUrl(code, rec.lang), rec };
  }

  return {
    store,
    linkFor,

    // Returns true when the sign-up was recorded as a pending referral.
    async credit(email, ref) {
      if (typeof ref !== 'string' || !REFERRAL_CODE_RE.test(ref)) return false;
      const rec = await store.get(ref);
      if (!rec) return false; // unknown code
      if (lower(rec.email) === lower(email)) return false; // own link
      if (await store.referredBy(email)) return false; // counted before
      rec.pending.push({ email, at: Date.now() });
      await store.put(ref, rec);
      await store.markReferred(email, ref);
      await store.addToIndex(ref);
      return true;
    },

    async forget(email) {
      await store.remove(await referralCode(secret, email));
    },

    async sendLink(email, lang) {
      const { url, rec } = await linkFor(email, lang);
      const mail = renderLinkEmail({ lang: rec.lang, url, progress: progress(rec), unsubscribeUrl: await unsubscribeUrl(secret, email) });
      await resend.sendEmail({ from: from(), to: [email], subject: mail.subject, html: mail.html, tags: [{ name: 'kind', value: 'brief_referral_link' }] }, 'Resend referral link failed');
    },
  };
}

// POST /brief/invite: emails a subscriber their link and count. The answer is the same
// whether or not the address is on the list, so the form cannot be used to test addresses.
export async function handleBriefInvite({ request, env, origin, services }) {
  const body = await readJson(request, SIGNUP_MAX_BYTES);
  if (body.tooLarge) return json(413, { error: 'Request too large.' }, origin);
  if (!body.ok) return json(400, { error: 'Invalid JSON body' }, origin);
  const { email, hp, lang, turnstile } = body.value || {};
  if (hp) return json(200, { ok: true }, origin);
  if (!email || typeof email !== 'string' || email.length > EMAIL_MAX_LENGTH || !EMAIL_RE.test(email)) {
    return json(400, { error: 'Please enter a valid email address.' }, origin);
  }
  const blocked = await services.captcha(request, turnstile, origin);
  if (blocked) return blocked;
  if (env.SUBSCRIBE_DRY_RUN === '1') return json(200, { ok: true, dryRun: true }, origin);
  if (await services.signupLimited(clientIp(request))) return json(429, { error: 'Too many attempts. Please try again later.' }, origin);
  if (await services.emailCap.exceeded('forms')) return json(429, { error: 'Too many requests right now. Please try again in an hour.', code: 'busy' }, origin);
  try {
    const contact = await services.resend.getContact(email);
    if (contact && contact.unsubscribed !== true) await services.referrals.sendLink(email, referralLang(lang));
    return json(200, { ok: true }, origin);
  } catch (e) {
    console.error(e);
    return json(502, { error: 'Something went wrong. Please try again in a moment.' }, origin);
  }
}

// A single-use Stripe promotion code for one free month, when Virtuse CFO paid plans exist:
// CFO_REFERRAL_COUPON_ID names a Stripe coupon (100 % off, duration "once") on the CFO price.
// Without it the reward is recorded and the code goes out on a later run.
async function promotionCode(env, fetchImpl, code, index) {
  if (!env.CFO_REFERRAL_COUPON_ID || !env.STRIPE_SECRET_KEY) return null;
  const stripe = createStripeClient(env.STRIPE_SECRET_KEY, fetchImpl);
  const r = await stripe.request('POST', '/promotion_codes', {
    coupon: env.CFO_REFERRAL_COUPON_ID,
    max_redemptions: 1,
    metadata: { source: 'brief_referral', ref: code, reward: String(index + 1) },
  }, `brief-ref-${code}-${index}`);
  if (!r.ok || !r.data?.code) throw new Error(`Stripe promotion code failed (status ${r.status})`);
  return r.data.code;
}

// Daily cron. Never throws; returns a small summary for the logs and tests.
export async function runReferrals({ env, now, fetch: fetchImpl, services }) {
  const summary = { checked: 0, confirmed: 0, dropped: 0, rewards: 0, codes: 0, errors: 0 };
  if (!env.RATE_LIMIT_KV || !env.UNSUB_SECRET) return summary;
  const { store } = services.referrals;
  const resend = services.resend;
  let codes;
  try { codes = await store.index(); } catch (e) { console.error(e); return { ...summary, errors: 1 }; }
  const keep = [];
  for (const code of codes.slice(0, CRON_MAX_REFERRERS)) {
    try {
      const rec = await store.get(code);
      if (!rec) continue;
      summary.checked++;
      const still = [];
      for (const p of rec.pending) {
        const age = now - p.at;
        if (age < REFERRAL_HOLD_DAYS * DAY_MS) { still.push(p); continue; }
        const contact = await resend.getContact(p.email);
        if (contact && contact.unsubscribed !== true) { rec.confirmed++; summary.confirmed++; }
        else if (age > PENDING_MAX_DAYS * DAY_MS || contact) { summary.dropped++; }
        else still.push(p); // not found yet: Resend may lag; retry until PENDING_MAX_DAYS
      }
      rec.pending = still;
      while (rec.rewards.length < rewardsEarned(rec.confirmed)) { rec.rewards.push({ at: now }); summary.rewards++; }
      for (let i = 0; i < rec.rewards.length; i++) {
        const r = rec.rewards[i];
        if (!r.code) {
          const c = await promotionCode(env, fetchImpl, code, i);
          if (c) { r.code = c; r.sent = false; summary.codes++; }
        }
        // One email when the reward is earned (without a code while CFO is not open),
        // one more when the code exists.
        const stage = r.code ? 'code' : 'earned';
        if (r.sent === stage || r.sent === true) continue;
        const mail = renderRewardEmail({ lang: rec.lang, confirmed: rec.confirmed, code: r.code || null, url: inviteUrl(code, rec.lang), unsubscribeUrl: await unsubscribeUrl(env.UNSUB_SECRET, rec.email) });
        await resend.sendEmail(
          { from: env.RESEND_SEND_FROM || env.RESEND_FROM_EMAIL, to: [rec.email], subject: mail.subject, html: mail.html, tags: [{ name: 'kind', value: 'brief_referral_reward' }] },
          'Resend referral reward failed',
          { idempotencyKey: `brief-ref-${code}-${i}-${stage}` },
        );
        r.sent = r.code ? true : 'earned';
      }
      await store.put(code, rec);
      if (needsCron(rec)) keep.push(code);
    } catch (e) {
      console.error(e);
      summary.errors++;
      keep.push(code);
    }
  }
  try { await store.setIndex([...keep, ...codes.slice(CRON_MAX_REFERRERS)]); } catch (e) { console.error(e); summary.errors++; }
  return summary;
}
