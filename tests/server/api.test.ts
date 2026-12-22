import { afterEach, describe, expect, it } from 'vitest';
import { COMMERCE } from '../../src/data/commerce';
import { POST as createOrderRoute } from '../../src/pages/api/orders/index';
import { POST as verifyRoute } from '../../src/pages/api/orders/verify';
import { POST as emailWebhook } from '../../src/pages/api/webhooks/email';
import { GET as health } from '../../src/pages/api/health';
import { dispatchDueEmails } from '../../src/server/outbox';
import { setRuntimeForTests } from '../../src/server/runtime';
import { events, lastVerificationToken, makeRuntime, orderRequest, SITE, type TestRuntime } from '../helpers/server';

afterEach(() => setRuntimeForTests(null));

function use(rt: TestRuntime) {
  setRuntimeForTests(rt);
  return rt;
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`${SITE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: SITE, 'user-agent': 'test-agent', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

// Astro passes more context; routes only use these.
const call = (route: typeof createOrderRoute, request: Request, clientAddress = '192.0.2.1') =>
  route({ request, clientAddress } as never) as Promise<Response>;

describe('POST /api/orders', () => {
  it('creates an order (201) and records the socket address', async () => {
    const rt = use(makeRuntime());
    const res = await call(createOrderRoute, post('/api/orders', orderRequest()));
    expect(res.status).toBe(201);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = (await res.json()) as { ok: boolean; orderRef: string };
    expect(body.ok).toBe(true);
    expect(rt.db.prepare('SELECT created_ip, created_ua FROM orders').get()).toEqual({ created_ip: '192.0.2.1', created_ua: 'test-agent' });
  });

  it('uses X-Real-IP only behind a trusted proxy', async () => {
    const rt = use(makeRuntime({ TRUST_PROXY: '1' }));
    await call(createOrderRoute, post('/api/orders', orderRequest(), { 'x-real-ip': '203.0.113.50', 'x-forwarded-for': '6.6.6.6' }));
    expect(rt.db.prepare('SELECT created_ip FROM orders').get()).toEqual({ created_ip: '203.0.113.50' });

    const rt2 = use(makeRuntime());
    await call(createOrderRoute, post('/api/orders', orderRequest(), { 'x-real-ip': '203.0.113.50' }));
    expect(rt2.db.prepare('SELECT created_ip FROM orders').get()).toEqual({ created_ip: '192.0.2.1' });
  });

  it('refuses cross-origin requests', async () => {
    use(makeRuntime());
    expect((await call(createOrderRoute, post('/api/orders', orderRequest(), { origin: 'https://evil.test' }))).status).toBe(403);
  });

  it('refuses non-JSON and oversized bodies', async () => {
    use(makeRuntime());
    expect((await call(createOrderRoute, post('/api/orders', 'a=b', { 'content-type': 'application/x-www-form-urlencoded' }))).status).toBe(415);
    expect((await call(createOrderRoute, post('/api/orders', '{bad json'))).status).toBe(400);
    const big = JSON.stringify({ ...orderRequest(), website: 'x'.repeat(40_000) });
    expect((await call(createOrderRoute, post('/api/orders', big))).status).toBe(413);
  });

  it('maps errors to statuses', async () => {
    use(makeRuntime());
    expect((await call(createOrderRoute, post('/api/orders', orderRequest({ expectedTotal: 1 })))).status).toBe(409);
    expect((await call(createOrderRoute, post('/api/orders', orderRequest({ consents: {} })))).status).toBe(422);
  });

  it('rate-limits per client address', async () => {
    use(makeRuntime());
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await call(createOrderRoute, post('/api/orders', orderRequest()), '198.51.100.1')).status);
    expect(statuses.slice(0, 5).every((s) => s === 201)).toBe(true);
    expect(statuses.slice(5)).toEqual([429, 429]);
    expect((await call(createOrderRoute, post('/api/orders', orderRequest()), '198.51.100.2')).status).toBe(201);
  });

  it('answers closed when checkout is closed', async () => {
    use(makeRuntime());
    const commerce = COMMERCE as { checkoutMode: string };
    const previous = commerce.checkoutMode;
    commerce.checkoutMode = 'closed';
    try {
      const res = await call(createOrderRoute, post('/api/orders', orderRequest()));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ ok: false, error: 'closed' });
    } finally {
      commerce.checkoutMode = previous;
    }
  });
});

describe('POST /api/orders/verify', () => {
  it('verifies via the confirmation page flow', async () => {
    const rt = use(makeRuntime());
    await call(createOrderRoute, post('/api/orders', orderRequest()));
    const token = lastVerificationToken(rt);
    const res = await call(verifyRoute, post('/api/orders/verify', { token }), '198.51.100.20');
    expect(res.status).toBe(200);
    expect(rt.db.prepare('SELECT status, verified_ip FROM orders').get()).toEqual({ status: 'verified', verified_ip: '198.51.100.20' });
    expect((await call(verifyRoute, post('/api/orders/verify', { token: 'nope-nope-nope-nope-nope' }))).status).toBe(404);
    expect((await call(verifyRoute, post('/api/orders/verify', { token }, { origin: 'https://evil.test' }))).status).toBe(403);
  });
});

describe('POST /api/webhooks/email', () => {
  const auth = (user: string, pass: string) => ({ authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });

  it('is disabled without credentials and requires them when configured', async () => {
    use(makeRuntime());
    expect((await call(emailWebhook, post('/api/webhooks/email', {}))).status).toBe(404);
    use(makeRuntime({ POSTMARK_WEBHOOK_USER: 'pm', POSTMARK_WEBHOOK_PASSWORD: 'secret' }));
    expect((await call(emailWebhook, post('/api/webhooks/email', {}, auth('pm', 'wrong')))).status).toBe(401);
  });

  it('records delivery evidence once per event', async () => {
    const rt = use(makeRuntime({ POSTMARK_WEBHOOK_USER: 'pm', POSTMARK_WEBHOOK_PASSWORD: 'secret' }));
    const created = (await (await call(createOrderRoute, post('/api/orders', orderRequest()))).json()) as { orderRef: string };
    await dispatchDueEmails(rt.db, rt.mailer, rt.clock); // sent as msg-1
    const delivery = { RecordType: 'Delivery', MessageID: 'msg-1', Recipient: 'ada@example.com', DeliveredAt: '2026-12-22T10:00:05Z' };

    const first = await call(emailWebhook, post('/api/webhooks/email', delivery, auth('pm', 'secret')));
    expect(await first.json()).toEqual({ ok: true, outcome: 'recorded' });
    const again = await call(emailWebhook, post('/api/webhooks/email', delivery, auth('pm', 'secret')));
    expect(await again.json()).toEqual({ ok: true, outcome: 'duplicate' });
    const unknown = await call(emailWebhook, post('/api/webhooks/email', { ...delivery, MessageID: 'other' }, auth('pm', 'secret')));
    expect(await unknown.json()).toEqual({ ok: true, outcome: 'ignored' });

    expect(events(rt, created.orderRef).filter((e) => e === 'email_delivered')).toHaveLength(1);
  });
});

describe('GET /api/health', () => {
  it('reports ok', async () => {
    use(makeRuntime());
    const res = (await health({} as never)) as Response;
    expect(res.status).toBe(200);
  });
});
