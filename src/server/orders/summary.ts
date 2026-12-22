import type { Locale } from '../../i18n/index.ts';
import type { Db } from '../db/connection.ts';
import type { EmailOrderSummary } from '../email/templates.ts';

/** An order as the email templates need it, from the stored snapshots. */
export function loadSummary(db: Db, orderId: number): EmailOrderSummary {
  const order = db.prepare('SELECT ref, name, email, locale, total_minor FROM orders WHERE id = ?').get(orderId) as {
    ref: string;
    name: string;
    email: string;
    locale: Locale;
    total_minor: number;
  };
  const lines = db
    .prepare(
      `SELECT product_id, title_snapshot, option_snapshot, quantity, line_total_minor, kind
       FROM order_lines WHERE order_id = ? ORDER BY id`,
    )
    .all(orderId) as { product_id: string; title_snapshot: string; option_snapshot: string; quantity: number; line_total_minor: number; kind: 'digital' | 'service' }[];
  return {
    ref: order.ref,
    name: order.name,
    email: order.email,
    locale: order.locale,
    total: order.total_minor,
    lines: lines.map((l) => ({
      productId: l.product_id,
      title: l.title_snapshot,
      option: l.option_snapshot,
      quantity: l.quantity,
      lineTotal: l.line_total_minor,
      kind: l.kind,
    })),
  };
}
