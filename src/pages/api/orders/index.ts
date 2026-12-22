// POST /api/orders: create an order request (see src/lib/order-contract.ts).
import type { APIRoute } from 'astro';
import { MAX_REQUEST_BYTES, type CreateOrderResponse } from '../../../lib/order-contract';
import { BodyError, clientIp, isSameOrigin, json, readJson, userAgent } from '../../../server/http';
import { createOrder } from '../../../server/orders/service';
import { RATE_RULES } from '../../../server/ratelimit';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const STATUS: Record<Extract<CreateOrderResponse, { ok: false }>['error'], number> = {
  validation: 422,
  price_changed: 409,
  stale: 409,
  unavailable: 409,
  rate_limited: 429,
  closed: 403,
  server: 500,
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const rt = getRuntime();
    if (!isSameOrigin(request, rt.env.siteOrigin)) return json(403, { ok: false, error: 'server' });

    const ip = clientIp(request, clientAddress, rt.env.TRUST_PROXY === '1');
    if (!rt.limiter.take(`orders:${ip ?? 'unknown'}`, RATE_RULES.createOrder)) {
      return json(429, { ok: false, error: 'rate_limited' } satisfies CreateOrderResponse);
    }

    const body = await readJson(request, MAX_REQUEST_BYTES);
    const result = createOrder(body, { ip, ua: userAgent(request) }, rt.orderDeps);
    if (result.ok) rt.kick();
    return json(result.ok ? 201 : STATUS[result.error], result);
  } catch (error) {
    if (error instanceof BodyError) return json(error.status, { ok: false, error: 'validation', fields: { form: 'invalid' } });
    console.error('[shop] POST /api/orders failed', error);
    return json(500, { ok: false, error: 'server' } satisfies CreateOrderResponse);
  }
};
