import { describe, expect, it } from 'vitest';
import { COMMERCE } from '../../src/data/commerce';
import { CONSENTS } from '../../src/data/consents';
import { dispatchDueEmails } from '../../src/server/outbox';
import { createOrder, expireStaleOrders, verifyEmail, VERIFICATION_RESEND_COOLDOWN_MS } from '../../src/server/orders/service';
import { CTX, events, lastVerificationToken, makeRuntime, orderRequest, SITE } from '../helpers/server';

describe('createOrder', () => {
  it('records the order, lines, consents, evidence and queues verification', async () => {
    const rt = makeRuntime();
    const req = orderRequest({
      lines: [
        { productId: 'ml-foundations', optionId: 'standard', quantity: 1 },
        { productId: 'one-to-one-training', optionId: 'pack-5', quantity: 2 },
      ],
      customer: { name: ' Ada ', email: 'Ada@Example.com', emailConfirm: 'ada@example.com', country: 'GB', notes: 'Fridays' },
    });
    const res = createOrder(req, CTX, rt.orderDeps);
    expect(res).toMatchObject({ ok: true, email: 'Ada@Example.com', total: 4999 + 2 * 34900 });
    if (!res.ok) return;
    expect(res.orderRef).toMatch(/^NTG-20261222-[2-9A-HJKMNP-Z]{6}$/);

    const order = rt.db.prepare('SELECT * FROM orders WHERE ref = ?').get(res.orderRef) as Record<string, unknown>;
    expect(order).toMatchObject({
      status: 'pending_verification',
      name: 'Ada',
      email_lc: 'ada@example.com',
      country: 'GB',
      notes: 'Fridays',
      created_ip: CTX.ip,
      created_ua: CTX.ua,
      checkout_mode: COMMERCE.checkoutMode,
    });
    const consents = rt.db.prepare('SELECT consent_key, version, text_snapshot, ip FROM consents').all() as Record<string, string>[];
    expect(consents.map((c) => c.consent_key).sort()).toEqual(['digitalWaiver', 'terms']);
    expect(consents.find((c) => c.consent_key === 'digitalWaiver')!.text_snapshot).toContain('14-day');
    expect(consents.find((c) => c.consent_key === 'terms')!.text_snapshot).toBe(
      'I have read and agree to the Sales Terms [/sales-terms] and the Privacy Policy [/privacy].',
    );
    expect(events(rt, res.orderRef)).toEqual(['order_created', 'verification_queued']);

    const token = lastVerificationToken(rt);
    const verifyEmailRow = rt.db.prepare(`SELECT text_body FROM email_outbox WHERE kind='verify'`).get() as { text_body: string };
    expect(verifyEmailRow.text_body).toContain(`${SITE}/checkout/confirm/#token=${token}`);
    // Only the hash is stored.
    expect(JSON.stringify(rt.db.prepare('SELECT * FROM tokens').all())).not.toContain(token);
  });

  it('drops project notes when the cart has no services', async () => {
    const rt = makeRuntime();
    const res = createOrder(orderRequest({ customer: { ...orderRequest().customer, notes: 'x' } }), CTX, rt.orderDeps);
    expect(res.ok && (rt.db.prepare('SELECT notes FROM orders').get() as { notes: null }).notes).toBeNull();
  });

  it('re-prices on the server and rejects a stale total', async () => {
    const rt = makeRuntime();
    const res = createOrder(orderRequest({ expectedTotal: 100 }), CTX, rt.orderDeps);
    expect(res).toEqual({ ok: false, error: 'price_changed', total: 4999 });
  });

  it('rejects hidden, unknown and over-limit lines', async () => {
    const rt = makeRuntime();
    expect(createOrder(orderRequest({ lines: [{ productId: 'custom-video-production', optionId: 's5', quantity: 1 }] }), CTX, rt.orderDeps)).toEqual({
      ok: false,
      error: 'unavailable',
      productIds: ['custom-video-production'],
    });
    expect(createOrder(orderRequest({ lines: [{ productId: 'ml-foundations', optionId: 'standard', quantity: 2 }] }), CTX, rt.orderDeps)).toMatchObject({
      error: 'validation',
      fields: { lines: 'invalid' },
    });
    const dup = { productId: 'one-to-one-training', optionId: 'single', quantity: 1 };
    expect(createOrder(orderRequest({ lines: [dup, dup] }), CTX, rt.orderDeps)).toMatchObject({ error: 'validation' });
  });

  it('validates fields and required consents', async () => {
    const rt = makeRuntime();
    const res = createOrder(
      orderRequest({
        customer: { name: '', email: 'nope', emailConfirm: 'other@x.com', country: 'XX' },
        consents: {},
      }),
      CTX,
      rt.orderDeps,
    );
    expect(res).toEqual({
      ok: false,
      error: 'validation',
      fields: {
        name: 'required',
        email: 'email',
        emailConfirm: 'emailMismatch',
        country: 'invalid',
        'consent-terms': 'consent',
        'consent-digitalWaiver': 'consent',
      },
    });
    // The digital waiver is not required for a services-only cart.
    const services = orderRequest({
      lines: [{ productId: 'one-to-one-training', optionId: 'single', quantity: 1 }],
      consents: { terms: CONSENTS[0]!.current.version },
    });
    expect(createOrder(services, CTX, rt.orderDeps).ok).toBe(true);
  });

  it('asks for a reload when the consent wording on screen is out of date', async () => {
    const rt = makeRuntime();
    expect(createOrder(orderRequest({ consents: { terms: '2000-01-01', digitalWaiver: '2000-01-01' } }), CTX, rt.orderDeps)).toEqual({
      ok: false,
      error: 'stale',
    });
  });

  it('rejects malformed bodies and silently drops honeypot submissions', async () => {
    const rt = makeRuntime();
    expect(createOrder({ nope: true }, CTX, rt.orderDeps)).toMatchObject({ error: 'validation', fields: { form: 'invalid' } });
    expect(createOrder(orderRequest({ website: 'http://spam' }), CTX, rt.orderDeps).ok).toBe(true);
    expect(rt.db.prepare('SELECT count(*) AS n FROM orders').get()).toEqual({ n: 0 });
  });

  it('is idempotent per checkout attempt', async () => {
    const rt = makeRuntime();
    const req = orderRequest();
    const a = createOrder(req, CTX, rt.orderDeps);
    const b = createOrder(req, CTX, rt.orderDeps);
    expect(b).toEqual(a);
    expect(rt.db.prepare('SELECT count(*) AS n FROM orders').get()).toEqual({ n: 1 });
    expect(rt.db.prepare('SELECT count(*) AS n FROM email_outbox').get()).toEqual({ n: 1 });
    // Same key, different cart = a different request; refuse rather than guess.
    expect(createOrder({ ...req, lines: [{ productId: 'developer-x', optionId: 'y', quantity: 1 }] }, CTX, rt.orderDeps)).toMatchObject({ ok: false });
    expect(createOrder({ ...req, customer: { ...req.customer, email: 'b@x.com', emailConfirm: 'b@x.com' } }, CTX, rt.orderDeps)).toEqual({
      ok: false,
      error: 'stale',
    });
  });

  it('reuses a pending duplicate and re-sends its link at most once per cooldown', async () => {
    const rt = makeRuntime();
    const first = createOrder(orderRequest(), CTX, rt.orderDeps);
    const oldToken = lastVerificationToken(rt);
    const second = createOrder(orderRequest(), CTX, rt.orderDeps); // new attempt, same cart + email
    expect(second.ok && first.ok && second.orderRef).toBe(first.ok && first.orderRef);
    expect(rt.db.prepare(`SELECT count(*) AS n FROM email_outbox WHERE kind='verify'`).get()).toEqual({ n: 1 });

    rt.advance(VERIFICATION_RESEND_COOLDOWN_MS);
    createOrder(orderRequest(), CTX, rt.orderDeps);
    expect(rt.db.prepare(`SELECT count(*) AS n FROM email_outbox WHERE kind='verify'`).get()).toEqual({ n: 2 });
    // The superseded link no longer works; the new one does.
    expect(await verifyEmail(oldToken, CTX, rt.orderDeps)).toEqual({ ok: false, error: 'expired' });
    expect((await verifyEmail(lastVerificationToken(rt), CTX, rt.orderDeps)).ok).toBe(true);
  });
});

