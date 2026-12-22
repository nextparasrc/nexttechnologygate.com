// Provider-agnostic payment interface. The order service only talks to
// this; Stripe is the first implementation (./stripe.ts). Another
// processor means another implementation of these three methods.

import type { Locale } from '../../i18n/index.ts';

export interface CheckoutLine {
  name: string;
  /** Integer minor units. */
  unitAmount: number;
  quantity: number;
}

export interface CheckoutInput {
  orderRef: string;
  email: string;
  locale: Locale;
  currency: string;
  lines: CheckoutLine[];
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
  /** Same key → same session, so a double click can't open two payments. */
  idempotencyKey: string;
}

export type CheckoutResult =
  | { ok: true; sessionId: string; url: string; expiresAt: Date }
  | { ok: false; error: string };

/** What the provider reports about a completed payment, kept as evidence. */
export interface PaymentDetails {
  paymentIntentId: string;
  chargeId: string | null;
  amount: number;
  currency: string;
  /** e.g. "authenticated", "attempt_acknowledged", "not_supported"; null when 3DS did not run. */
  threeDSecureResult: string | null;
  threeDSecureVersion: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  cardCountry: string | null;
  /** Provider fraud assessment, e.g. "normal", "elevated", "highest". */
  riskLevel: string | null;
}

/** Normalised webhook events. Everything else arrives as `ignored`. */
export type PaymentEvent =
  | {
      type: 'checkout_completed';
      eventId: string;
      sessionId: string;
      orderRef: string | null;
      paymentIntentId: string;
      amount: number;
      currency: string;
    }
  | { type: 'checkout_expired'; eventId: string; sessionId: string }
  | { type: 'refunded'; eventId: string; paymentIntentId: string; amountRefunded: number; fully: boolean }
  | { type: 'dispute_opened'; eventId: string; paymentIntentId: string; disputeId: string; reason: string | null; amount: number }
  | { type: 'dispute_closed'; eventId: string; paymentIntentId: string; disputeId: string; status: string }
  | { type: 'ignored'; eventId: string; providerType: string };

export class WebhookSignatureError extends Error {}

export interface PaymentProvider {
  readonly name: string;
  createCheckout(input: CheckoutInput): Promise<CheckoutResult>;
  /** Called after checkout completes; throws on network/API failure (the webhook is then retried). */
  getPaymentDetails(paymentIntentId: string): Promise<PaymentDetails>;
  /** Verifies the signature (throws WebhookSignatureError) and normalises the event. */
  parseWebhook(rawBody: string, headers: Headers, now: Date): PaymentEvent;
}
