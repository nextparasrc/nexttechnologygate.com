// Test runtime: in-memory SQLite, controllable clock, recording mailer.
import { randomUUID } from 'node:crypto';
import { CONSENTS } from '../../src/data/consents';
import type { CreateOrderRequest } from '../../src/lib/order-contract';
import { getOption, getProductById } from '../../src/lib/catalog';
import { openDatabase } from '../../src/server/db/connection';
import type { Mailer, OutgoingEmail, SendResult } from '../../src/server/email/mailer';
import { parseEnv } from '../../src/server/env';
import { createRuntime, type Runtime } from '../../src/server/runtime';

export const SITE = 'https://shop.test';

export interface TestRuntime extends Runtime {
  sent: OutgoingEmail[];
  advance(ms: number): void;
  /** Make the next sends fail with this result. */
  failNext(result: Extract<SendResult, { ok: false }>, times?: number): void;
}

export function makeRuntime(env: Record<string, string> = {}): TestRuntime {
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