describe('verifyEmail', () => {
  it('verifies once, records evidence, queues customer and team emails', async () => {
    const rt = makeRuntime();
    const created = createOrder(orderRequest(), CTX, rt.orderDeps);
    if (!created.ok) throw new Error('setup');
    const token = lastVerificationToken(rt);
    rt.advance(60_000);

    const ctx = { ip: '198.51.100.9', ua: 'customer-browser' };
    expect(await verifyEmail(token, ctx, rt.orderDeps)).toEqual({ ok: true, orderRef: created.orderRef, next: 'received' });
    const order = rt.db.prepare('SELECT status, verified_ip, verified_ua, email_verified_at FROM orders').get();
    expect(order).toEqual({ status: 'verified', verified_ip: ctx.ip, verified_ua: ctx.ua, email_verified_at: '2026-12-22T10:01:00.000Z' });
    const kinds = (rt.db.prepare('SELECT kind, to_address FROM email_outbox ORDER BY id').all() as { kind: string; to_address: string }[]);
    expect(kinds).toEqual([
      { kind: 'verify', to_address: 'ada@example.com' },
      { kind: 'request_received', to_address: 'ada@example.com' },
      { kind: 'team_notification', to_address: COMMERCE.ordersEmail },
    ]);

    // A second click (or a scanner after the customer) is harmless and shows success.
    expect(await verifyEmail(token, ctx, rt.orderDeps)).toEqual({ ok: true, orderRef: created.orderRef, next: 'received' });
    expect(events(rt, created.orderRef).filter((e) => e === 'email_verified')).toHaveLength(1);
    expect(rt.db.prepare('SELECT count(*) AS n FROM email_outbox').get()).toEqual({ n: 3 });
  });

  it('rejects unknown and malformed tokens, and expired links', async () => {
    const rt = makeRuntime();
    expect(await verifyEmail('x'.repeat(43), CTX, rt.orderDeps)).toEqual({ ok: false, error: 'invalid' });
    expect(await verifyEmail('../../etc', CTX, rt.orderDeps)).toEqual({ ok: false, error: 'invalid' });
    expect(await verifyEmail(undefined, CTX, rt.orderDeps)).toEqual({ ok: false, error: 'invalid' });

    createOrder(orderRequest(), CTX, rt.orderDeps);
    const token = lastVerificationToken(rt);
    rt.advance(COMMERCE.verificationLinkTtlHours * 3_600_000);
    expect(await verifyEmail(token, CTX, rt.orderDeps)).toEqual({ ok: false, error: 'expired' });
  });

  it('expires unverified orders and keeps the trail append-only', async () => {
    const rt = makeRuntime();
    const created = createOrder(orderRequest(), CTX, rt.orderDeps);
    if (!created.ok) throw new Error('setup');
    rt.advance(COMMERCE.verificationLinkTtlHours * 3_600_000);
    expect(expireStaleOrders(rt.db, rt.clock)).toBe(1);
    expect(expireStaleOrders(rt.db, rt.clock)).toBe(0);
    expect(events(rt, created.orderRef)).toContain('order_expired');
    expect(() => rt.db.prepare('UPDATE order_events SET type = ?').run('tampered')).toThrow(/append-only/);
    expect(() => rt.db.prepare('DELETE FROM order_events').run()).toThrow(/append-only/);
  });
});

