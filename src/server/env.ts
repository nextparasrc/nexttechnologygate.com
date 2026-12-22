// Server environment, validated once on first use. Fails fast with every
// problem listed, so a misconfigured deploy refuses to start instead of
// silently taking orders it can't confirm.
//
// Read from process.env at RUNTIME (not import.meta.env, which Vite
// inlines at build time) so the same build runs in any environment.

import { z } from 'zod';
import { COMMERCE } from '../data/commerce.ts';

const schema = z
  .object({
    NODE_ENV: z.string().default('development'),
    /** Public origin of the site; used for links in emails and the same-origin check. */
    SITE_URL: z.string().url().default('http://localhost:4321'),
    /** SQLite file. ':memory:' is allowed (tests). */
    SHOP_DATABASE_PATH: z.string().min(1).default('data/shop.db'),
    /** `log` prints emails to the server log instead of sending (development only). */
    MAIL_TRANSPORT: z.enum(['postmark', 'log']).default('log'),
    POSTMARK_SERVER_TOKEN: z.string().optional(),
    POSTMARK_MESSAGE_STREAM: z.string().default('outbound'),
    MAIL_FROM: z.string().min(3).default('Next Technology Gate <orders@nexttechnologygate.com>'),
    /** Receives a notification for every verified order. */
    ORDERS_NOTIFY_EMAIL: z.string().email().default(COMMERCE.ordersEmail),
    /** Basic-auth credentials Postmark uses when calling our delivery webhook. */
    POSTMARK_WEBHOOK_USER: z.string().optional(),
    POSTMARK_WEBHOOK_PASSWORD: z.string().optional(),
    /** 1 when behind nginx: trust its X-Real-IP header for the client address. */
    TRUST_PROXY: z.enum(['0', '1']).default('0'),
    /** Stripe secret key. Test keys (sk_test_…) only, unless STRIPE_ALLOW_LIVE_KEYS=1. */
    STRIPE_SECRET_KEY: z.string().optional(),
    /** Signing secret of the Stripe webhook endpoint (whsec_…). */
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    STRIPE_ALLOW_LIVE_KEYS: z.enum(['0', '1']).default('0'),
    /** Only for stripe-mock / end-to-end tests. Defaults to https://api.stripe.com. */
    STRIPE_API_BASE: z.string().url().optional(),
    /** Directory holding the digital product files (outside the web root). */
    DELIVERABLES_DIR: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (env.STRIPE_SECRET_KEY) {
      const live = env.STRIPE_SECRET_KEY.startsWith('sk_live_') || env.STRIPE_SECRET_KEY.startsWith('rk_live_');
      if (live && env.STRIPE_ALLOW_LIVE_KEYS !== '1') {
        fail('STRIPE_SECRET_KEY is a live key; set STRIPE_ALLOW_LIVE_KEYS=1 only when sales are approved to start');
      }
      if (!env.STRIPE_WEBHOOK_SECRET) fail('STRIPE_WEBHOOK_SECRET is required with STRIPE_SECRET_KEY');
    }
    if (COMMERCE.checkoutMode === 'live') {
      if (!env.STRIPE_SECRET_KEY) fail('STRIPE_SECRET_KEY is required when checkoutMode is live');
      if (!env.DELIVERABLES_DIR) fail('DELIVERABLES_DIR is required when checkoutMode is live');
    }
    // Email is only needed once checkout can take orders. With checkout
    // closed the shop sends nothing, so the server may run without it.
    const takesOrders = COMMERCE.checkoutMode !== 'closed';
    if (takesOrders && env.MAIL_TRANSPORT === 'postmark' && !env.POSTMARK_SERVER_TOKEN) {
      fail('POSTMARK_SERVER_TOKEN is required when MAIL_TRANSPORT=postmark');
    }
    if (env.NODE_ENV === 'production') {
      if (takesOrders && env.MAIL_TRANSPORT !== 'postmark') fail('MAIL_TRANSPORT must be postmark in production');
      if (!env.SITE_URL.startsWith('https://')) fail('SITE_URL must be https in production');
      if (takesOrders && (!env.POSTMARK_WEBHOOK_USER || !env.POSTMARK_WEBHOOK_PASSWORD)) {
        fail('POSTMARK_WEBHOOK_USER and POSTMARK_WEBHOOK_PASSWORD are required in production');
      }
      if (env.SHOP_DATABASE_PATH === ':memory:') fail('SHOP_DATABASE_PATH cannot be :memory: in production');
    }
  });

export type ServerEnv = z.infer<typeof schema> & { siteOrigin: string };

export function parseEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = schema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`).join('\n');
    throw new Error(`Invalid server environment:\n${problems}`);
  }
  return { ...result.data, siteOrigin: new URL(result.data.SITE_URL).origin };
}
