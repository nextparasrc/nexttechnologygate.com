// Downloads. A download link (in the delivery email) points at the
// /download page with the token in the URL fragment. Pressing Download
// claims one use and returns a single-use ticket valid for a couple of
// minutes; the ticket fetches the file. Link scanners never press the
// button, so they neither consume downloads nor appear in the evidence.

import { basename } from 'node:path';
import { COMMERCE } from '../../data/commerce.ts';
import type { DownloadClaimResponse, DownloadResendResponse } from '../../lib/download-contract.ts';
import { DOWNLOAD_FILE_PATH } from '../../lib/download-contract.ts';
import { createToken, hashToken } from '../crypto.ts';
import { transaction } from '../db/connection.ts';
import { renderDeliveryEmail } from '../email/templates.ts';
import { enqueueEmail } from '../outbox.ts';
import { deliverableExists, deliverablePath, findDeliverable } from './deliverables.ts';
import { appendEvent } from './events.ts';
import { issueDownloadLinks } from './payment.ts';
import type { OrderDeps, RequestContext } from './service.ts';
import { loadSummary } from './summary.ts';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;
const TICKET_TTL_MS = 2 * 60_000;
/** Orders whose files may be downloaded. */
const DOWNLOADABLE = new Set(['fulfilled', 'in_progress', 'disputed']);

interface TokenRow {
  hash: string;
  expires_at: string;
  revoked_at: string | null;
  uses: number;
  max_uses: number;
  file_key: string | null;
  line_id: number | null;
  order_id: number;
  status: string;
  product_id: string | null;
}

function findToken(deps: OrderDeps, raw: string): TokenRow | undefined {
  return deps.db
    .prepare(
      `SELECT t.hash, t.expires_at, t.revoked_at, t.uses, t.max_uses, t.file_key, t.line_id, t.order_id, o.status, l.product_id
       FROM tokens t JOIN orders o ON o.id = t.order_id LEFT JOIN order_lines l ON l.id = t.line_id
       WHERE t.hash = ? AND t.purpose = 'download'`,
    )
    .get(hashToken(raw)) as TokenRow | undefined;
}

export function claimDownload(token: unknown, _ctx: RequestContext, deps: OrderDeps): DownloadClaimResponse {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return { ok: false, error: 'invalid' };
  const { db, clock } = deps;
  const now = clock();

  return transaction(db, (): DownloadClaimResponse => {
    const row = findToken(deps, token);
    if (!row || !row.product_id || !row.file_key) return { ok: false, error: 'invalid' };
    if (!DOWNLOADABLE.has(row.status)) return { ok: false, error: 'unavailable' };
    if (row.revoked_at || Date.parse(row.expires_at) <= now.getTime()) return { ok: false, error: 'expired' };
    if (row.uses >= row.max_uses) return { ok: false, error: 'used_up' };

    const deliverable = findDeliverable(row.product_id, row.file_key);
    if (!deliverable || !deliverableExists(deps.deliverablesDir, deliverable.file)) {
      console.error(`[shop] deliverable missing for order ${row.order_id}: ${row.product_id}/${row.file_key}`);
      return { ok: false, error: 'server' };
    }

    const used = db.prepare('UPDATE tokens SET uses = uses + 1 WHERE hash = ? AND uses < max_uses').run(row.hash);
    if (used.changes !== 1) return { ok: false, error: 'used_up' };
    const ticket = createToken();
    db.prepare('INSERT INTO download_tickets (hash, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      ticket.hash,
      row.hash,
      now.toISOString(),
      new Date(now.getTime() + TICKET_TTL_MS).toISOString(),
    );
    const summary = loadSummary(db, row.order_id);
    const locale = summary.locale;
    return {
      ok: true,
      url: `${DOWNLOAD_FILE_PATH}?ticket=${ticket.raw}`,
      label: deliverable.label[locale] ?? deliverable.label.en,
      remaining: row.max_uses - row.uses - 1,
    };
  });
}

