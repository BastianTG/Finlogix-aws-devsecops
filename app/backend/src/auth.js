'use strict';

const crypto = require('node:crypto');

function sign(payloadB64, secret) {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
}

/**
 * Emite un token firmado (HMAC-SHA256) con expiración.
 * @param {object} claims  Claims base (p.ej. { sub, empresa }).
 * @param {string} secret  Secreto HMAC.
 * @param {number} ttlSeconds  Vigencia en segundos.
 * @returns {{ token: string, expiresIn: number }}
 */
function issueToken(claims, secret, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const payload = { ...claims, iat: now, exp: now + ttlSeconds };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = sign(payloadB64, secret);
  return { token: `${payloadB64}.${signature}`, expiresIn: ttlSeconds };
}

/**
 * Verifica firma y expiración del token.
 * @returns {object|null} payload si es válido, null en caso contrario.
 */
function verifyToken(token, secret) {
  if (typeof token !== 'string' || token.length === 0) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, signature] = parts;
  if (!payloadB64 || !signature) return null;

  const expected = sign(payloadB64, secret);
  const provided = Buffer.from(signature);
  const wanted = Buffer.from(expected);

  if (provided.length !== wanted.length || !crypto.timingSafeEqual(provided, wanted)) {
    return null;
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  const now = Math.floor(Date.now() / 1000);
  if (!payload || typeof payload.exp !== 'number' || payload.exp < now) return null;

  return payload;
}

/** Comparación en tiempo constante de dos strings. */
function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

module.exports = { issueToken, verifyToken, safeEqual };
