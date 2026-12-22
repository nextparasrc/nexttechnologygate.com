import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { COMMERCE } from '../data/commerce.ts';

/** A fresh secret token (256 bits, URL-safe) and the hash that gets stored. */
export function createToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString('base64url');
  return { raw, hash: hashToken(raw) };
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Constant-time string comparison (for credentials). */
export function safeEqual(a: string, b: string): boolean {
  const ab = new TextEncoder().encode(a);
  const bb = new TextEncoder().encode(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

// Crockford-style alphabet: no 0/O, 1/I/L, so references read cleanly
// over the phone and in handwriting.
const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const REF_RANDOM_LENGTH = 6;

/** Human-readable order reference, e.g. NTG-20261222-7F3KQ9. Not a secret. */
export function createOrderRef(now: Date): string {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '');
  let suffix = '';
  for (let i = 0; i < REF_RANDOM_LENGTH; i++) suffix += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  return `${COMMERCE.orderRefPrefix}-${date}-${suffix}`;
}