describe('email outbox', () => {
  it('delivers queued email and records the provider message id', async () => {
    const rt = makeRuntime();
    const created = createOrder(orderRequest(), CTX, rt.orderDeps);
    if (!created.ok) throw new Error('setup');
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(1);
    expect(rt.sent[0]).toMatchObject({ to: 'ada@example.com', tag: 'verify' });
    expect(rt.db.prepare('SELECT status, provider_message_id FROM email_outbox').get()).toEqual({ status: 'sent', provider_message_id: 'msg-1' });
    expect(events(rt, created.orderRef)).toContain('email_sent');
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(0); // nothing sent twice
  });

  it('retries transient failures with backoff and gives up on permanent ones', async () => {
    const rt = makeRuntime();
    const created = createOrder(orderRequest(), CTX, rt.orderDeps);
    if (!created.ok) throw new Error('setup');
    rt.failNext({ ok: false, permanent: false, error: 'postmark 503' });
    await dispatchDueEmails(rt.db, rt.mailer, rt.clock);
    expect(rt.db.prepare('SELECT status, attempts FROM email_outbox').get()).toEqual({ status: 'pending', attempts: 1 });
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(0); // not due yet
    rt.advance(30_000);
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(1);
    expect(rt.db.prepare('SELECT status, attempts FROM email_outbox').get()).toEqual({ status: 'sent', attempts: 2 });

    const rt2 = makeRuntime();
    const c2 = createOrder(orderRequest(), CTX, rt2.orderDeps);
    rt2.failNext({ ok: false, permanent: true, error: 'inactive recipient' });
    await dispatchDueEmails(rt2.db, rt2.mailer, rt2.clock);
    expect(rt2.db.prepare('SELECT status FROM email_outbox').get()).toEqual({ status: 'failed' });
    expect(c2.ok && events(rt2, c2.orderRef)).toContain('email_failed');
  });

  it('recovers rows left mid-send by a crash', async () => {
    const rt = makeRuntime();
    createOrder(orderRequest(), CTX, rt.orderDeps);
    rt.db.prepare(`UPDATE email_outbox SET status = 'sending', claimed_at = ?`).run(rt.clock().toISOString());
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(0);
    rt.advance(5 * 60_000 + 1);
    expect(await dispatchDueEmails(rt.db, rt.mailer, rt.clock)).toBe(1);
  });
});
