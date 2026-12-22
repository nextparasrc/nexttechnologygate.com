// Live mode: payment sessions, provider webhooks, and fulfilment.
//
// Network calls (creating a session, fetching payment details) always
// happen OUTSIDE database transactions; the state changes that follow
// are conditional UPDATEs, so a webhook racing a page load, or a
// webhook delivered twice, can't apply anything twice.

import { COMMERCE } from '../../data/commerce.ts';
import { localisedPath, type Locale } from '../../i18n/index.ts';
import { formatPrice } from '../../lib/catalog.ts';
import type { VerifyEmailResponse } from '../../lib/order-contract.ts';
import { createToken } from '../crypto.ts';
import { transaction, type Db } from '../db/connection.ts';
import {
  renderDeliveryEmail,
  renderServiceConfirmationEmail,
  renderTeamAlertEmail,
  type DownloadLink,
  type ReceiptInfo,
} from '../email/templates.ts';
import { enqueueEmail } from '../outbox.ts';
import type { PaymentEvent } from '../payments/provider.ts';
import { deliverablesFor, missingDeliverables } from './deliverables.ts';
import { appendEvent } from './events.ts';
import type { OrderDeps, RequestContext } from './service.ts';
import { loadSummary } from './summary.ts';

/** An open payment page is reused only if it has at least this long left. */
const REUSE_MIN_REMAINING_MS = 5 * 60_000;

interface OrderRow {
  id: number;
  ref: string;
  status: string;
  email: string;
  locale: Locale;
  total_minor: number;
  currency: string;
  expires_at: string;
}

const getOrder = (db: Db, id: number) =>
  db.prepare('SELECT id, ref, status, email, locale, total_minor, currency, expires_at FROM orders WHERE id = ?').get(id) as
    | OrderRow
    | undefined;

// ------------------------------------------------------------ start

