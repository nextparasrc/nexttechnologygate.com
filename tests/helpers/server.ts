// Test runtime: in-memory SQLite, controllable clock, recording mailer.
import { randomUUID } from 'node:crypto';
import { CONSENTS } from '../../src/data/consents';
import type { CreateOrderRequest } from '../../src/lib/order-contract';
import { getOption, getProductById } from '../../src/lib/catalog';
import { openDatabase } from '../../src/server/db/connection';
import type { Mailer, OutgoingEmail, SendResult } from '../../src/server/email/mailer';
import { parseEnv } from '../../src/server/env';
import { createRuntime, type Runtime } from '../../src/server/runtime';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { ALL_PRODUCTS } from '../../src/data/catalog/index';
import { COMMERCE } from '../../src/data/commerce';
import type { CheckoutInput, PaymentDetails, PaymentEvent, PaymentProvider } from '../../src/server/payments/provider';

export const SITE = 'https://shop.test';

export interface TestRuntime extends Runtime {
  sent: OutgoingEmail[];
  advance(ms: number): void;
  /** Make the next sends fail with this result. */
  failNext(result: Extract<SendResult, { ok: false }>, times?: number): void;
}

/** The store's configured mode, restored after every test (tests/setup.ts). */
export const CONFIGURED_CHECKOUT_MODE = COMMERCE.checkoutMode;

function setCheckoutMode(mode: string): void {
  (COMMERCE as { checkoutMode: string }).checkoutMode = mode;
}

/** Server tests run order flows in 'enquiry' mode unless they ask for 'live'. */
export function makeRuntime(env: Record<string, string> = {}, payments: PaymentProvider | null = null): TestRuntime {
  if (COMMERCE.checkoutMode === 'closed') setCheckoutMode('enquiry');
  let now = new Date('2026-12-22T10:00:00.000Z');
  const sent: OutgoingEmail[] = [];
  const failures: Extract<SendResult, { ok: false }>[] = [];
  let counter = 0;
  const mailer: Mailer = {
    async send(email) {
      const failure = failures.shift();
      if (failure) return failure;
      sent.push(email);
      counter += 1;
      return { ok: true, messageId: `msg-${counter}` };
    },
  };
  const rt = createRuntime({
    env: parseEnv({ SITE_URL: SITE, SHOP_DATABASE_PATH: ':memory:', ...env }),
    db: openDatabase(':memory:'),
    mailer,
    payments,
    clock: () => now,
    startWorker: false,
  });
  return Object.assign(rt, {
    sent,
    advance: (ms: number) => (now = new Date(now.getTime() + ms)),
    failNext: (result: Extract<SendResult, { ok: false }>, times = 1) => {
      for (let i = 0; i < times; i++) failures.push(result);
    },
  });
}

type Line = { productId: string; optionId: string; quantity: number };

/** A request exactly as the checkout page would send it. */
export function orderRequest(
  overrides: Partial<CreateOrderRequest> & { lines?: Line[] } = {},
): CreateOrderRequest {
  const lines = overrides.lines ?? [{ productId: 'ml-foundations', optionId: 'standard', quantity: 1 }];
  const expectedTotal = lines.reduce((sum, l) => {
    const product = getProductById(l.productId);
    const option = product && getOption(product, l.optionId);
    return sum + (option ? option.price * l.quantity : 0);
  }, 0);
  return {
    idempotencyKey: randomUUID(),
    locale: 'en',
    lines,
    expectedTotal,
    customer: { name: 'Ada Lovelace', email: 'ada@example.com', emailConfirm: 'ada@example.com', country: 'US' },
    consents: Object.fromEntries(CONSENTS.map((c) => [c.key, c.current.version])),
    website: '',
    ...overrides,
  };
}

