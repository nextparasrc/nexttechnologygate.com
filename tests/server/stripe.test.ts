import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { WebhookSignatureError } from '../../src/server/payments/provider';
import { createStripeProvider, formEncode, STRIPE_API_VERSION, verifyStripeSignature } from '../../src/server/payments/stripe';

const SECRET = 'whsec_test';
const NOW = new Date('2026-12-22T10:00:00Z');

export function sign(body: string, secret = SECRET, at = NOW): string {
  const t = Math.floor(at.getTime() / 1000);
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
}

function recordingFetch(responses: Record<string, unknown>) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const key = Object.keys(responses).find((k) => url.includes(k));
    const body = key ? responses[key] : { error: { message: 'no route' } };
    return new Response(JSON.stringify(body), { status: key ? 200 : 404 });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe('Stripe form encoding', () => {
  it('encodes nested objects and arrays the way Stripe expects', () => {
    const encoded = formEncode({ a: 1, b: { c: 'x y' }, d: [{ e: 2 }], skip: undefined });
    expect(decodeURIComponent(encoded)).toBe('a=1&b[c]=x y&d[0][e]=2');
  });
});

describe('Stripe webhook signatures', () => {
  const body = '{"id":"evt_1"}';
  it('accepts a valid signature', () => {
    expect(() => verifyStripeSignature(body, sign(body), SECRET, NOW)).not.toThrow();
  });
  it('rejects tampering, wrong secrets, stale timestamps and missing headers', () => {
    expect(() => verifyStripeSignature('{"id":"evt_2"}', sign(body), SECRET, NOW)).toThrow(WebhookSignatureError);
    expect(() => verifyStripeSignature(body, sign(body, 'whsec_other'), SECRET, NOW)).toThrow(WebhookSignatureError);
    expect(() => verifyStripeSignature(body, sign(body, SECRET, new Date(NOW.getTime() - 301_000)), SECRET, NOW)).toThrow(/tolerance/);
    expect(() => verifyStripeSignature(body, null, SECRET, NOW)).toThrow(WebhookSignatureError);
    expect(() => verifyStripeSignature(body, 'garbage', SECRET, NOW)).toThrow(WebhookSignatureError);
  });
});

