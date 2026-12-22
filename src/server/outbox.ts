// Email outbox: queued in the same DB transaction as the change that
// causes the email, delivered here with retries. Guarantees that an
// order can never exist without its email being (eventually) attempted,
// and that every send — and failure — lands in the order's event trail.
//
// Delivery is at-least-once: if the process dies after Postmark accepted
// a message but before we recorded it, the row is retried after
// STALE_CLAIM_MS and the customer may receive a duplicate. That is the
// right trade-off for confirmation emails.

import type { Db } from './db/connection.ts';
import { transaction } from './db/connection.ts';
import type { Mailer } from './email/mailer.ts';
import type { RenderedEmail } from './email/templates.ts';
import { appendEvent } from './orders/events.ts';

const MAX_ATTEMPTS = 8;
const BASE_BACKOFF_MS = 30_000;
const MAX_BACKOFF_MS = 60 * 60_000;
const STALE_CLAIM_MS = 5 * 60_000;
const BATCH_SIZE = 10;

export type EmailKind =
  | 'verify'
  | 'request_received'
  | 'team_notification'
  | 'delivery'
  | 'delivery_resend'
  | 'service_confirmation'
  | 'team_alert';

export function enqueueEmail(
  db: Db,
  now: Date,
  input: { orderId: number | null; kind: EmailKind; to: string; email: RenderedEmail },
): number {
  const result = db
    .prepare(
      `INSERT INTO email_outbox (order_id, kind, to_address, subject, text_body, html_body, next_attempt_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(input.orderId, input.kind, input.to, input.email.subject, input.email.text, input.email.html, now.toISOString(), now.toISOString());
  return Number(result.lastInsertRowid);
}

interface OutboxRow {
  id: number;
  order_id: number | null;
  kind: EmailKind;
  to_address: string;
  subject: string;
  text_body: string;
  html_body: string;
  attempts: number;
}

export function backoffMs(attempts: number): number {
  return Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, attempts - 1));
}

/**
 * Sends every due email once. Rows are claimed (pending → sending) with
 * a conditional UPDATE, so even overlapping runs can't double-send.
 * Returns the number of emails processed.
 */
export async function dispatchDueEmails(db: Db, mailer: Mailer, clock: () => Date): Promise<number> {
  const now = clock();
  // Recover rows stuck in `sending` (process died mid-send).
  db.prepare(`UPDATE email_outbox SET status = 'pending', claimed_at = NULL WHERE status = 'sending' AND claimed_at < ?`).run(
    new Date(now.getTime() - STALE_CLAIM_MS).toISOString(),
  );

  const due = db
    .prepare(
      `SELECT id, order_id, kind, to_address, subject, text_body, html_body, attempts
       FROM email_outbox WHERE status = 'pending' AND next_attempt_at <= ? ORDER BY id LIMIT ?`,
    )
    .all(now.toISOString(), BATCH_SIZE) as unknown as OutboxRow[];

  let processed = 0;
  for (const row of due) {
    const claimed = db
      .prepare(`UPDATE email_outbox SET status = 'sending', claimed_at = ? WHERE id = ? AND status = 'pending'`)
      .run(clock().toISOString(), row.id);
    if (claimed.changes !== 1) continue;
    processed += 1;

    const result = await mailer.send({
      to: row.to_address,
      subject: row.subject,
      text: row.text_body,
      html: row.html_body,
      tag: row.kind,
      metadata: { outboxId: String(row.id) },
    });
    const at = clock();
    const attempts = row.attempts + 1;

    transaction(db, () => {
      if (result.ok) {
        db.prepare(
          `UPDATE email_outbox SET status = 'sent', attempts = ?, sent_at = ?, provider_message_id = ?, last_error = NULL WHERE id = ?`,
        ).run(attempts, at.toISOString(), result.messageId, row.id);
        if (row.order_id !== null) {
          appendEvent(db, row.order_id, 'email_sent', at, null, null, {
            kind: row.kind,
            to: row.to_address,
            messageId: result.messageId,
            outboxId: row.id,
          });
        }
        return;
      }
      const giveUp = result.permanent || attempts >= MAX_ATTEMPTS;
      db.prepare(
        `UPDATE email_outbox SET status = ?, attempts = ?, last_error = ?, next_attempt_at = ?, claimed_at = NULL WHERE id = ?`,
      ).run(
        giveUp ? 'failed' : 'pending',
        attempts,
        result.error.slice(0, 1000),
        new Date(at.getTime() + backoffMs(attempts)).toISOString(),
        row.id,
      );
      if (giveUp && row.order_id !== null) {
        appendEvent(db, row.order_id, 'email_failed', at, null, null, {
          kind: row.kind,
          to: row.to_address,
          attempts,
          permanent: result.permanent,
          error: result.error.slice(0, 300),
          outboxId: row.id,
        });
      }
    });
  }
  return processed;
}
