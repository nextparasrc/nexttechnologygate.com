import { afterEach, describe, expect, it } from 'vitest';
import { COMMERCE } from '../../src/data/commerce';
import { claimDownload, redeemTicket, resendDownloads } from '../../src/server/orders/downloads';
import { buildEvidence } from '../../src/server/orders/evidence';
import { handlePaymentEvent, redeliverOrder } from '../../src/server/orders/payment';
import { createOrder, expireStaleOrders, verifyEmail } from '../../src/server/orders/service';
import type { PaymentEvent } from '../../src/server/payments/provider';
import {
  CTX,
  deliveryTokens,
  events,
  lastVerificationToken,
  makeLiveRuntime,
  orderRequest,
  restoreCheckoutMode,
  SITE,
  type LiveRuntime,
} from '../helpers/server';

afterEach(restoreCheckoutMode);

const ML = { productId: 'ml-foundations', optionId: 'standard', quantity: 1 }; // 4999, 3 files
const TRAINING = { productId: 'one-to-one-training', optionId: 'single', quantity: 1 }; // 7900

async function placeAndVerify(rt: LiveRuntime, lines = [ML]) {
  const created = createOrder(orderRequest({ lines }), CTX, rt.orderDeps);
  if (!created.ok) throw new Error(`setup: ${JSON.stringify(created)}`);
  const verified = await verifyEmail(lastVerificationToken(rt), { ip: '198.51.100.9', ua: 'browser' }, rt.orderDeps);
  return { ref: created.orderRef, total: created.total, verified };
}

let eventCounter = 0;
function completed(sessionId: string, amount: number): PaymentEvent {
  eventCounter += 1;
  return { type: 'checkout_completed', eventId: `evt_${eventCounter}`, sessionId, orderRef: null, paymentIntentId: `pi_${sessionId}`, amount, currency: 'USD' };
}

async function pay(rt: LiveRuntime, total: number, sessionId = 'cs_1') {
  rt.provider.details = { amount: total };
  return handlePaymentEvent(completed(sessionId, total), rt.orderDeps);
}

const status = (rt: LiveRuntime) => (rt.db.prepare('SELECT status FROM orders').get() as { status: string }).status;
const emailKinds = (rt: LiveRuntime) => (rt.db.prepare('SELECT kind FROM email_outbox ORDER BY id').all() as { kind: string }[]).map((r) => r.kind);

describe('live checkout: verify → pay', () => {
  it('sends the customer to a hosted payment page with 3-D Secure-ready parameters', async () => {
    const rt = makeLiveRuntime();
    const { ref, verified } = await placeAndVerify(rt);
    expect(verified).toEqual({ ok: true, orderRef: ref, next: 'payment', url: 'https://pay.test/cs_1' });
    const session = rt.provider.sessions[0]!;
    expect(session).toMatchObject({
      orderRef: ref,
      email: 'ada@example.com',
      currency: 'USD',
      successUrl: `${SITE}/checkout/complete/?ref=${ref}`,
      cancelUrl: `${SITE}/checkout/complete/?ref=${ref}&status=cancelled`,
      idempotencyKey: `checkout:${ref}:1`,
    });
    expect(session.lines).toEqual([{ name: 'Machine Learning Foundations: Python & R in Practice (E-book + code templates)', unitAmount: 4999, quantity: 1 }]);
    expect(status(rt)).toBe('payment_pending');
    // Live mode sends nothing on verification; the receipt comes with payment.
    expect(emailKinds(rt)).toEqual(['verify']);
  });

  it('reuses an open payment page and creates a new one after it expires', async () => {
    const rt = makeLiveRuntime();
    await placeAndVerify(rt);
    const token = lastVerificationToken(rt);
    const again = await verifyEmail(token, CTX, rt.orderDeps);
    expect(again).toMatchObject({ next: 'payment', url: 'https://pay.test/cs_1' });
    expect(rt.provider.sessions).toHaveLength(1);

    rt.advance(COMMERCE.paymentSessionTtlMinutes * 60_000);
    expect(await verifyEmail(token, CTX, rt.orderDeps)).toMatchObject({ next: 'payment', url: 'https://pay.test/cs_2' });
  });

  it('reports a provider outage without changing the order', async () => {
    const rt = makeLiveRuntime();
    rt.provider.failNextCheckout = true;
    const { ref, verified } = await placeAndVerify(rt);
    expect(verified).toEqual({ ok: false, error: 'server' });
    expect(status(rt)).toBe('verified');
    expect(events(rt, ref)).toContain('payment_session_failed');
  });
});

