// The contract between the checkout page and the order API
// (POST /api/orders). Shared by both sides so they can't drift. Pure
// types and constants: safe to import from browser code.

import type { Locale } from '../i18n/index.ts';
import type { ConsentKey } from '../data/consents.ts';

export const ORDER_API_PATH = '/api/orders';
export const VERIFY_API_PATH = '/api/orders/verify';

/** Body size cap for both endpoints (bytes). */
export const MAX_REQUEST_BYTES = 32 * 1024;

/** Field length limits enforced by both the form and the API. */
export const FIELD_LIMITS = {
  name: 120,
  email: 200,
  company: 160,
  notes: 4000,
} as const;

/** Deliberately loose: the verification email is the real check. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface OrderLineInput {
  productId: string;
  optionId: string;
  quantity: number;
}

export interface CreateOrderRequest {
  /**
   * Random per checkout attempt and reused on retry, so a double submit
   * or a retried request returns the same order instead of a duplicate.
   */
  idempotencyKey: string;
  locale: Locale;
  lines: OrderLineInput[];
  /** Total the customer saw, in minor units. The server re-prices and compares. */
  expectedTotal: number;
  customer: {
    name: string;
    email: string;
    emailConfirm: string;
    country: string;
    company?: string;
    notes?: string;
  };
  /** Accepted consents: key → version of the text that was displayed. */
  consents: Partial<Record<ConsentKey, string>>;
  /** Honeypot. Humans leave it empty. */
  website?: string;
}

export type FieldErrorCode = 'required' | 'email' | 'emailMismatch' | 'tooLong' | 'consent' | 'invalid';

export type CreateOrderResponse =
  | { ok: true; orderRef: string; email: string; total: number }
  | { ok: false; error: 'validation'; fields: Record<string, FieldErrorCode> }
  | { ok: false; error: 'price_changed'; total: number }
  /** The page is out of date (e.g. consent wording changed): reload and retry. */
  | { ok: false; error: 'stale' }
  | { ok: false; error: 'unavailable'; productIds: string[] }
  | { ok: false; error: 'rate_limited' }
  | { ok: false; error: 'closed' }
  | { ok: false; error: 'server' };

export interface VerifyEmailRequest {
  /** The raw token from the confirmation link's URL fragment. */
  token: string;
}

export type VerifyEmailResponse =
  /** `received`: order request recorded (enquiry mode). */
  | { ok: true; orderRef: string; next: 'received' }
  /** `payment`: send the customer to the provider's hosted payment page (live mode). */
  | { ok: true; orderRef: string; next: 'payment'; url: string }
  /** `paid`: already paid; nothing more to do. */
  | { ok: true; orderRef: string; next: 'paid' }
  | { ok: false; error: 'invalid' | 'expired' | 'rate_limited' | 'server' };