/** Raw token from the most recent verification email. */
export function lastVerificationToken(rt: TestRuntime): string {
  const rows = rt.db
    .prepare(`SELECT text_body FROM email_outbox WHERE kind = 'verify' ORDER BY id DESC LIMIT 1`)
    .all() as { text_body: string }[];
  const match = rows[0]?.text_body.match(/#token=([A-Za-z0-9_-]+)/);
  if (!match) throw new Error('no verification email queued');
  return match[1]!;
}

export function events(rt: TestRuntime, ref: string): string[] {
  return (
    rt.db
      .prepare(`SELECT e.type FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.ref = ? ORDER BY e.id`)
      .all(ref) as { type: string }[]
  ).map((r) => r.type);
}

export const CTX = { ip: '203.0.113.7', ua: 'vitest' };

// ------------------------------------------------------------ live mode
export interface FakeProvider extends PaymentProvider {
  sessions: CheckoutInput[];
  details: Partial<PaymentDetails>;
  failNextCheckout: boolean;
}

export function fakeProvider(): FakeProvider {
  const provider: FakeProvider = {
    name: 'fake',
    sessions: [],
    details: {},
    failNextCheckout: false,
    async createCheckout(input) {
      if (provider.failNextCheckout) {
        provider.failNextCheckout = false;
        return { ok: false, error: 'provider down' };
      }
      // Idempotency: same key → same session, like Stripe.
      const existing = provider.sessions.findIndex((s) => s.idempotencyKey === input.idempotencyKey);
      const n = existing >= 0 ? existing + 1 : provider.sessions.push(input);
      return { ok: true, sessionId: `cs_${n}`, url: `https://pay.test/cs_${n}`, expiresAt: input.expiresAt };
    },
    async getPaymentDetails(paymentIntentId) {
      return {
        paymentIntentId,
        chargeId: 'ch_1',
        amount: 0,
        currency: 'USD',
        threeDSecureResult: 'authenticated',
        threeDSecureVersion: '2.2.0',
        cardBrand: 'visa',
        cardLast4: '4242',
        cardCountry: 'US',
        riskLevel: 'normal',
        ...provider.details,
      };
    },
    parseWebhook(rawBody) {
      return JSON.parse(rawBody) as PaymentEvent;
    },
  };
  return provider;
}

/** A directory with every configured deliverable present (unless excluded). */
export function deliverablesDir(exclude: string[] = []): string {
  const dir = mkdtempSync(join(tmpdir(), 'ntg-deliverables-'));
  for (const p of ALL_PRODUCTS) {
    for (const d of p.deliverables ?? []) {
      if (exclude.includes(d.file)) continue;
      const full = join(dir, d.file);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, `contents of ${d.file}`);
    }
  }
  return dir;
}

export interface LiveRuntime extends TestRuntime {
  provider: FakeProvider;
  dir: string;
}

/** Live-mode runtime; call restoreCheckoutMode() in afterEach. */
export function makeLiveRuntime(options: { excludeFiles?: string[] } = {}): LiveRuntime {
  setCheckoutMode('live');
  const provider = fakeProvider();
  const dir = deliverablesDir(options.excludeFiles);
  const rt = makeRuntime({ STRIPE_SECRET_KEY: 'sk_test_x', STRIPE_WEBHOOK_SECRET: 'whsec_x', DELIVERABLES_DIR: dir }, provider);
  return Object.assign(rt, { provider, dir });
}

export function restoreCheckoutMode(): void {
  setCheckoutMode(CONFIGURED_CHECKOUT_MODE);
}

/** Raw tokens from the most recent delivery email, in order. */
export function deliveryTokens(rt: TestRuntime): string[] {
  const row = rt.db
    .prepare(`SELECT text_body FROM email_outbox WHERE kind IN ('delivery', 'delivery_resend') ORDER BY id DESC LIMIT 1`)
    .get() as { text_body: string } | undefined;
  return [...(row?.text_body.matchAll(/#token=([A-Za-z0-9_-]+)/g) ?? [])].map((m) => m[1]!);
}
