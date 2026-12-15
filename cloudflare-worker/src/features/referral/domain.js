// Brief referral program (2026-12-02, Ras: 3 confirmed referrals = 1 month of Virtuse CFO free).
//
// Every Brief subscriber has a referral code: the first 10 hex characters of
// HMAC-SHA256(UNSUB_SECRET, "ref:" + lower-cased address). Nobody can work out
// the code of another address, and the same address always gets the same code,
// so nothing has to be stored before the code is first used.
//
// A referral counts when someone signs up through the invite page with that code
// as a brand-new Brief contact and is still subscribed REFERRAL_HOLD_DAYS later.
// Every REFERRALS_PER_REWARD confirmed referrals earn one month of Virtuse CFO.

import { hmacSha256Hex, sha256Hex } from '../../shared/crypto.js';

export const REFERRALS_PER_REWARD = 3;
export const REFERRAL_HOLD_DAYS = 7;
export const REFERRAL_CODE_RE = /^[0-9a-f]{10}$/;
// Pending referrals that the daily check could not confirm within this time are dropped.
export const PENDING_MAX_DAYS = 30;
// The daily check looks at most at this many referrers per run (Worker subrequest budget).
export const CRON_MAX_REFERRERS = 150;

export const SITE = 'https://virtuse.com';
export const INVITE_PATH = { en: '/brief-invite.html', sk: '/sk/brief-invite.html' };
export const REFERRAL_LANGS = Object.keys(INVITE_PATH);

export const referralLang = (lang) => (typeof lang === 'string' && Object.hasOwn(INVITE_PATH, lang) ? lang : 'en');

export async function referralCode(secret, email) {
  return (await hmacSha256Hex(secret, `ref:${String(email).trim().toLowerCase()}`)).slice(0, 10);
}

export const inviteUrl = (code, lang) => `${SITE}${INVITE_PATH[referralLang(lang)]}?ref=${code}`;

// One key per person who was referred, so signing up twice never counts twice.
export const referredKey = async (email) => `ref:by:${await sha256Hex(String(email).trim().toLowerCase())}`;
export const referrerKey = (code) => `ref:c:${code}`;
export const INDEX_KEY = 'ref:idx';

export function newReferrer(email, lang) {
  return { email, lang: referralLang(lang), pending: [], confirmed: 0, rewards: [] };
}

// Rewards earned so far for a number of confirmed referrals.
export const rewardsEarned = (confirmed) => Math.floor(confirmed / REFERRALS_PER_REWARD);

// What is left to the next reward, for the status email and the page.
export function progress(rec) {
  const toNext = REFERRALS_PER_REWARD - (rec.confirmed % REFERRALS_PER_REWARD);
  return { confirmed: rec.confirmed, pending: rec.pending.length, rewards: rec.rewards.length, toNext };
}

// True when the daily check still has work for this referrer.
export const needsCron = (rec) => rec.pending.length > 0 || rec.rewards.some((r) => !r.code || !r.sent);
