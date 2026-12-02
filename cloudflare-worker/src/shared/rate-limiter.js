// Fixed-window counters in a KV namespace (RATE_LIMIT_KV). KV is eventually
// consistent, so these are soft limits that stop abuse, not exact quotas.
//
// Every limit in the Worker goes through here, so the read-check-write
// sequence (and its KV cost: one get, at most one put) is the same
// everywhere.

// A counter is stored as "<count>:<window end, ms>". The window ends a fixed time
// after its first attempt; later attempts do not move it. (Values written before
// 2026-11-12 are a bare count: read as the start of a new window.)
function read(raw, now) {
  if (!raw) return { n: 0, reset: 0 };
  const [n, r] = String(raw).split(':');
  const reset = Number(r) || 0;
  if (reset && reset <= now) return { n: 0, reset: 0 };
  return { n: parseInt(n, 10) || 0, reset };
}

// KV refuses a second write to the same key within one second (HTTP 429). A
// counter must never turn that into a failed request, so no method here throws
// on a write. What a refused write means depends on the key:
//   'deny'  (default, keys of one visitor): two requests from the same visitor
//           in the same second. One more try after the window; if that is also
//           refused, the visitor is over the limit for now.
//   'allow' (keys shared by all visitors, e.g. the hourly email cap): unrelated
//           visitors met in the same second. The request goes on; the counter
//           misses one.
const RETRY_AFTER_MS = 1100;
const label = (key) => String(key).replace(/[0-9a-f]{16,}/gi, '#');

export function createKvLimiter(kv, clock = () => Date.now(), wait = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const write = (key, n, reset, now) =>
    kv.put(key, `${n}:${reset}`, { expirationTtl: Math.max(60, Math.ceil((reset - now) / 1000)) });
  return {
    // Counts one attempt under `key`. Returns true when the window already
    // holds `max` attempts; that attempt is then not counted.
    async exceeded(key, max, windowSeconds, { onWriteError = 'deny' } = {}) {
      const now = clock();
      const cur = read(await kv.get(key), now);
      if (cur.n >= max) return true;
      try {
        await write(key, cur.n + 1, cur.reset || now + windowSeconds * 1000, now);
        return false;
      } catch (e) {
        if (onWriteError === 'allow') {
          console.error(`rate limit: ${label(key)} not counted, request allowed`, e?.message);
          return false;
        }
      }
      await wait(RETRY_AFTER_MS + Math.random() * 400);
      try {
        const later = clock();
        const again = read(await kv.get(key), later);
        if (again.n >= max) return true;
        await write(key, again.n + 1, again.reset || later + windowSeconds * 1000, later);
        return false;
      } catch (e) {
        console.error(`rate limit: ${label(key)} not written twice, treated as over the limit`, e?.message);
        return true;
      }
    },

    // Gives back one attempt counted by exceeded(), e.g. when the request
    // turned out to be the visitor's mistake (an address Resend refuses).
    async refund(key, windowSeconds) {
      const now = clock();
      const cur = read(await kv.get(key), now);
      if (cur.n <= 0) return;
      try {
        await write(key, cur.n - 1, cur.reset || now + windowSeconds * 1000, now);
      } catch (e) {
        // The visitor keeps one attempt less in this window; never a failed request.
        console.error(`rate limit: ${label(key)} refund not written`, e?.message);
      }
    },

    // True the first time `key` is claimed in the window, false while that
    // claim is still alive.
    async claimOnce(key, windowSeconds) {
      if (await kv.get(key)) return false;
      try {
        await kv.put(key, '1', { expirationTtl: windowSeconds });
      } catch (e) {
        // Someone else is writing the same claim this second: it is theirs.
        console.error(`rate limit: ${label(key)} claim not written`, e?.message);
        return false;
      }
      return true;
    },
  };
}
