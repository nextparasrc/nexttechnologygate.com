// Postmark delivery webhooks → order evidence trail. Postmark proves the
// receiving mail server accepted our message ("Delivery"), which is the
// strongest record we can have that a customer received their email.
// https://postmarkapp.com/developer/webhooks/webhooks-overview

import { z } from 'zod';
import { transaction, type Db } from '../db/connection.ts';
import { appendEvent, type OrderEventType } from '../orders/events.ts';

const RECORD_EVENTS: Record<string, OrderEventType> = {
  Delivery: 'email_delivered',
  Bounce: 'email_bounced',
  Open: 'email_opened',
  SpamComplaint: 'email_spam_complaint',
};

const payloadSchema = z
  .object({
    RecordType: z.string(),
    MessageID: z.string().min(1).max(100),
    DeliveredAt: z.string().optional(),
    BouncedAt: z.string().optional(),
    ReceivedAt: z.string().optional(),
    Type: z.string().optional(),
    Description: z.string().optional(),
    Recipient: z.string().optional(),
    Email: z.string().optional(),
    Details: z.string().optional(),
  })
  .passthrough();

export type WebhookOutcome = 'recorded' | 'duplicate' | 'ignored';

export function recordPostmarkEvent(db: Db, body: unknown, now: Date): WebhookOutcome {
  const parsed = payloadSchema.safeParse(body);
  if (!parsed.success) return 'ignored';
  const p = parsed.data;
  const type = RECORD_EVENTS[p.RecordType];
  if (!type) return 'ignored';

  return transaction(db, () => {
    // Opens repeat; one record per message is enough evidence.
    const eventId = `${p.RecordType}:${p.MessageID}`;
    const fresh = db
      .prepare(`INSERT OR IGNORE INTO processed_webhooks (provider, event_id, received_at) VALUES ('postmark', ?, ?)`)
      .run(eventId, now.toISOString());
    if (fresh.changes === 0) return 'duplicate';

    const outbox = db
      .prepare('SELECT id, order_id, kind FROM email_outbox WHERE provider_message_id = ?')
      .get(p.MessageID) as { id: number; order_id: number | null; kind: string } | undefined;
    if (!outbox || outbox.order_id === null) return 'ignored';

    appendEvent(db, outbox.order_id, type, now, null, null, {
      messageId: p.MessageID,
      kind: outbox.kind,
      outboxId: outbox.id,
      recipient: p.Recipient ?? p.Email ?? null,
      providerTime: p.DeliveredAt ?? p.BouncedAt ?? p.ReceivedAt ?? null,
      ...(p.RecordType === 'Bounce' ? { bounceType: p.Type ?? null, description: p.Description ?? null } : {}),
      ...(p.Details ? { details: p.Details.slice(0, 300) } : {}),
    });
    return 'recorded';
  });
}
