// Operator commands for the shop. Run on the server with its environment:
//
//   node --env-file=/etc/ntg/shop.env scripts/orders.ts list [--status paid] [--limit 20]
//   node --env-file=/etc/ntg/shop.env scripts/orders.ts evidence NTG-20261222-ABC123 [--out pack.md]
//   node --env-file=/etc/ntg/shop.env scripts/orders.ts deliver NTG-20261222-ABC123
//   node --env-file=/etc/ntg/shop.env scripts/orders.ts check-files
//
// (pnpm orders:* wrappers exist for local use, where .env is optional.)
// Emails queued by these commands are sent by the running shop server.

import { writeFileSync } from 'node:fs';
import { ALL_PRODUCTS } from '../src/data/catalog/index.ts';
import { decimalAmount } from '../src/lib/catalog.ts';
import { openDatabase } from '../src/server/db/connection.ts';
import { parseEnv } from '../src/server/env.ts';
import { deliverableExists } from '../src/server/orders/deliverables.ts';
import { buildEvidence } from '../src/server/orders/evidence.ts';
import { redeliverOrder } from '../src/server/orders/payment.ts';

const [command, ...rest] = process.argv.slice(2);
const flag = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const env = parseEnv(process.env);

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

switch (command) {
  case 'list': {
    const db = openDatabase(env.SHOP_DATABASE_PATH);
    const status = flag('status');
    const limit = Number(flag('limit') ?? 20);
    const rows = db
      .prepare(
        `SELECT ref, status, created_at, email, total_minor, currency FROM orders
         ${status ? 'WHERE status = ?' : ''} ORDER BY id DESC LIMIT ?`,
      )
      .all(...(status ? [status, limit] : [limit])) as Record<string, string | number>[];
    console.table(rows.map(({ total_minor, ...r }) => ({ ...r, total: decimalAmount(Number(total_minor)) })));
    break;
  }
  case 'evidence': {
    const ref = rest[0] ?? fail('usage: evidence <ORDER-REF> [--out file.md]');
    const db = openDatabase(env.SHOP_DATABASE_PATH);
    const md = buildEvidence(db, ref, new Date(), env.siteOrigin) ?? fail(`order ${ref} not found`);
    const out = flag('out');
    if (out) {
      writeFileSync(out, md);
      console.log(`Evidence pack written to ${out}`);
    } else {
      console.log(md);
    }
    break;
  }
  case 'deliver': {
    const ref = rest[0] ?? fail('usage: deliver <ORDER-REF>');
    const db = openDatabase(env.SHOP_DATABASE_PATH);
    const result = redeliverOrder(ref, {
      db,
      clock: () => new Date(),
      siteOrigin: env.siteOrigin,
      notifyEmail: env.ORDERS_NOTIFY_EMAIL,
      payments: null,
      deliverablesDir: env.DELIVERABLES_DIR ?? null,
    });
    if (!result.ok) fail(`not delivered: ${result.error}${result.missing ? `\n  missing: ${result.missing.join('\n  missing: ')}` : ''}`);
    console.log(`Delivery queued for ${result.ref} (status now ${result.status}). The server sends it within a minute.`);
    break;
  }
  case 'check-files': {
    const dir = env.DELIVERABLES_DIR ?? null;
    let missing = 0;
    for (const p of ALL_PRODUCTS.filter((p) => p.status === 'active' && p.deliverables?.length)) {
      for (const d of p.deliverables!) {
        const ok = deliverableExists(dir, d.file);
        if (!ok) missing += 1;
        console.log(`${ok ? '✓' : '✗'} ${d.file}`);
      }
    }
    console.log(missing === 0 ? '\nAll deliverables present.' : `\n${missing} file(s) missing from ${dir ?? '(DELIVERABLES_DIR not set)'}.`);
    if (missing > 0) process.exitCode = 1;
    break;
  }
  default:
    fail('commands: list | evidence <REF> | deliver <REF> | check-files');
}
