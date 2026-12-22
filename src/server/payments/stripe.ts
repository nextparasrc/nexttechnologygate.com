// Stripe implementation of PaymentProvider, using the REST API directly
// (no SDK). Hosted Checkout: card details are entered on Stripe's page
// and never reach this server.
//
// https://docs.stripe.com/api/checkout/sessions/create
// https://docs.stripe.com/webhooks#verify-manually

import { createHmac } from 'node:crypto';
import { safeEqual } from '../crypto.ts';
import {
  WebhookSignatureError,
  type CheckoutInput,
  type CheckoutResult,
  type PaymentDetails,
  type PaymentEvent,
  type PaymentProvider,
} from './provider.ts';

/** Pinned so payload shapes can't change under us. */
export const STRIPE_API_VERSION = '2024-06-20';
const SIGNATURE_TOLERANCE_SECONDS = 300;

/** Stripe's form encoding for nested params: a[b][0][c]=v. */
export function formEncode(value: unknown, prefix = '', out: string[] = []): string {
  if (value === undefined || value === null) return out.join('&');
  if (Array.isArray(value)) {
    value.forEach((v, i) => formEncode(v, `${prefix}[${i}]`, out));
  } else if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) formEncode(v, prefix ? `${prefix}[${k}]` : k, out);
  } else {
    out.push(`${encodeURIComponent(prefix)}=${encodeURIComponent(String(value))}`);
  }
  return out.join('&');
}

/** Verifies a Stripe-Signature header against the raw body. */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, now: Date): void {
  if (!header) throw new WebhookSignatureError('missing Stripe-Signature');
  const parts = header.split(',').map((p) => p.split('=') as [string, string]);
  const timestamp = Number(parts.find(([k]) => k === 't')?.[1]);
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!Number.isFinite(timestamp) || signatures.length === 0) throw new WebhookSignatureError('malformed Stripe-Signature');
  if (Math.abs(now.getTime() / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
    throw new WebhookSignatureError('timestamp outside tolerance');
  }
  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  if (!signatures.some((s) => safeEqual(s, expected))) throw new WebhookSignatureError('signature mismatch');
}

type Json = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {});
/** An expandable field is either an id string or the expanded object. */
const idOf = (v: unknown): string | null => str(v) ?? str(obj(v).id);

export function createStripeProvider(options: {
  secretKey: string;
  webhookSecret: string;
  /** Override for stripe-mock or end-to-end tests. */
  apiBase?: string;
  fetchImpl?: typeof fetch;
}): PaymentProvider {
  const fetchImpl = options.fetchImpl ?? fetch;
  const api = `${(options.apiBase ?? 'https://api.stripe.com').replace(/\/$/, '')}/v1`;

  async function call(method: 'GET' | 'POST', path: string, body?: unknown, idempotencyKey?: string): Promise<Json> {
    const response = await fetchImpl(`${api}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${options.secretKey}`,
        'Stripe-Version': STRIPE_API_VERSION,
        ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: body ? formEncode(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    const json = obj(await response.json().catch(() => ({})));
    if (!response.ok) {
      const error = obj(json.error);
      throw new Error(`stripe ${response.status} ${str(error.type) ?? ''}: ${str(error.message) ?? 'request failed'}`);
    }
    return json;
  }

  return {
    name: 'stripe',

    async createCheckout(input: CheckoutInput): Promise<CheckoutResult> {
      try {
        const session = await call(
          'POST',
          '/checkout/sessions',
          {
            mode: 'payment',
            customer_email: input.email,
            client_reference_id: input.orderRef,
            metadata: { orderRef: input.orderRef },
            locale: input.locale,
            // Address checks (AVS) strengthen dispute evidence.
            billing_address_collection: 'required',
            payment_method_types: ['card'],
            payment_method_options: { card: { request_three_d_secure: 'any' } },
            payment_intent_data: { metadata: { orderRef: input.orderRef }, description: `Order ${input.orderRef}` },
            line_items: input.lines.map((l) => ({
              quantity: l.quantity,
              price_data: { currency: input.currency.toLowerCase(), unit_amount: l.unitAmount, product_data: { name: l.name } },
            })),
            success_url: input.successUrl,
            cancel_url: input.cancelUrl,
            expires_at: Math.floor(input.expiresAt.getTime() / 1000),
          },
          input.idempotencyKey,
        );
        const id = str(session.id);
        const url = str(session.url);
        if (!id || !url) return { ok: false, error: 'stripe: session without id/url' };
        return { ok: true, sessionId: id, url, expiresAt: new Date(num(session.expires_at) * 1000 || input.expiresAt.getTime()) };
      } catch (error) {
        return { ok: false, error: (error as Error).message };
      }
    },

    async getPaymentDetails(paymentIntentId: string): Promise<PaymentDetails> {
      const intent = await call('GET', `/payment_intents/${encodeURIComponent(paymentIntentId)}?expand[]=latest_charge`);
      const charge = obj(intent.latest_charge);
      const card = obj(obj(charge.payment_method_details).card);
      const threeDS = card.three_d_secure ? obj(card.three_d_secure) : null;
      return {
        paymentIntentId,
        chargeId: str(charge.id),
        amount: num(intent.amount_received) || num(intent.amount),
        currency: (str(intent.currency) ?? '').toUpperCase(),
        threeDSecureResult: threeDS ? str(threeDS.result) : null,
        threeDSecureVersion: threeDS ? str(threeDS.version) : null,
        cardBrand: str(card.brand),
        cardLast4: str(card.last4),
        cardCountry: str(card.country),
        riskLevel: str(obj(charge.outcome).risk_level),
      };
    },

    parseWebhook(rawBody: string, headers: Headers, now: Date): PaymentEvent {
      verifyStripeSignature(rawBody, headers.get('stripe-signature'), options.webhookSecret, now);
      const event = obj(JSON.parse(rawBody));
      const eventId = str(event.id) ?? '';
      const type = str(event.type) ?? '';
      const o = obj(obj(event.data).object);

      switch (type) {
        case 'checkout.session.completed': {
          const intent = idOf(o.payment_intent);
          if (o.payment_status !== 'paid' || !intent) break; // e.g. delayed methods; we only offer cards
          return {
            type: 'checkout_completed',
            eventId,
            sessionId: str(o.id) ?? '',
            orderRef: str(o.client_reference_id) ?? str(obj(o.metadata).orderRef),
            paymentIntentId: intent,
            amount: num(o.amount_total),
            currency: (str(o.currency) ?? '').toUpperCase(),
          };
        }
        case 'checkout.session.expired':
          return { type: 'checkout_expired', eventId, sessionId: str(o.id) ?? '' };
        case 'charge.refunded': {
          const intent = idOf(o.payment_intent);
          if (!intent) break;
          return { type: 'refunded', eventId, paymentIntentId: intent, amountRefunded: num(o.amount_refunded), fully: o.refunded === true };
        }
        case 'charge.dispute.created': {
          const intent = idOf(o.payment_intent);
          if (!intent) break;
          return { type: 'dispute_opened', eventId, paymentIntentId: intent, disputeId: str(o.id) ?? '', reason: str(o.reason), amount: num(o.amount) };
        }
        case 'charge.dispute.closed': {
          const intent = idOf(o.payment_intent);
          if (!intent) break;
          return { type: 'dispute_closed', eventId, paymentIntentId: intent, disputeId: str(o.id) ?? '', status: str(o.status) ?? 'unknown' };
        }
      }
      return { type: 'ignored', eventId, providerType: type };
    },
  };
}
