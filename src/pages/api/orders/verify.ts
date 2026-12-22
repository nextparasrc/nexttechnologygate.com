// POST /api/orders/verify: confirm the customer's email address. Called by
// the /checkout/confirm page when the customer presses the button, never
// directly by the email link, so link scanners can't confirm orders.
import type { APIRoute } from 'astro';
import { MAX_REQUEST_BYTES, type VerifyEmailResponse } from '../../../lib/order-contract';
import { BodyError, clientIp, isSameOrigin, json, readJson, userAgent } from '../../../server/http';
import { verifyEmail } from '../../../server/orders/service';
import { RATE_RULES } from '../../../server/ratelimit';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const STATUS: Record<Extract<VerifyEmailResponse, { ok: false }>['error'], number> = {
  invalid: 404,
  expired: 410,
  rate_limited: 429,
  server: 500,
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const rt = getRuntime();
    if (!isSameOrigin(request, rt.env.siteOrigin)) return json(403, { ok: false, error: 'server' });

    const ip = clientIp(request, clientAddress, rt.env.TRUST_PROXY === '1');
    if (!rt.limiter.take(`verify:${ip ?? 'unknown'}`, RATE_RULES.verify)) {
      return json(429, { ok: false, error: 'rate_limited' } satisfies VerifyEmailResponse);
    }

    const body = (await readJson(request, MAX_REQUEST_BYTES)) as { token?: unknown } | null;
    const result = await verifyEmail(body?.token, { ip, ua: userAgent(request) }, rt.orderDeps);
    if (result.ok) rt.kick();
    return json(result.ok ? 200 : STATUS[result.error], result);
  } catch (error) {
    if (error instanceof BodyError) return json(error.status, { ok: false, error: 'invalid' } satisfies VerifyEmailResponse);
    console.error('[shop] POST /api/orders/verify failed', error);
    return json(500, { ok: false, error: 'server' } satisfies VerifyEmailResponse);
  }
};
