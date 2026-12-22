// POST /api/downloads/resend: email fresh links to the address on the order.
import type { APIRoute } from 'astro';
import { type DownloadResendResponse } from '../../../lib/download-contract';
import { MAX_REQUEST_BYTES } from '../../../lib/order-contract';
import { BodyError, clientIp, isSameOrigin, json, readJson, userAgent } from '../../../server/http';
import { resendDownloads } from '../../../server/orders/downloads';
import { RATE_RULES } from '../../../server/ratelimit';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const STATUS: Record<Extract<DownloadResendResponse, { ok: false }>['error'], number> = {
  invalid: 404,
  unavailable: 403,
  too_soon: 429,
  limit: 429,
  rate_limited: 429,
  server: 500,
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const rt = getRuntime();
    if (!isSameOrigin(request, rt.env.siteOrigin)) return json(403, { ok: false, error: 'server' });
    const ip = clientIp(request, clientAddress, rt.env.TRUST_PROXY === '1');
    if (!rt.limiter.take(`resend:${ip ?? 'unknown'}`, RATE_RULES.resendDownloads)) {
      return json(429, { ok: false, error: 'rate_limited' } satisfies DownloadResendResponse);
    }
    const body = (await readJson(request, MAX_REQUEST_BYTES)) as { token?: unknown } | null;
    const result = resendDownloads(body?.token, { ip, ua: userAgent(request) }, rt.orderDeps);
    if (result.ok) rt.kick();
    return json(result.ok ? 200 : STATUS[result.error], result);
  } catch (error) {
    if (error instanceof BodyError) return json(error.status, { ok: false, error: 'invalid' } satisfies DownloadResendResponse);
    console.error('[shop] POST /api/downloads/resend failed', error);
    return json(500, { ok: false, error: 'server' } satisfies DownloadResendResponse);
  }
};
