// Virtuse CFO subscription (Stripe Checkout in subscription mode): the rules.
// Pure; handler.js does the Stripe, KV and email calls.
//
// What is paid: the AI answers (/cfo/ask) and the bank connection (/cfo/bank).
// Everything else in the app runs on the device and stays free.
//
// The app has no accounts. After the payment the buyer gets a subscription key:
//   vcfo-<Stripe subscription id without "sub_">-<24 hex of HMAC(CFO_KEY_SECRET, id)>
// The key is shown in the app once and emailed. It holds no personal data; the
// Worker checks the signature and asks Stripe whether that subscription is
// still paid. Nothing about the user's finances is tied to it.
//
// On only with CFO_SUB_ENABLED=1 plus the secrets STRIPE_SECRET_KEY,
// CFO_KEY_SECRET, STRIPE_PRICE_ID_CFO_MONTH and STRIPE_PRICE_ID_CFO_YEAR.
// CFO_PAID=1 makes /cfo/ask and /cfo/bank ask for a paid key.

import { equalStrings, hmacSha256Hex } from '../../shared/crypto.js';

export const SUB_PREFIX = '/cfo/sub/';
export const PRODUCT = 'cfo_subscription';
// The wording of the subscription section of the terms at the time of a purchase.
export const SUB_TERMS_VERSION = '2026-12-02'; // same date as TERMS_VERSION (legal-archive)
export const PLANS = ['month', 'year'];
export const SESSION_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const KEY_RE = /^vcfo-([A-Za-z0-9]{8,64})-([a-f0-9]{24})$/;
// A paid key is looked up in Stripe at most this often (KV, best effort).
export const STATUS_CACHE_S = 60 * 60;
export const SUB_LOOKUPS_PER_HOUR = 60;
export const SUB_CHECKOUTS_PER_HOUR = 20;

export const langOf = (x) => (x === 'sk' ? 'sk' : 'en');
export const paidRequired = (env) => env.CFO_PAID === '1';

export function subOn(env) {
  const key = env.STRIPE_SECRET_KEY || '';
  if (env.CFO_SUB_ENABLED !== '1' || !key || !env.CFO_KEY_SECRET) return false;
  if (!env.STRIPE_PRICE_ID_CFO_MONTH || !env.STRIPE_PRICE_ID_CFO_YEAR) return false;
  if (env.STRIPE_TEST_ONLY === '1' && !/^(sk|rk)_test_/.test(key)) return false;
  return true;
}

export const priceFor = (env, plan) => (plan === 'year' ? env.STRIPE_PRICE_ID_CFO_YEAR : env.STRIPE_PRICE_ID_CFO_MONTH);
export const planOfPrice = (env, priceId) => (priceId === env.STRIPE_PRICE_ID_CFO_YEAR ? 'year' : 'month');

export async function makeKey(secret, subId) {
  const id = String(subId).replace(/^sub_/, '');
  return `vcfo-${id}-${(await hmacSha256Hex(secret, `cfo-sub:${id}`)).slice(0, 24)}`;
}

// The Stripe subscription id of a key with a valid signature, else null.
export async function subIdOfKey(secret, key) {
  const m = typeof key === 'string' ? KEY_RE.exec(key.trim()) : null;
  if (!m || !secret) return null;
  const want = (await hmacSha256Hex(secret, `cfo-sub:${m[1]}`)).slice(0, 24);
  return equalStrings(want, m[2]) ? `sub_${m[1]}` : null;
}

// Where the app lives on the calling site. The Worker only ever sends the
// buyer back to an allowed origin (the origin gate ran before).
export const appUrl = (env, origin) => `${origin}${env.CFO_APP_PATH || '/cfo/'}`;

export const SUB_TERMS = {
  en: 'Subscription, renewed automatically until you cancel. Cancel any time in the app (Subscription, Manage); access stays until the end of the paid period. 14-day EU right of withdrawal: virtuse.com/withdrawal.html. Terms: virtuse.com/terms-and-conditions.html#cfo-subscription',
  sk: 'Predplatné, obnovuje sa automaticky, kým ho nezrušíte. Zrušiť ho môžete kedykoľvek v aplikácii (Predplatné, Spravovať); prístup zostane do konca zaplateného obdobia. 14-dňové právo na odstúpenie v EÚ: virtuse.com/sk/withdrawal.html. Podmienky: virtuse.com/sk/terms-and-conditions.html#cfo-subscription',
};

