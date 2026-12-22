// POST /api/downloads: claim one download (button on the /download page).
import type { APIRoute } from 'astro';
import { type DownloadClaimResponse } from '../../../lib/download-contract';
import { MAX_REQUEST_BYTES } from '../../../lib/order-contract';
import { BodyError, clientIp, isSameOrigin, json, readJson, userAgent } from '../../../server/http';
import { claimDownload } from '../../../server/orders/downloads';
import { RATE_RULES } from '../../../server/ratelimit';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const STATUS: Record<Extract<DownloadClaimResponse, { ok: false }>['error'], number> = {
  invalid: 404,
  expired: 410,
  used_up: 410,
  unavailable: 403,
  rate_limited: 429,
  server: 500,
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const rt = getRuntime();
    if (!isSameOrigin(request, rt.env.siteOrigin)) return json(403, { ok: false, error: 'server' });
    const ip = clientIp(request, clientAddress, rt.env.TRUST_PROXY === '1');
    if (!rt.limiter.take(`download:${ip ?? 'unknown'}`, RATE_RULES.download)) {
      return json(429, { ok: false, error: 'rate_limited' } satisfies DownloadClaimResponse);
    }
    const body = (await readJson(request, MAX_REQUEST_BYTES)) as { token?: unknown } | null;
    const result = claimDownload(body?.token, { ip, ua: userAgent(request) }, rt.orderDeps);
    return json(result.ok ? 200 : STATUS[result.error], result);
  } catch (error) {
    if (error instanceof BodyError) return json(error.status, { ok: false, error: 'invalid' } satisfies DownloadClaimResponse);
    console.error('[shop] POST /api/downloads failed', error);
    return json(500, { ok: false, error: 'server' } satisfies DownloadClaimResponse);
  }
};