describe('Stripe provider', () => {
  it('creates a hosted card checkout with 3-D Secure, AVS and an idempotency key', async () => {
    const { calls, fetchImpl } = recordingFetch({
      '/v1/checkout/sessions': { id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1', expires_at: 1797940800 },
    });
    const stripe = createStripeProvider({ secretKey: 'sk_test_1', webhookSecret: SECRET, fetchImpl });
    const result = await stripe.createCheckout({
      orderRef: 'NTG-20261222-ABCDEF',
      email: 'ada@example.com',
      locale: 'tr',
      currency: 'USD',
      lines: [{ name: 'Course (E-book)', unitAmount: 4999, quantity: 1 }],
      successUrl: 'https://shop.test/checkout/complete/?ref=NTG-20261222-ABCDEF',
      cancelUrl: 'https://shop.test/checkout/complete/?ref=NTG-20261222-ABCDEF&status=cancelled',
      expiresAt: new Date('2026-12-22T11:00:00Z'),
      idempotencyKey: 'checkout:NTG-20261222-ABCDEF:1',
    });
    expect(result).toEqual({ ok: true, sessionId: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1', expiresAt: new Date(1797940800 * 1000) });

    const call = calls[0]!;
    expect(call.url).toBe('https://api.stripe.com/v1/checkout/sessions');
    const headers = call.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer sk_test_1');
    expect(headers['Stripe-Version']).toBe(STRIPE_API_VERSION);
    expect(headers['Idempotency-Key']).toBe('checkout:NTG-20261222-ABCDEF:1');
    const params = new URLSearchParams(String(call.init.body));
    expect(Object.fromEntries(params)).toMatchObject({
      mode: 'payment',
      customer_email: 'ada@example.com',
      client_reference_id: 'NTG-20261222-ABCDEF',
      locale: 'tr',
      billing_address_collection: 'required',
      'payment_method_types[0]': 'card',
      'payment_method_options[card][request_three_d_secure]': 'any',
      'payment_intent_data[metadata][orderRef]': 'NTG-20261222-ABCDEF',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': '4999',
      'line_items[0][price_data][product_data][name]': 'Course (E-book)',
      'line_items[0][quantity]': '1',
      expires_at: String(Date.parse('2026-12-22T11:00:00Z') / 1000),
    });
  });

  it('turns API errors into a failed result', async () => {
    const { fetchImpl } = recordingFetch({});
    const stripe = createStripeProvider({ secretKey: 'sk_test_1', webhookSecret: SECRET, fetchImpl });
    const result = await stripe.createCheckout({
      orderRef: 'R', email: 'a@b.co', locale: 'en', currency: 'USD', lines: [], successUrl: 'https://x', cancelUrl: 'https://x',
      expiresAt: NOW, idempotencyKey: 'k',
    });
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('stripe 404') });
  });

  it('reads 3-D Secure, card and risk details from the charge', async () => {
    const { calls, fetchImpl } = recordingFetch({
      '/v1/payment_intents/pi_1': {
        id: 'pi_1',
        amount: 4999,
        amount_received: 4999,
        currency: 'usd',
        latest_charge: {
          id: 'ch_1',
          outcome: { risk_level: 'normal' },
          payment_method_details: {
            card: { brand: 'visa', last4: '3184', country: 'US', three_d_secure: { result: 'authenticated', version: '2.2.0' } },
          },
        },
      },
    });
    const stripe = createStripeProvider({ secretKey: 'sk_test_1', webhookSecret: SECRET, fetchImpl });
    expect(await stripe.getPaymentDetails('pi_1')).toEqual({
      paymentIntentId: 'pi_1',
      chargeId: 'ch_1',
      amount: 4999,
      currency: 'USD',
      threeDSecureResult: 'authenticated',
      threeDSecureVersion: '2.2.0',
      cardBrand: 'visa',
      cardLast4: '3184',
      cardCountry: 'US',
      riskLevel: 'normal',
    });
    expect(calls[0]!.url).toContain('expand[]=latest_charge');
  });

  it('normalises the webhook events the shop acts on', () => {
    const stripe = createStripeProvider({ secretKey: 'sk_test_1', webhookSecret: SECRET });
    const parse = (event: unknown) => {
      const body = JSON.stringify(event);
      return stripe.parseWebhook(body, new Headers({ 'stripe-signature': sign(body) }), NOW);
    };
    expect(
      parse({ id: 'evt_1', type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_status: 'paid', payment_intent: 'pi_1', client_reference_id: 'NTG-1', amount_total: 4999, currency: 'usd' } } }),
    ).toEqual({ type: 'checkout_completed', eventId: 'evt_1', sessionId: 'cs_1', orderRef: 'NTG-1', paymentIntentId: 'pi_1', amount: 4999, currency: 'USD' });
    expect(parse({ id: 'evt_2', type: 'checkout.session.completed', data: { object: { id: 'cs_1', payment_status: 'unpaid' } } })).toMatchObject({ type: 'ignored' });
    expect(parse({ id: 'evt_3', type: 'checkout.session.expired', data: { object: { id: 'cs_1' } } })).toEqual({ type: 'checkout_expired', eventId: 'evt_3', sessionId: 'cs_1' });
    expect(parse({ id: 'evt_4', type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', amount_refunded: 4999, refunded: true } } })).toEqual({
      type: 'refunded', eventId: 'evt_4', paymentIntentId: 'pi_1', amountRefunded: 4999, fully: true,
    });
    expect(parse({ id: 'evt_5', type: 'charge.dispute.created', data: { object: { id: 'dp_1', payment_intent: 'pi_1', reason: 'fraudulent', amount: 4999 } } })).toEqual({
      type: 'dispute_opened', eventId: 'evt_5', paymentIntentId: 'pi_1', disputeId: 'dp_1', reason: 'fraudulent', amount: 4999,
    });
    expect(parse({ id: 'evt_6', type: 'charge.dispute.closed', data: { object: { id: 'dp_1', payment_intent: 'pi_1', status: 'won' } } })).toMatchObject({ type: 'dispute_closed', status: 'won' });
    expect(parse({ id: 'evt_7', type: 'customer.created', data: { object: {} } })).toEqual({ type: 'ignored', eventId: 'evt_7', providerType: 'customer.created' });
  });
});