describe('payment webhooks and fulfilment', () => {
  it('records the payment evidence and delivers digital products', async () => {
    const rt = makeLiveRuntime();
    const { ref, total } = await placeAndVerify(rt);
    expect(await pay(rt, total)).toBe('recorded');

    expect(status(rt)).toBe('fulfilled');
    expect(rt.db.prepare('SELECT status, three_ds_result, card_last4, risk_level FROM payments').get()).toEqual({
      status: 'paid',
      three_ds_result: 'authenticated',
      card_last4: '4242',
      risk_level: 'normal',
    });
    expect(events(rt, ref)).toEqual(expect.arrayContaining(['payment_succeeded', 'delivery_queued']));
    expect(emailKinds(rt)).toEqual(['verify', 'delivery', 'team_alert']);
    const delivery = rt.db.prepare(`SELECT text_body FROM email_outbox WHERE kind = 'delivery'`).get() as { text_body: string };
    expect(delivery.text_body).toContain('E-book (PDF)');
    expect(delivery.text_body).toContain('VISA •••• 4242');
    expect(deliveryTokens(rt)).toHaveLength(3);
    // The second verify click now reports the order as paid.
    expect(await verifyEmail(lastVerificationToken(rt), CTX, rt.orderDeps)).toEqual({ ok: true, orderRef: ref, next: 'paid' });
  });

  it('processes each provider event once', async () => {
    const rt = makeLiveRuntime();
    const { total } = await placeAndVerify(rt);
    rt.provider.details = { amount: total };
    const event = completed('cs_1', total);
    expect(await handlePaymentEvent(event, rt.orderDeps)).toBe('recorded');
    expect(await handlePaymentEvent(event, rt.orderDeps)).toBe('duplicate');
    expect(emailKinds(rt).filter((k) => k === 'delivery')).toHaveLength(1);
  });

  it('alerts the team when an order is paid twice and delivers only once', async () => {
    const rt = makeLiveRuntime();
    const { ref, total } = await placeAndVerify(rt);
    rt.advance(COMMERCE.paymentSessionTtlMinutes * 60_000); // first page expires, customer opens a second
    await verifyEmail(lastVerificationToken(rt), CTX, rt.orderDeps);
    await pay(rt, total, 'cs_1');
    await pay(rt, total, 'cs_2');
    expect(emailKinds(rt).filter((k) => k === 'delivery')).toHaveLength(1);
    const alerts = rt.db.prepare(`SELECT subject FROM email_outbox WHERE kind = 'team_alert'`).all() as { subject: string }[];
    expect(alerts.map((a) => a.subject)).toContain(`ACTION NEEDED: duplicate payment, refund one: ${ref}`);
  });

  it('holds delivery when the amount paid does not match the order', async () => {
    const rt = makeLiveRuntime();
    const { ref } = await placeAndVerify(rt);
    await pay(rt, 100);
    expect(status(rt)).toBe('paid');
    expect(events(rt, ref)).toContain('payment_amount_mismatch');
    expect(emailKinds(rt)).toEqual(['verify', 'team_alert']);
  });

  it('accepts a payment that lands after the order expired', async () => {
    const rt = makeLiveRuntime();
    const { total } = await placeAndVerify(rt);
    rt.advance(COMMERCE.unpaidOrderTtlHours * 3_600_000);
    expect(expireStaleOrders(rt.db, rt.clock)).toBe(1);
    await pay(rt, total);
    expect(status(rt)).toBe('fulfilled');
  });

  it('blocks delivery when files are missing, then delivers on operator retry', async () => {
    const rt = makeLiveRuntime({ excludeFiles: ['ml-foundations/machine-learning-foundations.epub'] });
    const { ref, total } = await placeAndVerify(rt);
    await pay(rt, total);
    expect(status(rt)).toBe('paid');
    expect(events(rt, ref)).toContain('delivery_blocked');
    expect(emailKinds(rt)).not.toContain('delivery');
    expect(redeliverOrder(ref, rt.orderDeps)).toMatchObject({ ok: false, error: 'missing_files' });

    rt.orderDeps.deliverablesDir = makeLiveRuntime().dir; // files now in place
    expect(redeliverOrder(ref, rt.orderDeps)).toEqual({ ok: true, ref, status: 'fulfilled' });
    expect(emailKinds(rt)).toContain('delivery');
    expect(redeliverOrder(ref, rt.orderDeps)).toMatchObject({ ok: false, error: 'not_blocked' });
  });

  it('confirms scope for services and marks the order in progress', async () => {
    const rt = makeLiveRuntime();
    const { total } = await placeAndVerify(rt, [ML, TRAINING]);
    await pay(rt, total);
    expect(status(rt)).toBe('in_progress');
    expect(emailKinds(rt)).toEqual(['verify', 'delivery', 'service_confirmation', 'team_alert']);
  });

  it('revokes downloads on full refund and flags disputes for the team', async () => {
    const rt = makeLiveRuntime();
    const { ref, total } = await placeAndVerify(rt);
    await pay(rt, total);
    const token = deliveryTokens(rt)[0]!;

    expect(await handlePaymentEvent({ type: 'dispute_opened', eventId: 'evt_d', paymentIntentId: 'pi_cs_1', disputeId: 'dp_1', reason: 'fraudulent', amount: total }, rt.orderDeps)).toBe('recorded');
    expect(status(rt)).toBe('disputed');
    const alert = rt.db.prepare(`SELECT subject, text_body FROM email_outbox WHERE kind = 'team_alert' ORDER BY id DESC LIMIT 1`).get() as { subject: string; text_body: string };
    expect(alert.subject).toContain('dispute');
    expect(alert.text_body).toContain(`pnpm orders:evidence ${ref}`);
    expect(claimDownload(token, CTX, rt.orderDeps).ok).toBe(true); // still downloadable while disputed

    await handlePaymentEvent({ type: 'refunded', eventId: 'evt_r', paymentIntentId: 'pi_cs_1', amountRefunded: total, fully: true }, rt.orderDeps);
    expect(status(rt)).toBe('refunded');
    expect(claimDownload(token, CTX, rt.orderDeps)).toEqual({ ok: false, error: 'unavailable' });
  });

  it('ignores events for sessions it never created', async () => {
    const rt = makeLiveRuntime();
    expect(await handlePaymentEvent(completed('cs_unknown', 100), rt.orderDeps)).toBe('ignored');
    expect(await handlePaymentEvent({ type: 'ignored', eventId: 'evt_x', providerType: 'customer.created' }, rt.orderDeps)).toBe('ignored');
  });
});