// VAT as for the Verdict report (accountant, 2026-11-06): Stripe Tax decides
// the country and the rate; an EU business with a VAT ID gets reverse charge.
// The prices are VAT-inclusive (tax_behavior inclusive on both Prices).
// Subscriptions always get a Stripe invoice; its footer and company fields come
// from the Dashboard invoice template (invoice_creation is not allowed here).
export function checkoutParams(env, origin, plan, lang, ipCountry = null) {
  const metadata = { product: PRODUCT, plan, lang, terms_version: SUB_TERMS_VERSION };
  if (ipCountry) metadata.ip_country = ipCountry;
  const app = appUrl(env, origin);
  const out = {
    mode: 'subscription',
    line_items: [{ price: priceFor(env, plan), quantity: 1 }],
    success_url: `${app}?sub={CHECKOUT_SESSION_ID}`,
    cancel_url: `${app}?sub=cancel`,
    metadata,
    subscription_data: { metadata },
    locale: lang,
    billing_address_collection: 'required',
    custom_text: { submit: { message: SUB_TERMS[lang] } },
  };
  // Brief referral rewards are Stripe promotion codes on this coupon (features/referral).
  if (env.CFO_REFERRAL_COUPON_ID) out.allow_promotion_codes = true;
  if (env.STRIPE_AUTOMATIC_TAX === '1') {
    out.automatic_tax = { enabled: true };
    out.tax_id_collection = { enabled: true };
  }
  return out;
}

export function isCfoSession(s) {
  return !!(s && s.object === 'checkout.session' && s.mode === 'subscription' && s.metadata && s.metadata.product === PRODUCT && typeof s.subscription === 'string');
}

// A subscription counts as paid while Stripe says active or trialing, and
// during Stripe's own retries of a failed renewal (past_due).
const PAID = ['active', 'trialing', 'past_due'];

// What the app is told about one subscription. No customer data.
export function subView(env, sub) {
  if (!sub || sub.object !== 'subscription' || sub.metadata?.product !== PRODUCT) return { active: false };
  const item = sub.items?.data?.[0];
  const end = item?.current_period_end || sub.current_period_end || null;
  return {
    active: PAID.includes(sub.status),
    status: sub.status,
    plan: planOfPrice(env, item?.price?.id),
    until: end ? new Date(end * 1000).toISOString().slice(0, 10) : null,
    ends: !!sub.cancel_at_period_end || !!sub.cancel_at,
  };
}

export const SUB_TEXT = {
  closed: { sk: 'Predplatné zatiaľ nie je otvorené.', en: 'Subscriptions are not open yet.' },
  checkoutFail: { sk: 'Platbu sa nepodarilo otvoriť. Skúste to o chvíľu.', en: 'Could not open the payment. Please try again in a moment.' },
  unpaid: { sk: 'Platba nie je potvrdená. Ak vám boli strhnuté peniaze, napíšte na info@virtuse.com.', en: 'The payment is not confirmed. If you were charged, write to info@virtuse.com.' },
  badKey: { sk: 'Tento kľúč predplatného nepoznáme. Skontrolujte, či ste ho skopírovali celý.', en: 'We do not know this subscription key. Check that you copied all of it.' },
  need: { sk: 'Táto časť je súčasťou predplatného Virtuse CFO.', en: 'This part comes with the Virtuse CFO subscription.' },
  tooMany: { sk: 'Príliš veľa pokusov. Skúste to znova o hodinu.', en: 'Too many attempts. Please try again in an hour.' },
  fail: { sk: 'Niečo sa pokazilo. Skúste to o chvíľu.', en: 'Something went wrong. Please try again in a moment.' },
};

