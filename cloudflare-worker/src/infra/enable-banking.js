// Enable Banking API adapter (account information, read-only).
// Docs: https://enablebanking.com/docs/api/reference/
//
// Every call carries a short-lived JWT signed with the application's private
// key (RS256, kid = application id). The key is the Wrangler secret
// EB_PRIVATE_KEY (PEM, PKCS#8 or PKCS#1); the application id is EB_APP_ID.
// Nothing here stores or logs what the bank returns.

import { rs256Sign } from '../shared/crypto.js';

export const EB_API = 'https://api.enablebanking.com';
const TOKEN_TTL_S = 3600;

const b64url = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64urlText = (text) => b64url(new TextEncoder().encode(text));

export async function ebToken(appId, pem, nowMs) {
  const iat = Math.floor(nowMs / 1000);
  const head = b64urlText(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: appId }));
  const claims = b64urlText(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat, exp: iat + TOKEN_TTL_S }));
  const sig = await rs256Sign(pem, `${head}.${claims}`);
  return `${head}.${claims}.${b64url(sig)}`;
}

// Returns { ok, status, body } and never throws for an HTTP error.
export function createEnableBanking({ appId, privateKey, fetchImpl, now }) {
  return {
    async call(method, path, { body, query, psu } = {}) {
      const url = new URL(EB_API + path);
      for (const [k, v] of Object.entries(query || {})) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
      const headers = { Authorization: `Bearer ${await ebToken(appId, privateKey, now)}`, Accept: 'application/json' };
      if (body) headers['Content-Type'] = 'application/json';
      if (psu?.ip) headers['Psu-Ip-Address'] = psu.ip;
      if (psu?.ip && psu?.ua) headers['Psu-User-Agent'] = psu.ua.slice(0, 300);
      const res = await fetchImpl(url.toString(), { method, headers, body: body ? JSON.stringify(body) : undefined });
      let parsed = null;
      try { parsed = await res.json(); } catch { parsed = null; }
      return { ok: res.ok, status: res.status, body: parsed };
    },
  };
}