export async function startPayment(orderId: number, ctx: RequestContext, deps: OrderDeps): Promise<VerifyEmailResponse> {
  const { db, clock } = deps;
  const now = clock();
  const order = getOrder(db, orderId);
  if (!order) return { ok: false, error: 'invalid' };
  if (['paid', 'fulfilled', 'in_progress', 'refunded', 'disputed'].includes(order.status)) {
    return { ok: true, orderRef: order.ref, next: 'paid' };
  }
  if (!['verified', 'payment_pending'].includes(order.status) || Date.parse(order.expires_at) <= now.getTime()) {
    return { ok: false, error: 'expired' };
  }

  const open = db
    .prepare(`SELECT checkout_url FROM payments WHERE order_id = ? AND status = 'open' AND expires_at > ? ORDER BY id DESC LIMIT 1`)
    .get(orderId, new Date(now.getTime() + REUSE_MIN_REMAINING_MS).toISOString()) as { checkout_url: string } | undefined;
  if (open) return { ok: true, orderRef: order.ref, next: 'payment', url: open.checkout_url };

  if (!deps.payments) throw new Error('live checkout without a payment provider');
  const attempt = (db.prepare('SELECT count(*) AS n FROM payments WHERE order_id = ?').get(orderId) as { n: number }).n + 1;
  const lines = db
    .prepare('SELECT title_snapshot, option_snapshot, unit_price_minor, quantity FROM order_lines WHERE order_id = ? ORDER BY id')
    .all(orderId) as { title_snapshot: string; option_snapshot: string; unit_price_minor: number; quantity: number }[];
  const completeUrl = `${deps.siteOrigin}${localisedPath('/checkout/complete', order.locale)}/?ref=${encodeURIComponent(order.ref)}`;
  const sessionExpiry = new Date(now.getTime() + COMMERCE.paymentSessionTtlMinutes * 60_000);

  const result = await deps.payments.createCheckout({
    orderRef: order.ref,
    email: order.email,
    locale: order.locale,
    currency: order.currency,
    lines: lines.map((l) => ({ name: `${l.title_snapshot} (${l.option_snapshot})`, unitAmount: l.unit_price_minor, quantity: l.quantity })),
    successUrl: completeUrl,
    cancelUrl: `${completeUrl}&status=cancelled`,
    expiresAt: sessionExpiry,
    idempotencyKey: `checkout:${order.ref}:${attempt}`,
  });

  const at = clock();
  if (!result.ok) {
    transaction(db, () => appendEvent(db, orderId, 'payment_session_failed', at, ctx.ip, ctx.ua, { error: result.error.slice(0, 300) }));
    console.error(`[shop] payment session for ${order.ref} failed: ${result.error}`);
    return { ok: false, error: 'server' };
  }

  return transaction(db, (): VerifyEmailResponse => {
    db.prepare(
      `INSERT OR IGNORE INTO payments (order_id, provider, session_id, status, checkout_url, amount_minor, currency, created_at, expires_at)
       VALUES (?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
    ).run(orderId, deps.payments!.name, result.sessionId, result.url, order.total_minor, order.currency, at.toISOString(), result.expiresAt.toISOString());
    // Keep the order alive at least as long as its payment page.
    const orderExpiry = new Date(Math.max(Date.parse(order.expires_at), result.expiresAt.getTime() + 3_600_000)).toISOString();
    db.prepare(
      `UPDATE orders SET status = 'payment_pending', expires_at = ?, updated_at = ? WHERE id = ? AND status IN ('verified', 'payment_pending')`,
    ).run(orderExpiry, at.toISOString(), orderId);
    appendEvent(db, orderId, 'payment_session_created', at, ctx.ip, ctx.ua, {
      provider: deps.payments!.name,
      sessionId: result.sessionId,
      attempt,
      expiresAt: result.expiresAt.toISOString(),
    });
    return { ok: true, orderRef: order.ref, next: 'payment', url: result.url };
  });
}

// ------------------------------------------------------------ webhooks

export type WebhookResult = 'recorded' | 'duplicate' | 'ignored';

/** Marks a provider event as processed. False if it was already. Call inside a transaction. */
function firstDelivery(db: Db, provider: string, eventId: string, now: Date): boolean {
  return (
    db.prepare('INSERT OR IGNORE INTO processed_webhooks (provider, event_id, received_at) VALUES (?, ?, ?)').run(provider, eventId, now.toISOString())
      .changes === 1
  );
}

function orderByPaymentIntent(db: Db, paymentIntentId: string): { order_id: number } | undefined {
  return db.prepare('SELECT order_id FROM payments WHERE payment_intent_id = ?').get(paymentIntentId) as { order_id: number } | undefined;
}

export async function handlePaymentEvent(event: PaymentEvent, deps: OrderDeps): Promise<WebhookResult> {
  const { db, clock } = deps;
  const provider = deps.payments!.name;

  if (event.type === 'checkout_completed') {
    // Network first (throws → webhook retried), then one transaction.
    const details = await deps.payments!.getPaymentDetails(event.paymentIntentId);
    const now = clock();
    return transaction(db, (): WebhookResult => {
      if (!firstDelivery(db, provider, event.eventId, now)) return 'duplicate';
      const payment = db
        .prepare('SELECT id, order_id FROM payments WHERE session_id = ?')
        .get(event.sessionId) as { id: number; order_id: number } | undefined;
      if (!payment) {
        console.warn(`[shop] payment for unknown session ${event.sessionId} (order ${event.orderRef ?? '?'})`);
        return 'ignored';
      }
      const order = getOrder(db, payment.order_id)!;
      db.prepare(
        `UPDATE payments SET status = 'paid', payment_intent_id = ?, charge_id = ?, paid_amount_minor = ?, three_ds_result = ?,
           three_ds_version = ?, card_brand = ?, card_last4 = ?, card_country = ?, risk_level = ?, paid_at = ? WHERE id = ?`,
      ).run(
        details.paymentIntentId,
        details.chargeId,
        details.amount,
        details.threeDSecureResult,
        details.threeDSecureVersion,
        details.cardBrand,
        details.cardLast4,
        details.cardCountry,
        details.riskLevel,
        now.toISOString(),
        payment.id,
      );
      // Money was taken: accept it even if the order had just expired.
      const moved = db
        .prepare(`UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ? AND status IN ('verified', 'payment_pending', 'expired')`)
        .run(now.toISOString(), order.id);
      appendEvent(db, order.id, 'payment_succeeded', now, null, null, {
        provider,
        sessionId: event.sessionId,
        paymentIntentId: details.paymentIntentId,
        chargeId: details.chargeId,
        amount: details.amount,
        currency: details.currency,
        threeDSecure: { result: details.threeDSecureResult, version: details.threeDSecureVersion },
        card: { brand: details.cardBrand, last4: details.cardLast4, country: details.cardCountry },
        riskLevel: details.riskLevel,
      });
      if (moved.changes !== 1) {
        // Paid again through a second payment page (e.g. two tabs): the
        // customer has been charged twice. Never deliver twice; get a human to refund.
        alertTeam(db, order.id, deps, now, 'ACTION NEEDED: duplicate payment, refund one', [
          `A second payment (${details.paymentIntentId}, ${formatPrice(details.amount, 'en')}) arrived for an order already ${order.status}.`,
          'Refund the duplicate in the Stripe dashboard.',
        ]);
        return 'recorded';
      }

      const receipt: ReceiptInfo = { amount: details.amount, cardBrand: details.cardBrand, cardLast4: details.cardLast4, paidAt: now };
      if (details.amount !== order.total_minor || details.currency !== order.currency) {
        appendEvent(db, order.id, 'payment_amount_mismatch', now, null, null, {
          expected: order.total_minor,
          received: details.amount,
          currency: details.currency,
        });
        alertTeam(db, order.id, deps, now, 'ACTION NEEDED: payment amount mismatch', [
          `Expected ${formatPrice(order.total_minor, 'en')}, received ${details.amount} ${details.currency}. Delivery held.`,
        ]);
        return 'recorded';
      }
      fulfil(db, order.id, deps, now, receipt, details);
      return 'recorded';
    });
  }

  const now = clock();
  return transaction(db, (): WebhookResult => {
    if (!firstDelivery(db, provider, event.eventId, now)) return 'duplicate';
    switch (event.type) {
      case 'checkout_expired': {
        const row = db.prepare('SELECT order_id FROM payments WHERE session_id = ?').get(event.sessionId) as { order_id: number } | undefined;
        if (!row) return 'ignored';
        db.prepare(`UPDATE payments SET status = 'expired' WHERE session_id = ? AND status = 'open'`).run(event.sessionId);
        appendEvent(db, row.order_id, 'payment_session_expired', now, null, null, { sessionId: event.sessionId });
        return 'recorded';
      }
      case 'refunded': {
        const row = orderByPaymentIntent(db, event.paymentIntentId);
        if (!row) return 'ignored';
        appendEvent(db, row.order_id, 'refund', now, null, null, {
          paymentIntentId: event.paymentIntentId,
          amountRefunded: event.amountRefunded,
          fully: event.fully,
        });
        if (event.fully) {
          db.prepare(`UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ? AND status IN ('paid', 'fulfilled', 'in_progress', 'disputed')`).run(
            now.toISOString(),
            row.order_id,
          );
          // A refunded order's files stop being downloadable.
          db.prepare(`UPDATE tokens SET revoked_at = ? WHERE order_id = ? AND purpose = 'download' AND revoked_at IS NULL`).run(
            now.toISOString(),
            row.order_id,
          );
        }
        return 'recorded';
      }
      case 'dispute_opened': {
        const row = orderByPaymentIntent(db, event.paymentIntentId);
        if (!row) return 'ignored';
        db.prepare(`UPDATE orders SET status = 'disputed', updated_at = ? WHERE id = ? AND status IN ('paid', 'fulfilled', 'in_progress')`).run(
          now.toISOString(),
          row.order_id,
        );
        appendEvent(db, row.order_id, 'dispute_opened', now, null, null, {
          disputeId: event.disputeId,
          reason: event.reason,
          amount: event.amount,
        });
        const ref = (db.prepare('SELECT ref FROM orders WHERE id = ?').get(row.order_id) as { ref: string }).ref;
        alertTeam(db, row.order_id, deps, now, 'ACTION NEEDED: card dispute opened', [
          `Dispute ${event.disputeId}, reason: ${event.reason ?? 'unknown'}.`,
          `Export the evidence pack: pnpm orders:evidence ${ref}`,
          'Respond in the Stripe dashboard before the deadline shown there.',
        ]);
        return 'recorded';
      }
      case 'dispute_closed': {
        const row = orderByPaymentIntent(db, event.paymentIntentId);
        if (!row) return 'ignored';
        appendEvent(db, row.order_id, 'dispute_closed', now, null, null, { disputeId: event.disputeId, status: event.status });
        return 'recorded';
      }
      default:
        return 'ignored';
    }
  });
}

// ------------------------------------------------------------ fulfilment

function alertTeam(db: Db, orderId: number, deps: OrderDeps, now: Date, title: string, facts: string[]): void {
  enqueueEmail(db, now, { orderId, kind: 'team_alert', to: deps.notifyEmail, email: renderTeamAlertEmail(loadSummary(db, orderId), title, facts) });
}

/**
 * Issues one download token per file of every digital line, revoking any
 * earlier ones. Returns the links grouped per product. Call inside a transaction.
 */
export function issueDownloadLinks(db: Db, orderId: number, deps: OrderDeps, now: Date): { title: string; links: DownloadLink[] }[] {
  const order = getOrder(db, orderId)!;
  db.prepare(`UPDATE tokens SET revoked_at = ? WHERE order_id = ? AND purpose = 'download' AND revoked_at IS NULL`).run(now.toISOString(), orderId);
  const lines = db
    .prepare(`SELECT id, product_id, title_snapshot FROM order_lines WHERE order_id = ? AND kind = 'digital' ORDER BY id`)
    .all(orderId) as { id: number; product_id: string; title_snapshot: string }[];
  const expires = new Date(now.getTime() + COMMERCE.downloadLinkTtlDays * 86_400_000).toISOString();
  const insert = db.prepare(
    `INSERT INTO tokens (hash, order_id, purpose, line_id, file_key, created_at, expires_at, max_uses) VALUES (?, ?, 'download', ?, ?, ?, ?, ?)`,
  );
  const page = `${deps.siteOrigin}${localisedPath('/download', order.locale)}/#token=`;
  return lines.map((line) => ({
    title: line.title_snapshot,
    links: deliverablesFor(line.product_id).map((d) => {
      const token = createToken();
      insert.run(token.hash, orderId, line.id, d.key, now.toISOString(), expires, COMMERCE.downloadLinkMaxUses);
      return { label: d.label[order.locale] ?? d.label.en, url: `${page}${token.raw}` };
    }),
  }));
}

/** Issues download links and queues the delivery email. Call inside a transaction. */
function deliverDigital(db: Db, orderId: number, deps: OrderDeps, now: Date, receipt: ReceiptInfo, via = 'payment'): void {
  const summary = loadSummary(db, orderId);
  const products = issueDownloadLinks(db, orderId, deps, now);
  enqueueEmail(db, now, { orderId, kind: 'delivery', to: summary.email, email: renderDeliveryEmail(summary, products, receipt) });
  appendEvent(db, orderId, 'delivery_queued', now, null, null, {
    via,
    files: products.flatMap((p) => p.links.map((l) => `${p.title}: ${l.label}`)),
    linkTtlDays: COMMERCE.downloadLinkTtlDays,
    maxUses: COMMERCE.downloadLinkMaxUses,
  });
}

export type RedeliverResult =
  | { ok: true; ref: string; status: string }
  | { ok: false; error: 'not_found' | 'not_blocked' | 'missing_files'; missing?: string[] };

/**
 * Retries a delivery that was blocked by missing files (operator command
 * `pnpm orders:deliver REF`, after the files have been added).
 */
export function redeliverOrder(ref: string, deps: OrderDeps): RedeliverResult {
  const { db, clock } = deps;
  const now = clock();
  return transaction(db, (): RedeliverResult => {
    const order = db.prepare('SELECT id, status FROM orders WHERE ref = ?').get(ref) as { id: number; status: string } | undefined;
    if (!order) return { ok: false, error: 'not_found' };
    const blocked = db
      .prepare(`SELECT 1 FROM order_events WHERE order_id = ? AND type = 'delivery_blocked'`)
      .get(order.id);
    const delivered = db.prepare(`SELECT 1 FROM order_events WHERE order_id = ? AND type = 'delivery_queued'`).get(order.id);
    if (order.status !== 'paid' || !blocked || delivered) return { ok: false, error: 'not_blocked' };

    const summary = loadSummary(db, order.id);
    const digitalIds = [...new Set(summary.lines.filter((l) => l.kind === 'digital').map((l) => l.productId))];
    const missing = missingDeliverables(deps.deliverablesDir, digitalIds);
    if (missing.length > 0) return { ok: false, error: 'missing_files', missing };

    const payment = db
      .prepare(`SELECT paid_amount_minor, card_brand, card_last4, paid_at FROM payments WHERE order_id = ? AND status = 'paid' ORDER BY id DESC LIMIT 1`)
      .get(order.id) as { paid_amount_minor: number; card_brand: string | null; card_last4: string | null; paid_at: string } | undefined;
    const receipt: ReceiptInfo = {
      amount: payment?.paid_amount_minor ?? summary.total,
      cardBrand: payment?.card_brand ?? null,
      cardLast4: payment?.card_last4 ?? null,
      paidAt: payment ? new Date(payment.paid_at) : now,
    };
    deliverDigital(db, order.id, deps, now, receipt, 'operator');
    const status = summary.lines.some((l) => l.kind === 'service') ? 'in_progress' : 'fulfilled';
    db.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = 'paid'`).run(status, now.toISOString(), order.id);
    return { ok: true, ref, status };
  });
}

/** Delivers a paid order. Call inside a transaction. */
export function fulfil(
  db: Db,
  orderId: number,
  deps: OrderDeps,
  now: Date,
  receipt: ReceiptInfo,
  details?: { threeDSecureResult: string | null; riskLevel: string | null },
): void {
  const summary = loadSummary(db, orderId);
  const digitalIds = [...new Set(summary.lines.filter((l) => l.kind === 'digital').map((l) => l.productId))];
  const hasServices = summary.lines.some((l) => l.kind === 'service');
  const order = db.prepare('SELECT country, company, notes FROM orders WHERE id = ?').get(orderId) as {
    country: string;
    company: string | null;
    notes: string | null;
  };

  let blocked = false;
  if (digitalIds.length > 0) {
    const missing = missingDeliverables(deps.deliverablesDir, digitalIds);
    if (missing.length > 0) {
      blocked = true;
      appendEvent(db, orderId, 'delivery_blocked', now, null, null, { missing });
      alertTeam(db, orderId, deps, now, 'ACTION NEEDED: paid order could not be delivered', [
        `Missing files in DELIVERABLES_DIR: ${missing.join(', ')}`,
        `After adding them, deliver with: pnpm orders:deliver ${summary.ref}`,
      ]);
    } else {
      deliverDigital(db, orderId, deps, now, receipt);
    }
  }
  if (hasServices) {
    enqueueEmail(db, now, { orderId, kind: 'service_confirmation', to: summary.email, email: renderServiceConfirmationEmail(summary, receipt) });
  }
  alertTeam(db, orderId, deps, now, 'Paid order', [
    `Paid: ${formatPrice(receipt.amount, 'en')}${receipt.cardLast4 ? ` (${receipt.cardBrand ?? 'card'} •••• ${receipt.cardLast4})` : ''}`,
    `3-D Secure: ${details?.threeDSecureResult ?? 'n/a'} · Risk: ${details?.riskLevel ?? 'n/a'}`,
    `Country: ${order.country}${order.company ? ` · Company: ${order.company}` : ''}`,
    ...(order.notes ? [`Project notes: ${order.notes}`] : []),
    ...(hasServices ? ['Contains services: confirm scope with the customer.'] : []),
  ]);

  if (!blocked) {
    db.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = 'paid'`).run(
      hasServices ? 'in_progress' : 'fulfilled',
      now.toISOString(),
      orderId,
    );
  }
}
