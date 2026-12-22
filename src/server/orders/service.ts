// Order lifecycle: create (pending_verification) → verify email
// (verified) → … payment and delivery arrive in phase 4.
//
// Every state change is a conditional UPDATE inside a write transaction,
// and every step appends to order_events with the client's IP and user
// agent. Emails are queued in the same transaction (see outbox.ts).

import { COMMERCE } from '../../data/commerce.ts';
import { consentPlainText, consentText, consentsFor } from '../../data/consents.ts';
import { localisedPath, type Locale } from '../../i18n/index.ts';
import type { CreateOrderResponse, FieldErrorCode, VerifyEmailResponse } from '../../lib/order-contract.ts';
import { createOrderRef, createToken, hashToken } from '../crypto.ts';
import { transaction, type Db } from '../db/connection.ts';
import {
  renderRequestReceivedEmail,
  renderTeamNotificationEmail,
  renderVerificationEmail,
  type EmailOrderSummary,
} from '../email/templates.ts';
import { enqueueEmail } from '../outbox.ts';
import { appendEvent } from './events.ts';
import { CATALOG_VERSION, linesHash, priceLines } from './pricing.ts';
import { parseOrderRequest, validateCustomer } from './validation.ts';

export interface OrderDeps {
  db: Db;
  clock: () => Date;
  /** Public origin for links in emails, e.g. https://nexttechnologygate.com */
  siteOrigin: string;
  /** Team inbox notified of each verified order. */
  notifyEmail: string;
}

export interface RequestContext {
  ip: string | null;
  ua: string | null;
}

/** A re-submitted identical order re-sends its verification email at most this often. */
export const VERIFICATION_RESEND_COOLDOWN_MS = 60_000;

const VERIFY_TTL_MS = COMMERCE.verificationLinkTtlHours * 60 * 60_000;
const CONFIRMED_STATUSES = new Set(['verified', 'payment_pending', 'paid', 'fulfilled', 'in_progress']);

// --------------------------------------------------------------- create

