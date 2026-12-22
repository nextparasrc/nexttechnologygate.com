// Process-wide wiring: environment, database, mailer, rate limiter and
// the background worker. Created lazily on first use by an API route
// (prerendered pages never touch it). Tests inject their own via
// setRuntimeForTests().

import { openDatabase, type Db } from './db/connection.ts';
import { createLogMailer, createPostmarkMailer, type Mailer } from './email/mailer.ts';
import { parseEnv, type ServerEnv } from './env.ts';
import { dispatchDueEmails } from './outbox.ts';
import { expireStaleOrders, type OrderDeps } from './orders/service.ts';
import type { PaymentProvider } from './payments/provider.ts';
import { createStripeProvider } from './payments/stripe.ts';
import { RateLimiter } from './ratelimit.ts';

export interface Runtime {
  env: ServerEnv;
  db: Db;
  mailer: Mailer;
  payments: PaymentProvider | null;
  clock: () => Date;
  limiter: RateLimiter;
  orderDeps: OrderDeps;
  /** Ask the worker to deliver queued email now (non-blocking). */
  kick: () => void;
}

const WORKER_INTERVAL_MS = 30_000;

let current: Runtime | null = null;

export function createRuntime(options: {
  env: ServerEnv;
  db?: Db;
  mailer?: Mailer;
  payments?: PaymentProvider | null;
  clock?: () => Date;
  startWorker?: boolean;
}): Runtime {
  const { env } = options;
  const db = options.db ?? openDatabase(env.SHOP_DATABASE_PATH);
  const clock = options.clock ?? (() => new Date());
  const mailer =
    options.mailer ??
    // Without a token (allowed only while checkout is closed, see env.ts)
    // there is nothing to send; log instead of failing.
    (env.MAIL_TRANSPORT === 'postmark' && env.POSTMARK_SERVER_TOKEN
      ? createPostmarkMailer({ token: env.POSTMARK_SERVER_TOKEN!, from: env.MAIL_FROM, messageStream: env.POSTMARK_MESSAGE_STREAM })
      : createLogMailer());
  const payments =
    options.payments !== undefined
      ? options.payments
      : env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET
        ? createStripeProvider({
            secretKey: env.STRIPE_SECRET_KEY,
            webhookSecret: env.STRIPE_WEBHOOK_SECRET,
            apiBase: env.STRIPE_API_BASE,
          })
        : null;

  // One worker pass at a time: a kick during a running pass just asks
  // for another pass afterwards, so nothing is missed and nothing overlaps.
  let running = false;
  let again = false;
  const runWorker = async (): Promise<void> => {
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      do {
        again = false;
        expireStaleOrders(db, clock);
        await dispatchDueEmails(db, mailer, clock);
      } while (again);
    } catch (error) {
      console.error('[shop] worker pass failed', error);
    } finally {
      running = false;
    }
  };

  if (options.startWorker ?? true) {
    const timer = setInterval(() => void runWorker(), WORKER_INTERVAL_MS);
    timer.unref();
    queueMicrotask(() => void runWorker()); // deliver anything queued before a restart
  }

  return {
    env,
    db,
    mailer,
    clock,
    limiter: new RateLimiter(() => clock().getTime()),
    payments,
    orderDeps: {
      db,
      clock,
      siteOrigin: env.siteOrigin,
      notifyEmail: env.ORDERS_NOTIFY_EMAIL,
      payments,
      deliverablesDir: env.DELIVERABLES_DIR ?? null,
    },
    kick: () => void runWorker(),
  };
}

export function getRuntime(): Runtime {
  current ??= createRuntime({ env: parseEnv(process.env) });
  return current;
}

export function setRuntimeForTests(runtime: Runtime | null): void {
  current = runtime;
}