describe('downloads', () => {
  async function paidOrder() {
    const rt = makeLiveRuntime();
    const { ref, total } = await placeAndVerify(rt);
    await pay(rt, total);
    return { rt, ref, tokens: deliveryTokens(rt) };
  }

  it('exchanges a claim for a single-use ticket and records who downloaded', async () => {
    const { rt, ref, tokens } = await paidOrder();
    const claim = claimDownload(tokens[0], CTX, rt.orderDeps);
    expect(claim).toMatchObject({ ok: true, label: 'E-book (PDF)', remaining: COMMERCE.downloadLinkMaxUses - 1 });
    if (!claim.ok) return;
    const ticket = new URL(claim.url, SITE).searchParams.get('ticket');

    const downloader = { ip: '203.0.113.99', ua: 'customer-laptop' };
    const file = redeemTicket(ticket, downloader, rt.orderDeps);
    expect(file).toMatchObject({ ok: true, filename: 'machine-learning-foundations.pdf' });
    expect(redeemTicket(ticket, downloader, rt.orderDeps)).toEqual({ ok: false }); // single use

    const downloaded = rt.db.prepare(`SELECT ip, ua, data FROM order_events WHERE type = 'file_downloaded'`).all() as { ip: string; ua: string; data: string }[];
    expect(downloaded).toHaveLength(1);
    expect(downloaded[0]).toMatchObject(downloader);
    expect(JSON.parse(downloaded[0]!.data)).toMatchObject({ productId: 'ml-foundations', file: 'pdf', use: 1 });
    expect(events(rt, ref)).toContain('file_downloaded');
  });

  it('enforces the per-link limit, ticket expiry and link expiry', async () => {
    const { rt, tokens } = await paidOrder();
    for (let i = 0; i < COMMERCE.downloadLinkMaxUses; i++) expect(claimDownload(tokens[1], CTX, rt.orderDeps).ok).toBe(true);
    expect(claimDownload(tokens[1], CTX, rt.orderDeps)).toEqual({ ok: false, error: 'used_up' });

    const claim = claimDownload(tokens[2], CTX, rt.orderDeps);
    rt.advance(2 * 60_000 + 1);
    expect(claim.ok && redeemTicket(new URL(claim.url, SITE).searchParams.get('ticket'), CTX, rt.orderDeps)).toEqual({ ok: false });

    rt.advance(COMMERCE.downloadLinkTtlDays * 86_400_000);
    expect(claimDownload(tokens[0], CTX, rt.orderDeps)).toEqual({ ok: false, error: 'expired' });
    expect(claimDownload('nope-nope-nope-nope-nope', CTX, rt.orderDeps)).toEqual({ ok: false, error: 'invalid' });
  });

  it('resends fresh links to the order address with a cooldown and a cap', async () => {
    const { rt, tokens } = await paidOrder();
    expect(resendDownloads(tokens[0], CTX, rt.orderDeps)).toEqual({ ok: false, error: 'too_soon' });
    rt.advance(COMMERCE.downloadResendCooldownMinutes * 60_000);
    expect(resendDownloads(tokens[0], CTX, rt.orderDeps)).toEqual({ ok: true, email: 'a***@example.com' });
    // Old links are replaced by the new ones.
    expect(claimDownload(tokens[0], CTX, rt.orderDeps)).toEqual({ ok: false, error: 'expired' });
    expect(claimDownload(deliveryTokens(rt)[0], CTX, rt.orderDeps).ok).toBe(true);

    for (let i = 1; i < COMMERCE.downloadMaxResends; i++) {
      rt.advance(COMMERCE.downloadResendCooldownMinutes * 60_000);
      expect(resendDownloads(deliveryTokens(rt)[0], CTX, rt.orderDeps).ok).toBe(true);
    }
    rt.advance(COMMERCE.downloadResendCooldownMinutes * 60_000);
    expect(resendDownloads(deliveryTokens(rt)[0], CTX, rt.orderDeps)).toEqual({ ok: false, error: 'limit' });
  });
});

describe('evidence pack', () => {
  it('assembles the full record of an order', async () => {
    const rt = makeLiveRuntime();
    const { ref, total } = await placeAndVerify(rt);
    await pay(rt, total);
    const claim = claimDownload(deliveryTokens(rt)[0], CTX, rt.orderDeps);
    if (claim.ok) redeemTicket(new URL(claim.url, SITE).searchParams.get('ticket'), { ip: '203.0.113.99', ua: 'laptop' }, rt.orderDeps);

    const md = buildEvidence(rt.db, ref, rt.clock(), SITE)!;
    expect(md).toContain(`# Evidence pack: order ${ref}`);
    expect(md).toContain('from IP 198.51.100.9 (browser)'); // email verification
    expect(md).toContain('authenticated (version 2.2.0)');
    expect(md).toContain('visa •••• 4242');
    expect(md).toContain('I have read and agree to the Sales Terms [/sales-terms]');
    expect(md).toContain('| ml-foundations/pdf | 203.0.113.99 | laptop | 1/5 |');
    expect(buildEvidence(rt.db, 'NTG-NOPE', rt.clock(), SITE)).toBeNull();
  });
});
