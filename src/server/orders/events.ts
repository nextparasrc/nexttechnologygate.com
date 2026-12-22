import type { Db } from '../db/connection.ts';

/**
 * Event types in the evidence trail. Kept as a closed list so exports
 * and reports can rely on them.
 */
export type OrderEventType =
  | 'order_created'
  | 'order_deduplicated'
  | 'verification_queued'
  | 'email_verified'
  | 'email_sent'
  | 'email_failed'
  | 'email_delivered'
  | 'email_bounced'
  | 'email_opened'
  | 'email_spam_complaint'
  | 'order_expired'
  | 'payment_session_created'
  | 'payment_session_failed'
  | 'payment_session_expired'
  | 'payment_succeeded'
  | 'payment_amount_mismatch'
  | 'delivery_queued'
  | 'delivery_blocked'
  | 'download_links_resent'
  | 'file_downloaded'
  | 'refund'
  | 'dispute_opened'
  | 'dispute_closed';

/** Appends to the append-only trail (UPDATE/DELETE are blocked by triggers). */
export function appendEvent(
  db: Db,
  orderId: number,
  type: OrderEventType,
  at: Date,
  ip: string | null,
  ua: string | null,
  data: Record<string, unknown> = {},
): void {
  db.prepare('INSERT INTO order_events (order_id, type, at, ip, ua, data) VALUES (?, ?, ?, ?, ?, ?)').run(
    orderId,
    type,
    at.toISOString(),
    ip,
    ua,
    JSON.stringify(data),
  );
}