export function createOrder(body: unknown, ctx: RequestContext, deps: OrderDeps): CreateOrderResponse {
  if (COMMERCE.checkoutMode === 'closed') return { ok: false, error: 'closed' };

  const request = parseOrderRequest(body);
  if (!request) return { ok: false, error: 'validation', fields: { form: 'invalid' } };

  // Honeypot filled: answer like a success so the bot doesn't retry, store nothing.
  if (request.website?.trim()) {
    return { ok: true, orderRef: createOrderRef(deps.clock()), email: request.customer.email, total: request.expectedTotal };
  }

  const fields: Record<string, FieldErrorCode> = {};
  const customer = validateCustomer(request.customer);
  if (!customer.ok) Object.assign(fields, customer.fields);

  const priced = priceLines(request.lines);
  if (!priced.ok && priced.error === 'unavailable') return { ok: false, error: 'unavailable', productIds: priced.productIds };
  if (!priced.ok) return { ok: false, error: 'validation', fields: { ...fields, lines: 'invalid' } };

  // Consents required by what is in the cart, at the version on screen.
  const required = consentsFor(new Set(priced.lines.map((l) => l.kind)));
  for (const consent of required) {
    const version = request.consents[consent.key];
    if (!version) fields[`consent-${consent.key}`] = 'consent';
    else if (version !== consent.current.version) return { ok: false, error: 'stale' };
  }

  if (!customer.ok || Object.keys(fields).length > 0) return { ok: false, error: 'validation', fields };
  if (priced.total !== request.expectedTotal) return { ok: false, error: 'price_changed', total: priced.total };

  const { db, clock } = deps;
  const now = clock();
  const emailLc = customer.customer.email.toLowerCase();
  const hash = linesHash(priced.lines);

  return transaction(db, () => {
    // 1. Same checkout attempt submitted twice (double click, retry).
    const byKey = db
      .prepare('SELECT ref, email, email_lc, lines_hash, total_minor FROM orders WHERE idempotency_key = ?')
      .get(request.idempotencyKey) as
      | { ref: string; email: string; email_lc: string; lines_hash: string; total_minor: number }
      | undefined;
    if (byKey) {
      if (byKey.email_lc !== emailLc || byKey.lines_hash !== hash) return { ok: false, error: 'stale' } as const;
      return { ok: true, orderRef: byKey.ref, email: byKey.email, total: byKey.total_minor } as const;
    }

    // 2. Same customer, same cart, still awaiting verification: reuse it
    //    and (with a cooldown) send a fresh link instead of a second order.
    const duplicate = db
      .prepare(
        `SELECT id, ref, email, locale, total_minor FROM orders
         WHERE email_lc = ? AND lines_hash = ? AND status = 'pending_verification' AND expires_at > ?
         ORDER BY id DESC LIMIT 1`,
      )
      .get(emailLc, hash, now.toISOString()) as
      | { id: number; ref: string; email: string; locale: Locale; total_minor: number }
      | undefined;
    if (duplicate) {
      appendEvent(db, duplicate.id, 'order_deduplicated', now, ctx.ip, ctx.ua, { idempotencyKey: request.idempotencyKey });
      const lastQueued = db
        .prepare(`SELECT max(at) AS at FROM order_events WHERE order_id = ? AND type = 'verification_queued'`)
        .get(duplicate.id) as { at: string | null };
      const lastAt = lastQueued.at ? Date.parse(lastQueued.at) : 0;
      if (now.getTime() - lastAt >= VERIFICATION_RESEND_COOLDOWN_MS) {
        db.prepare(`UPDATE tokens SET revoked_at = ? WHERE order_id = ? AND purpose = 'verify' AND revoked_at IS NULL`).run(
          now.toISOString(),
          duplicate.id,
        );
        queueVerification(db, duplicate.id, deps, now, ctx);
      }
      return { ok: true, orderRef: duplicate.ref, email: duplicate.email, total: duplicate.total_minor } as const;
    }

    // 3. New order.
    let ref = createOrderRef(now);
    while (db.prepare('SELECT 1 FROM orders WHERE ref = ?').get(ref)) ref = createOrderRef(now);
    const c = customer.customer;
    const orderId = Number(
      db
        .prepare(
          `INSERT INTO orders (ref, idempotency_key, lines_hash, status, checkout_mode, locale, name, email, email_lc,
             country, company, notes, currency, total_minor, catalog_version, created_at, created_ip, created_ua,
             expires_at, updated_at)
           VALUES (?, ?, ?, 'pending_verification', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          ref,
          request.idempotencyKey,
          hash,
          COMMERCE.checkoutMode,
          request.locale,
          c.name,
          c.email,
          emailLc,
          c.country,
          c.company,
          // Notes only matter for services; drop them otherwise.
          priced.lines.some((l) => l.kind === 'service') ? c.notes : null,
          COMMERCE.currency,
          priced.total,
          CATALOG_VERSION,
          now.toISOString(),
          ctx.ip,
          ctx.ua,
          new Date(now.getTime() + VERIFY_TTL_MS).toISOString(),
          now.toISOString(),
        ).lastInsertRowid,
    );

    const insertLine = db.prepare(
      `INSERT INTO order_lines (order_id, product_id, option_id, kind, title_snapshot, option_snapshot,
         unit_price_minor, quantity, line_total_minor) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const l of priced.lines) {
      insertLine.run(orderId, l.productId, l.optionId, l.kind, l.title, l.option, l.unitPrice, l.quantity, l.lineTotal);
    }

    const insertConsent = db.prepare(
      `INSERT INTO consents (order_id, consent_key, version, text_snapshot, accepted_at, ip, ua) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    for (const consent of required) {
      // Snapshot the wording as displayed in the customer's language, from our config.
      const text = consentText(consent.key, consent.current.version)!.text;
      const shown = consentPlainText(text[request.locale] ?? text.en, request.locale);
      insertConsent.run(orderId, consent.key, consent.current.version, shown, now.toISOString(), ctx.ip, ctx.ua);
    }

    appendEvent(db, orderId, 'order_created', now, ctx.ip, ctx.ua, {
      total: priced.total,
      currency: COMMERCE.currency,
      catalogVersion: CATALOG_VERSION,
      checkoutMode: COMMERCE.checkoutMode,
      lines: priced.lines.map((l) => ({ productId: l.productId, optionId: l.optionId, quantity: l.quantity, unitPrice: l.unitPrice })),
      consents: required.map((r) => ({ key: r.key, version: r.current.version })),
    });
    queueVerification(db, orderId, deps, now, ctx);

    return { ok: true, orderRef: ref, email: c.email, total: priced.total } as const;
  });
}

/** Issues a verification token and queues the email. Call inside a transaction. */
function queueVerification(db: Db, orderId: number, deps: OrderDeps, now: Date, ctx: RequestContext): void {
  const token = createToken();
  db.prepare(
    `INSERT INTO tokens (hash, order_id, purpose, created_at, expires_at, max_uses) VALUES (?, ?, 'verify', ?, ?, 1)`,
  ).run(token.hash, orderId, now.toISOString(), new Date(now.getTime() + VERIFY_TTL_MS).toISOString());

  const summary = loadSummary(db, orderId);
  // The token travels in the URL fragment: browsers never send fragments
  // to servers, so it stays out of logs, and link scanners that fetch the
  // page can't confirm the order (confirmation needs a button press).
  const url = `${deps.siteOrigin}${localisedPath('/checkout/confirm', summary.locale)}/#token=${token.raw}`;
  enqueueEmail(db, now, { orderId, kind: 'verify', to: summary.email, email: renderVerificationEmail(summary, url) });
  appendEvent(db, orderId, 'verification_queued', now, ctx.ip, ctx.ua, { expiresInHours: COMMERCE.verificationLinkTtlHours });
}

function loadSummary(db: Db, orderId: number): EmailOrderSummary {
  const order = db.prepare('SELECT ref, name, email, locale, total_minor FROM orders WHERE id = ?').get(orderId) as {
    ref: string;
    name: string;
    email: string;
    locale: Locale;
    total_minor: number;
  };
  const lines = db
    .prepare(
      `SELECT title_snapshot, option_snapshot, quantity, line_total_minor, kind
       FROM order_lines WHERE order_id = ? ORDER BY id`,
    )
    .all(orderId) as { title_snapshot: string; option_snapshot: string; quantity: number; line_total_minor: number; kind: 'digital' | 'service' }[];
  return {
    ref: order.ref,
    name: order.name,
    email: order.email,
    locale: order.locale,
    total: order.total_minor,
    lines: lines.map((l) => ({
      title: l.title_snapshot,
      option: l.option_snapshot,
      quantity: l.quantity,
      lineTotal: l.line_total_minor,
      kind: l.kind,
    })),
  };
}

// --------------------------------------------------------------- verify

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;

export function verifyEmail(token: unknown, ctx: RequestContext, deps: OrderDeps): VerifyEmailResponse {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return { ok: false, error: 'invalid' };
  const { db, clock } = deps;
  const now = clock();

  return transaction(db, () => {
    const row = db
      .prepare(
        `SELECT t.hash, t.expires_at, t.max_uses, t.uses, t.revoked_at, o.id AS order_id, o.ref, o.status,
                o.country, o.company, o.notes
         FROM tokens t JOIN orders o ON o.id = t.order_id
         WHERE t.hash = ? AND t.purpose = 'verify'`,
      )
      .get(hashToken(token)) as
      | {
          hash: string;
          expires_at: string;
          max_uses: number;
          uses: number;
          revoked_at: string | null;
          order_id: number;
          ref: string;
          status: string;
          country: string;
          company: string | null;
          notes: string | null;
        }
      | undefined;
    if (!row) return { ok: false, error: 'invalid' } as const;

    // Already confirmed (second click, or another device): show success again.
    if (CONFIRMED_STATUSES.has(row.status)) return { ok: true, orderRef: row.ref, next: 'received' } as const;
    if (row.status !== 'pending_verification') return { ok: false, error: 'expired' } as const;
    if (row.revoked_at || Date.parse(row.expires_at) <= now.getTime()) return { ok: false, error: 'expired' } as const;

    const used = db
      .prepare('UPDATE tokens SET uses = uses + 1 WHERE hash = ? AND uses < max_uses AND revoked_at IS NULL')
      .run(row.hash);
    const verified = db
      .prepare(
        `UPDATE orders SET status = 'verified', email_verified_at = ?, verified_ip = ?, verified_ua = ?, updated_at = ?
         WHERE id = ? AND status = 'pending_verification'`,
      )
      .run(now.toISOString(), ctx.ip, ctx.ua, now.toISOString(), row.order_id);
    if (used.changes !== 1 || verified.changes !== 1) throw new Error(`verify race on order ${row.ref}`);

    db.prepare(`UPDATE tokens SET revoked_at = ? WHERE order_id = ? AND purpose = 'verify' AND hash <> ? AND revoked_at IS NULL`).run(
      now.toISOString(),
      row.order_id,
      row.hash,
    );
    appendEvent(db, row.order_id, 'email_verified', now, ctx.ip, ctx.ua, {});

    const summary = loadSummary(db, row.order_id);
    enqueueEmail(db, now, {
      orderId: row.order_id,
      kind: 'request_received',
      to: summary.email,
      email: renderRequestReceivedEmail(summary),
    });
    enqueueEmail(db, now, {
      orderId: row.order_id,
      kind: 'team_notification',
      to: deps.notifyEmail,
      email: renderTeamNotificationEmail(summary, { country: row.country, company: row.company, notes: row.notes, ip: ctx.ip }),
    });
    return { ok: true, orderRef: row.ref, next: 'received' } as const;
  });
}

// --------------------------------------------------------------- expiry

/** Marks unverified orders past their deadline as expired. Returns how many. */
export function expireStaleOrders(db: Db, clock: () => Date): number {
  const now = clock();
  return transaction(db, () => {
    const stale = db
      .prepare(`SELECT id FROM orders WHERE status = 'pending_verification' AND expires_at <= ?`)
      .all(now.toISOString()) as { id: number }[];
    let count = 0;
    for (const { id } of stale) {
      const result = db
        .prepare(`UPDATE orders SET status = 'expired', updated_at = ? WHERE id = ? AND status = 'pending_verification'`)
        .run(now.toISOString(), id);
      if (result.changes === 1) {
        appendEvent(db, id, 'order_expired', now, null, null, {});
        count += 1;
      }
    }
    return count;
  });
}
