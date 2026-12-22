// Product files on disk. Paths come from the catalogue config (validated
// as plain relative paths) and are resolved strictly inside
// DELIVERABLES_DIR, so nothing outside it can ever be served.

import { existsSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { ALL_PRODUCTS, type Deliverable } from '../../data/catalog/index.ts';

const BY_ID = new Map(ALL_PRODUCTS.map((p) => [p.id, p]));

/** Deliverables for a product id, including products hidden after purchase. */
export function deliverablesFor(productId: string): Deliverable[] {
  return BY_ID.get(productId)?.deliverables ?? [];
}

export function findDeliverable(productId: string, key: string): Deliverable | undefined {
  return deliverablesFor(productId).find((d) => d.key === key);
}

/** Absolute path of a deliverable, or null if it would escape the directory. */
export function deliverablePath(dir: string, file: string): string | null {
  const root = resolve(dir);
  const full = resolve(root, file);
  return full.startsWith(root + sep) ? full : null;
}

export function deliverableExists(dir: string | null, file: string): boolean {
  if (!dir) return false;
  const full = deliverablePath(dir, file);
  return full !== null && existsSync(full) && statSync(full).isFile();
}

/** Files that would be needed for these lines but are missing (or unconfigured). */
export function missingDeliverables(dir: string | null, productIds: string[]): string[] {
  const missing: string[] = [];
  for (const id of productIds) {
    const list = deliverablesFor(id);
    if (list.length === 0) missing.push(`${id}: no deliverables configured`);
    for (const d of list) if (!deliverableExists(dir, d.file)) missing.push(d.file);
  }
  return missing;
}
