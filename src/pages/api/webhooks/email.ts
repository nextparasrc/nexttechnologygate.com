// POST /api/webhooks/email: Postmark delivery/bounce/open events.
// Protected by HTTP basic auth (credentials set in the Postmark webhook URL).
import type { APIRoute } from 'astro';
import { safeEqual } from '../../../server/crypto';
import { recordPostmarkEvent } from '../../../server/email/webhook';
import { BodyError, json, readJson } from '../../../server/http';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const MAX_WEBHOOK_BYTES = 256 * 1024;

function authorised(request: Request, user: string, password: string): boolean {
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Basic ')) return false;
  const decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
  return safeEqual(decoded, `${user}:${password}`);
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const rt = getRuntime();
    const { POSTMARK_WEBHOOK_USER: user, POSTMARK_WEBHOOK_PASSWORD: password } = rt.env;
    if (!user || !password) return json(404, { ok: false });
    if (!authorised(request, user, password)) {
      return json(401, { ok: false }, { 'WWW-Authenticate': 'Basic realm="webhooks"' });
    }
    const body = await readJson(request, MAX_WEBHOOK_BYTES);
    // Always 200 for well-formed calls, even unknown messages, so Postmark doesn't retry forever.
    return json(200, { ok: true, outcome: recordPostmarkEvent(rt.db, body, rt.clock()) });
  } catch (error) {
    if (error instanceof BodyError) return json(error.status, { ok: false });
    console.error('[shop] POST /api/webhooks/email failed', error);
    return json(500, { ok: false }); // Postmark retries on 5xx
  }
};