export type RedeemResult = { ok: true; path: string; filename: string } | { ok: false };

/** Exchanges a ticket for the file path, recording the download as evidence. */
export function redeemTicket(ticket: unknown, ctx: RequestContext, deps: OrderDeps): RedeemResult {
  if (typeof ticket !== 'string' || !TOKEN_PATTERN.test(ticket)) return { ok: false };
  const { db, clock } = deps;
  const now = clock();

  return transaction(db, (): RedeemResult => {
    const row = db
      .prepare(
        `SELECT k.hash, k.expires_at, k.used_at, t.order_id, t.line_id, t.file_key, t.uses, t.max_uses, l.product_id, o.status
         FROM download_tickets k JOIN tokens t ON t.hash = k.token_hash JOIN orders o ON o.id = t.order_id
         JOIN order_lines l ON l.id = t.line_id WHERE k.hash = ?`,
      )
      .get(hashToken(ticket)) as
      | { hash: string; expires_at: string; used_at: string | null; order_id: number; line_id: number; file_key: string; uses: number; max_uses: number; product_id: string; status: string }
      | undefined;
    if (!row || row.used_at || Date.parse(row.expires_at) <= now.getTime() || !DOWNLOADABLE.has(row.status)) return { ok: false };
    const deliverable = findDeliverable(row.product_id, row.file_key);
    const path = deliverable && deps.deliverablesDir ? deliverablePath(deps.deliverablesDir, deliverable.file) : null;
    if (!deliverable || !path) return { ok: false };

    const marked = db.prepare('UPDATE download_tickets SET used_at = ? WHERE hash = ? AND used_at IS NULL').run(now.toISOString(), row.hash);
    if (marked.changes !== 1) return { ok: false };
    appendEvent(db, row.order_id, 'file_downloaded', now, ctx.ip, ctx.ua, {
      productId: row.product_id,
      file: deliverable.key,
      lineId: row.line_id,
      use: row.uses,
      maxUses: row.max_uses,
    });
    return { ok: true, path, filename: basename(deliverable.file) };
  });
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  return `${(local ?? '').slice(0, 1)}***@${domain ?? ''}`;
}

/**
 * Sends fresh links for the order a (possibly expired or used-up) token
 * belongs to, always to the address on the order. Rate-limited per order.
 */
export function resendDownloads(token: unknown, ctx: RequestContext, deps: OrderDeps): DownloadResendResponse {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return { ok: false, error: 'invalid' };
  const { db, clock } = deps;
  const now = clock();

  return transaction(db, (): DownloadResendResponse => {
    const row = findToken(deps, token);
    if (!row) return { ok: false, error: 'invalid' };
    if (!DOWNLOADABLE.has(row.status)) return { ok: false, error: 'unavailable' };

    const history = db
      .prepare(
        `SELECT max(at) AS last, sum(type = 'download_links_resent') AS resends FROM order_events
         WHERE order_id = ? AND type IN ('delivery_queued', 'download_links_resent')`,
      )
      .get(row.order_id) as { last: string | null; resends: number | null };
    if ((history.resends ?? 0) >= COMMERCE.downloadMaxResends) return { ok: false, error: 'limit' };
    if (history.last && now.getTime() - Date.parse(history.last) < COMMERCE.downloadResendCooldownMinutes * 60_000) {
      return { ok: false, error: 'too_soon' };
    }

    const summary = loadSummary(db, row.order_id);
    const products = issueDownloadLinks(db, row.order_id, deps, now);
    enqueueEmail(db, now, {
      orderId: row.order_id,
      kind: 'delivery_resend',
      to: summary.email,
      email: renderDeliveryEmail(summary, products, null, true),
    });
    appendEvent(db, row.order_id, 'download_links_resent', now, ctx.ip, ctx.ua, { requestedWith: 'download page' });
    return { ok: true, email: maskEmail(summary.email) };
  });
}
