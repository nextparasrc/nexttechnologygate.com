// Evidence pack for a card dispute: everything recorded about one order,
// as a Markdown document to attach to (or copy into) the dispute response.

import type { Db } from '../db/connection.ts';
import { formatPrice } from '../../lib/catalog.ts';

type Row = Record<string, string | number | null>;

const cell = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v).replaceAll('|', '\\|').replaceAll('\n', ' '));
const table = (headers: string[], rows: unknown[][]) =>
  [`| ${headers.join(' | ')} |`, `| ${headers.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n');

export function buildEvidence(db: Db, ref: string, generatedAt: Date, siteOrigin: string): string | null {
  const order = db.prepare('SELECT * FROM orders WHERE ref = ?').get(ref) as Row | undefined;
  if (!order) return null;
  const id = order.id;
  const money = (minor: unknown) => formatPrice(Number(minor), 'en');

  const lines = db.prepare('SELECT * FROM order_lines WHERE order_id = ? ORDER BY id').all(id) as Row[];
  const consents = db.prepare('SELECT * FROM consents WHERE order_id = ? ORDER BY id').all(id) as Row[];
  const payments = db.prepare(`SELECT * FROM payments WHERE order_id = ? ORDER BY id`).all(id) as Row[];
  const emails = db.prepare('SELECT * FROM email_outbox WHERE order_id = ? ORDER BY id').all(id) as Row[];
  const events = db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id').all(id) as Row[];
  const paid = payments.find((p) => p.status === 'paid');

  const deliveredByMessage = new Map<string, string>();
  for (const e of events.filter((e) => e.type === 'email_delivered')) {
    const data = JSON.parse(String(e.data)) as { messageId?: string; providerTime?: string };
    if (data.messageId) deliveredByMessage.set(data.messageId, data.providerTime ?? String(e.at));
  }
  const downloads = events
    .filter((e) => e.type === 'file_downloaded')
    .map((e) => {
      const d = JSON.parse(String(e.data)) as { productId?: string; file?: string; use?: number; maxUses?: number };
      return [e.at, `${d.productId}/${d.file}`, e.ip, e.ua, `${d.use}/${d.maxUses}`];
    });

  return [
    `# Evidence pack: order ${ref}`,
    '',
    `Generated ${generatedAt.toISOString()} from the order records of NEXT TECHNOLOGY GATE LTD. All times are UTC.`,
    '',
    '## Summary',
    '',
    table(
      ['Field', 'Value'],
      [
        ['Order reference', ref],
        ['Status', order.status],
        ['Customer', `${order.name} <${order.email}>`],
        ['Country', order.country],
        ['Company', order.company],
        ['Order placed', `${order.created_at} from IP ${cell(order.created_ip)} (${cell(order.created_ua)})`],
        ['Email address verified', order.email_verified_at ? `${order.email_verified_at} from IP ${cell(order.verified_ip)} (${cell(order.verified_ua)})` : 'not verified'],
        ['Total', `${money(order.total_minor)} ${order.currency}`],
        ['Price list version', order.catalog_version],
        ['Terms', `${siteOrigin}/sales-terms`],
      ],
    ),
    '',
    '## Items purchased',
    '',
    table(
      ['Product', 'Option', 'Type', 'Qty', 'Unit price', 'Line total'],
      lines.map((l) => [l.title_snapshot, l.option_snapshot, l.kind, l.quantity, money(l.unit_price_minor), money(l.line_total_minor)]),
    ),
    '',
    '## Customer consents',
    '',
    ...consents.flatMap((c) => [
      `**${c.consent_key}** (version ${c.version}), accepted ${c.accepted_at} from IP ${cell(c.ip)} (${cell(c.ua)}):`,
      '',
      `> ${c.text_snapshot}`,
      '',
    ]),
    '## Payment',
    '',
    paid
      ? table(
          ['Field', 'Value'],
          [
            ['Provider', paid.provider],
            ['Checkout session', paid.session_id],
            ['Payment intent', paid.payment_intent_id],
            ['Charge', paid.charge_id],
            ['Amount', `${money(paid.paid_amount_minor)} ${paid.currency}`],
            ['3-D Secure', `${cell(paid.three_ds_result)}${paid.three_ds_version ? ` (version ${paid.three_ds_version})` : ''}`],
            ['Card', `${cell(paid.card_brand)} •••• ${cell(paid.card_last4)} (issued in ${cell(paid.card_country)})`],
            ['Risk assessment', paid.risk_level],
            ['Paid at', paid.paid_at],
          ],
        )
      : 'No completed payment on record.',
    '',
    '## Emails sent to the customer',
    '',
    table(
      ['Queued', 'Type', 'To', 'Subject', 'Status', 'Sent', 'Delivered (receiving server)', 'Message ID'],
      emails
        .filter((e) => !String(e.kind).startsWith('team'))
        .map((e) => [e.created_at, e.kind, e.to_address, e.subject, e.status, e.sent_at, deliveredByMessage.get(String(e.provider_message_id)), e.provider_message_id]),
    ),
    '',
    '## Downloads',
    '',
    downloads.length > 0 ? table(['Time', 'File', 'IP', 'Browser', 'Use'], downloads) : 'No downloads recorded.',
    '',
    '## Full event timeline',
    '',
    table(
      ['Time', 'Event', 'IP', 'Browser', 'Details'],
      events.map((e) => [e.at, e.type, e.ip, e.ua, e.data === '{}' ? '' : e.data]),
    ),
    '',
    '## Using this in a dispute response',
    '',
    '- **Customer communication / proof of authorisation**: email verification (time, IP, browser) and the 3-D Secure result above.',
    '- **Proof of delivery or service**: emails delivered to the receiving server, and the download log (time, IP, browser).',
    '- **Refund and cancellation policy**: the consents above with their exact wording, and the Sales Terms URL.',
    '- Compare the IP addresses of order placement, verification and downloads: matching addresses support that the cardholder placed and used the order.',
    '',
  ].join('\n');
}