const MAIL = {
  en: {
    subject: 'Your Virtuse CFO subscription key',
    hi: 'Thank you for subscribing to Virtuse CFO.',
    lead: 'This is your subscription key. The app has no accounts, so the key is how it knows the subscription is paid. Keep this email: you will need the key on another device or after clearing the browser.',
    how: 'In the app open Subscription, choose "I have a key" and paste it.',
    plan: { month: 'Monthly plan, renewed every month until you cancel.', year: 'Yearly plan, renewed every year until you cancel.' },
    cancel: 'Cancel any time in the app under Subscription, Manage. Access stays until the end of the paid period. The invoice comes from Stripe in a separate email.',
    withdraw: 'You can withdraw from the contract within 14 days:', withdrawLink: 'withdrawal form',
    note: 'Virtuse CFO shows facts and calculations from your own numbers. It is not investment, tax or legal advice. Anyone who has this key can use your subscription, so do not share it.',
    terms: 'Terms and conditions', privacy: 'Privacy policy',
  },
  sk: {
    subject: 'Váš kľúč predplatného Virtuse CFO',
    hi: 'Ďakujeme, že ste si predplatili Virtuse CFO.',
    lead: 'Toto je váš kľúč predplatného. Aplikácia nemá účty, preto podľa kľúča spozná, že je predplatné zaplatené. Tento e-mail si uschovajte: kľúč budete potrebovať na inom zariadení alebo po vymazaní prehliadača.',
    how: 'V aplikácii otvorte Predplatné, zvoľte „Mám kľúč“ a vložte ho.',
    plan: { month: 'Mesačný plán, obnovuje sa každý mesiac, kým ho nezrušíte.', year: 'Ročný plán, obnovuje sa každý rok, kým ho nezrušíte.' },
    cancel: 'Zrušiť ho môžete kedykoľvek v aplikácii v časti Predplatné, Spravovať. Prístup zostane do konca zaplateného obdobia. Faktúra príde zo Stripe v samostatnom e-maile.',
    withdraw: 'Od zmluvy môžete odstúpiť do 14 dní:', withdrawLink: 'formulár na odstúpenie',
    note: 'Virtuse CFO ukazuje fakty a výpočty z vašich vlastných čísel. Nejde o investičné, daňové ani právne poradenstvo. Kto má tento kľúč, môže používať vaše predplatné, preto ho nikomu neposielajte.',
    terms: 'Obchodné podmienky', privacy: 'Ochrana osobných údajov',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// { subject, html } of the email that carries the key.
export function renderKeyEmail({ lang, key, plan, operator }) {
  const L = langOf(lang);
  const t = MAIL[L];
  const site = `https://virtuse.com${L === 'en' ? '' : '/' + L}`;
  const p = (text, extra = '') => `<p style="margin:0 0 14px 0;font-size:15px;line-height:24px;color:#2b2f36;">${esc(text)}${extra}</p>`;
  const html = `<!doctype html><html lang="${L}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Inter,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;">
<tr><td style="padding:28px 32px 8px 32px;"><img src="https://virtuse.com/email-virtuse-v-mark.png" width="34" height="22" alt="Virtuse" style="display:block;"></td></tr>
<tr><td style="padding:12px 32px 0 32px;">
<h1 style="margin:0 0 12px 0;font-size:22px;line-height:30px;color:#121417;">${esc(t.hi)}</h1>
${p(t.lead)}
<p style="margin:0 0 14px 0;padding:14px 16px;background:#f4f5f7;border-radius:8px;font-family:'JetBrains Mono',Menlo,Consolas,monospace;font-size:14px;line-height:22px;color:#121417;word-break:break-all;">${esc(key)}</p>
${p(t.how)}${p(t.plan[plan === 'year' ? 'year' : 'month'])}${p(t.cancel)}
${p(t.withdraw, ` <a href="${site}/withdrawal.html" style="color:#2b62c0;">${esc(t.withdrawLink)}</a>`)}
<p style="margin:12px 0 0 0;font-size:14px;line-height:22px;"><a href="${site}/terms-and-conditions.html#cfo-subscription" style="color:#2b62c0;">${esc(t.terms)}</a> · <a href="${site}/privacy-policy.html#verdict-cfo" style="color:#2b62c0;">${esc(t.privacy)}</a></p>
<p style="margin:20px 0 0 0;font-size:12px;line-height:19px;color:#5f6670;">${esc(t.note)}</p>
<p style="margin:12px 0 28px 0;font-size:11px;line-height:18px;color:#8b949e;">${esc(operator)}</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject: t.subject, html };
}
