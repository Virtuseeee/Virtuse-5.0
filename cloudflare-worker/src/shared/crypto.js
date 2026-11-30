// Small WebCrypto helpers shared by the features. Pure functions of their
// inputs; nothing here reads env or does I/O.

const encoder = new TextEncoder();

export function toHex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hmacSha256(secret, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

// HMAC-SHA256 with a raw byte key, as base64 (Svix / Resend webhooks).
export async function hmacSha256Base64(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
  return btoa(String.fromCharCode(...sig));
}

export async function hmacSha256Hex(secret, message) {
  return toHex(await hmacSha256(secret, message));
}

export async function sha256Hex(text) {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

// Compares two strings without stopping at the first difference. A length
// mismatch returns early (the length of a hex token is public anyway).
export function equalStrings(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Compares two byte arrays without an early exit, also on a length mismatch.
export function equalBytes(a, b) {
  let diff = a.length === b.length ? 0 : 1;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function byteLength(text) {
  return encoder.encode(text).length;
}

// Privacy policy: the IP is kept only as a one-way hash, salted per day
// (salt = secret + date), and the counter expires after at most 24 hours.
export async function ipHash(ip, day, env) {
  return sha256Hex(`${env.UNSUB_SECRET || 'virtuse'}:${day}:${ip}`);
}

// RS256 signing for the Enable Banking JWT (infra/enable-banking.js). The PEM is
// a Wrangler secret; the imported key is cached per isolate.
const keyCache = new Map();

function pemBody(pem) {
  const bin = atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function derLength(n) {
  if (n < 0x80) return [n];
  const bytes = [];
  for (let v = n; v > 0; v >>= 8) bytes.unshift(v & 0xff);
  return [0x80 | bytes.length, ...bytes];
}
const der = (tag, body) => new Uint8Array([tag, ...derLength(body.length), ...body]);

// PKCS#1 RSAPrivateKey -> PKCS#8 PrivateKeyInfo (WebCrypto imports PKCS#8 only).
export function pkcs1ToPkcs8(pkcs1) {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const algo = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  const octet = der(0x04, pkcs1);
  return der(0x30, new Uint8Array([...version, ...algo, ...octet]));
}

async function rsaSigningKey(pem) {
  if (keyCache.has(pem)) return keyCache.get(pem);
  const raw = pemBody(pem);
  const pkcs8 = /BEGIN RSA PRIVATE KEY/.test(pem) ? pkcs1ToPkcs8(raw) : raw;
  const key = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  keyCache.set(pem, key);
  return key;
}


export async function rs256Sign(pem, text) {
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', await rsaSigningKey(pem), new TextEncoder().encode(text));
  return new Uint8Array(sig);
}
