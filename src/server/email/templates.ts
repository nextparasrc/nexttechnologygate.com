// Transactional email content. Rendered when the email is queued, and the
// rendered text is stored in email_outbox as the record of what was sent.

import { COMMERCE } from '../../data/commerce.ts';
import type { ProductKind } from '../../data/catalog/index.ts';
import type { Locale } from '../../i18n/index.ts';
import { formatPrice } from '../../lib/catalog.ts';

export interface EmailOrderSummary {
  ref: string;
  name: string;
  email: string;
  locale: Locale;
  total: number;
  lines: { title: string; option: string; quantity: number; lineTotal: number; kind: ProductKind }[];
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const hours = COMMERCE.verificationLinkTtlHours;
const days = COMMERCE.serviceResponseBusinessDays;

const STRINGS = {
  en: {
    greeting: (name: string) => `Hi ${name},`,
    summary: 'Your order',
    total: 'Total',
    reference: 'Order reference',
    signoff: 'Next Technology Gate',
    verify: {
      subject: (ref: string) => `Confirm your email: order ${ref}`,
      intro: 'Please confirm this is your email address so we can process your order.',
      button: 'Confirm my email',
      expiry: `This link expires in ${hours} hours. If you didn’t place this order, ignore this email and nothing will happen.`,
    },
    received: {
      subject: (ref: string) => `We’ve received your order request ${ref}`,
      intro: 'Thank you. Your email is confirmed and your order request has been received.',
      next: `We’ll reply within ${days} business days to confirm your order and arrange payment. Nothing has been charged.`,
    },
  },
  tr: {
    greeting: (name: string) => `Merhaba ${name},`,
    summary: 'Siparişiniz',
    total: 'Toplam',
    reference: 'Sipariş numarası',
    signoff: 'Next Technology Gate',
    verify: {
      subject: (ref: string) => `E-postanızı doğrulayın: ${ref} numaralı sipariş`,
      intro: 'Siparişinizi işleme alabilmemiz için lütfen bu e-posta adresinin size ait olduğunu doğrulayın.',
      button: 'E-postamı doğrula',
      expiry: `Bu bağlantı ${hours} saat geçerlidir. Bu siparişi siz vermediyseniz bu e-postayı yok sayın; hiçbir işlem yapılmaz.`,
    },
    received: {
      subject: (ref: string) => `${ref} numaralı sipariş talebinizi aldık`,
      intro: 'Teşekkürler. E-postanız doğrulandı ve sipariş talebiniz alındı.',
      next: `Siparişinizi onaylamak ve ödemeyi ayarlamak için ${days} iş günü içinde size dönüş yapacağız. Herhangi bir ücret alınmadı.`,
    },
  },
} satisfies Record<Locale, unknown>;

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function lineLabel(line: EmailOrderSummary['lines'][number]): string {
  const option = line.option ? ` · ${line.option}` : '';
  const qty = line.quantity > 1 ? ` × ${line.quantity}` : '';
  return `${line.title}${option}${qty}`;
}

function textSummary(order: EmailOrderSummary): string {
  const s = STRINGS[order.locale];
  const rows = order.lines.map((l) => `- ${lineLabel(l)}: ${formatPrice(l.lineTotal, order.locale)}`);
  return [
    `${s.summary} (${s.reference} ${order.ref})`,
    ...rows,
    `${s.total}: ${formatPrice(order.total, order.locale)}`,
  ].join('\n');
}

function htmlSummary(order: EmailOrderSummary): string {
  const s = STRINGS[order.locale];
  const rows = order.lines
    .map(
      (l) =>
        `<tr><td style="padding:6px 0;color:#333">${escapeHtml(lineLabel(l))}</td>` +
        `<td style="padding:6px 0;text-align:right;color:#333;white-space:nowrap">${escapeHtml(formatPrice(l.lineTotal, order.locale))}</td></tr>`,
    )
    .join('');
  return (
    `<p style="margin:24px 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#777">` +
    `${escapeHtml(s.summary)} · ${escapeHtml(order.ref)}</p>` +
    `<table role="presentation" style="width:100%;border-collapse:collapse;border-top:1px solid #e5e5e5;font-size:14px">${rows}` +
    `<tr><td style="padding:10px 0;border-top:1px solid #e5e5e5;font-weight:600">${escapeHtml(s.total)}</td>` +
    `<td style="padding:10px 0;border-top:1px solid #e5e5e5;text-align:right;font-weight:600">${escapeHtml(formatPrice(order.total, order.locale))}</td></tr></table>`
  );
}

function layout(locale: Locale, inner: string): string {
  return (
    `<!doctype html><html lang="${locale}"><body style="margin:0;padding:24px;background:#f6f6f4;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#222">` +
    `<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5e5e5;padding:32px">` +
    `<p style="margin:0 0 24px;font-family:Georgia,serif;font-size:17px">Next Technology Gate <span style="color:#999;font-style:italic">Ltd</span></p>` +
    inner +
    `</div></body></html>`
  );
}

export function renderVerificationEmail(order: EmailOrderSummary, confirmUrl: string): RenderedEmail {
  const s = STRINGS[order.locale];
  return {
    subject: s.verify.subject(order.ref),
    text: [s.greeting(order.name), '', s.verify.intro, '', `${s.verify.button}: ${confirmUrl}`, '', s.verify.expiry, '', textSummary(order), '', s.signoff].join('\n'),
    html: layout(
      order.locale,
      `<p>${escapeHtml(s.greeting(order.name))}</p><p>${escapeHtml(s.verify.intro)}</p>` +
        `<p style="margin:28px 0"><a href="${escapeHtml(confirmUrl)}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">${escapeHtml(s.verify.button)}</a></p>` +
        `<p style="font-size:13px;color:#666">${escapeHtml(s.verify.expiry)}</p>` +
        htmlSummary(order),
    ),
  };
}

export function renderRequestReceivedEmail(order: EmailOrderSummary): RenderedEmail {
  const s = STRINGS[order.locale];
  return {
    subject: s.received.subject(order.ref),
    text: [s.greeting(order.name), '', s.received.intro, s.received.next, '', textSummary(order), '', s.signoff].join('\n'),
    html: layout(
      order.locale,
      `<p>${escapeHtml(s.greeting(order.name))}</p><p>${escapeHtml(s.received.intro)}</p><p>${escapeHtml(s.received.next)}</p>` +
        htmlSummary(order),
    ),
  };
}

/** Internal notification for the team (always English). */
export function renderTeamNotificationEmail(
  order: EmailOrderSummary,
  details: { country: string; company: string | null; notes: string | null; ip: string | null },
): RenderedEmail {
  const facts = [
    `Reference: ${order.ref}`,
    `Customer: ${order.name} <${order.email}>`,
    `Country: ${details.country}`,
    details.company ? `Company: ${details.company}` : null,
    `Locale: ${order.locale}`,
    `Verified from IP: ${details.ip ?? 'unknown'}`,
  ].filter((f): f is string => f !== null);
  const enOrder = { ...order, locale: 'en' as const };
  const notes = details.notes ? `\nProject notes:\n${details.notes}\n` : '';
  return {
    subject: `New verified order request ${order.ref} (${formatPrice(order.total, 'en')})`,
    text: [...facts, notes, textSummary(enOrder)].join('\n'),
    html: layout(
      'en',
      `<p>${facts.map(escapeHtml).join('<br>')}</p>` +
        (details.notes ? `<p><strong>Project notes</strong><br>${escapeHtml(details.notes).replaceAll('\n', '<br>')}</p>` : '') +
        htmlSummary(enOrder),
    ),
  };
}
