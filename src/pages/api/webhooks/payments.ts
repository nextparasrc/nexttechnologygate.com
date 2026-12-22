// POST /api/webhooks/payments: payment provider events (Stripe).
// The signature is verified against the raw body before anything is parsed.
import type { APIRoute } from 'astro';
import { json } from '../../../server/http';
import { handlePaymentEvent } from '../../../server/orders/payment';
import { WebhookSignatureError } from '../../../server/payments/provider';
import { getRuntime } from '../../../server/runtime';

export const prerender = false;

const MAX_WEBHOOK_BYTES = 1024 * 1024;

export const POST: APIRoute = async ({ request }) => {
  const rt = getRuntime();
  if (!rt.payments) return json(404, { received: false });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_WEBHOOK_BYTES) return json(413, { received: false });

  let event;
  try {
    event = rt.payments.parseWebhook(raw, request.headers, rt.clock());
  } catch (error) {
    if (error instanceof WebhookSignatureError || error instanceof SyntaxError) {
      console.warn(`[shop] rejected payment webhook: ${(error as Error).message}`);
      return json(400, { received: false });
    }
    throw error;
  }

  try {
    const outcome = await handlePaymentEvent(event, rt.orderDeps);
    rt.kick();
    return json(200, { received: true, outcome });
  } catch (error) {
    // 5xx makes the provider retry later (e.g. a transient API failure fetching payment details).
    console.error(`[shop] payment webhook ${event.eventId} failed`, error);
    return json(500, { received: false });
  }
};
