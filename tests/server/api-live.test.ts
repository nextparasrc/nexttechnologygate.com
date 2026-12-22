import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { POST as paymentsWebhook } from '../../src/pages/api/webhooks/payments';
import { POST as claimRoute } from '../../src/pages/api/downloads/index';
import { GET as fileRoute } from '../../src/pages/api/downloads/file';
import { handlePaymentEvent } from '../../src/server/orders/payment';
import { createOrder, verifyEmail } from '../../src/server/orders/service';
import { createStripeProvider } from '../../src/server/payments/stripe';
import { setRuntimeForTests } from '../../src/server/runtime';
import {
  CTX,
  deliveryTokens,
  lastVerificationToken,
  makeLiveRuntime,
  makeRuntime,
  orderRequest,
  restoreCheckoutMode,
  SITE,
} from '../helpers/server';

afterEach(() => {
  setRuntimeForTests(null);
  restoreCheckoutMode();
});

describe('POST /api/webhooks/payments', () => {
  it('is disabled without a payment provider', async () => {
    setRuntimeForTests(makeRuntime());
    const res = (await paymentsWebhook({ request: new Request(`${SITE}/api/webhooks/payments`, { method: 'POST', body: '{}' }) } as never)) as Response;
    expect(res.status).toBe(404);
  });

  it('rejects unsigned or forged events before reading them', async () => {
    const rt = makeRuntime({}, createStripeProvider({ secretKey: 'sk_test_x', webhookSecret: 'whsec_real' }));
    setRuntimeForTests(rt);
    const body = JSON.stringify({ id: 'evt_1', type: 'charge.refunded', data: { object: {} } });
    const t = Math.floor(rt.clock().getTime() / 1000);
    const forged = `t=${t},v1=${createHmac('sha256', 'whsec_guess').update(`${t}.${body}`).digest('hex')}`;
    for (const headers of [{}, { 'stripe-signature': forged }] as Record<string, string>[]) {
      const res = (await paymentsWebhook({ request: new Request(`${SITE}/api/webhooks/payments`, { method: 'POST', body, headers }) } as never)) as Response;
      expect(res.status).toBe(400);
    }
    const good = `t=${t},v1=${createHmac('sha256', 'whsec_real').update(`${t}.${body}`).digest('hex')}`;
    const res = (await paymentsWebhook({ request: new Request(`${SITE}/api/webhooks/payments`, { method: 'POST', body, headers: { 'stripe-signature': good } }) } as never)) as Response;
    expect(res.status).toBe(200);
  });
});

describe('download routes', () => {
  it('claims over HTTP and streams the file with safe headers', async () => {
    const rt = makeLiveRuntime();
    setRuntimeForTests(rt);
    const created = createOrder(orderRequest(), CTX, rt.orderDeps);
    if (!created.ok) throw new Error('setup');
    await verifyEmail(lastVerificationToken(rt), CTX, rt.orderDeps);
    rt.provider.details = { amount: created.total };
    await handlePaymentEvent({ type: 'checkout_completed', eventId: 'evt_http', sessionId: 'cs_1', orderRef: null, paymentIntentId: 'pi_1', amount: created.total, currency: 'USD' }, rt.orderDeps);

    const claim = (await claimRoute({
      request: new Request(`${SITE}/api/downloads`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: SITE },
        body: JSON.stringify({ token: deliveryTokens(rt)[0] }),
      }),
      clientAddress: '203.0.113.5',
    } as never)) as Response;
    expect(claim.status).toBe(200);
    const { url } = (await claim.json()) as { url: string };

    const file = (await fileRoute({ request: new Request(`${SITE}${url}`), url: new URL(url, SITE), clientAddress: '203.0.113.5' } as never)) as Response;
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('application/pdf');
    expect(file.headers.get('content-disposition')).toBe('attachment; filename="machine-learning-foundations.pdf"');
    expect(file.headers.get('cache-control')).toBe('no-store');
    expect(await file.text()).toBe('contents of ml-foundations/machine-learning-foundations.pdf');

    const again = (await fileRoute({ request: new Request(`${SITE}${url}`), url: new URL(url, SITE), clientAddress: '203.0.113.5' } as never)) as Response;
    expect(again.status).toBe(410);
  });
});
