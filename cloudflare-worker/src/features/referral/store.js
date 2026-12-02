// Referral records in RATE_LIMIT_KV (staging gets its own prefix, see app.js scopedKv).
//
//   ref:c:<code>   { email, lang, pending: [{ email, at }], confirmed, rewards: [{ at, code?, sent? }] }
//                  The referrer. Deleted when they leave the Brief.
//   ref:by:<hash>  "<code>" for an address that was referred (SHA-256, never the address),
//                  so a second sign-up of the same address never counts again. 400 days.
//   ref:idx        ["<code>", ...] referrers the daily check still has work for.
//
// KV has no transactions: two sign-ups for the same referrer in the same second could
// lose one pending entry. At Brief's volume that is accepted; nothing worse can happen.

import { INDEX_KEY, newReferrer, referredKey, referrerKey } from './domain.js';

const BY_TTL = 400 * 86400;

export function createReferralStore(kv) {
  const readJson = async (key, fallback) => {
    const raw = await kv.get(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch { return fallback; }
  };

  return {
    get: (code) => readJson(referrerKey(code), null),
    put: (code, rec) => kv.put(referrerKey(code), JSON.stringify(rec)),
    remove: (code) => kv.delete(referrerKey(code)),

    // The referrer record, created when the code is first handed out.
    async ensure(code, email, lang) {
      const rec = await readJson(referrerKey(code), null);
      if (rec) return rec;
      const fresh = newReferrer(email, lang);
      await kv.put(referrerKey(code), JSON.stringify(fresh));
      return fresh;
    },

    async referredBy(email) {
      return kv.get(await referredKey(email));
    },
    async markReferred(email, code) {
      await kv.put(await referredKey(email), code, { expirationTtl: BY_TTL });
    },

    index: () => readJson(INDEX_KEY, []),
    async setIndex(codes) {
      await kv.put(INDEX_KEY, JSON.stringify([...new Set(codes)]));
    },
    async addToIndex(code) {
      const codes = await readJson(INDEX_KEY, []);
      if (!codes.includes(code)) await kv.put(INDEX_KEY, JSON.stringify([...codes, code]));
    },
  };
}
