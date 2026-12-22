// Server-side pricing. The only place an order's money is decided: every
// line is re-priced from the catalogue, whatever the browser displayed.

import { COMMERCE } from '../../data/commerce.ts';
import type { ProductKind } from '../../data/catalog/index.ts';
import { activeProducts, getOption, getProductById, maxQuantity, productKind } from '../../lib/catalog.ts';
import type { OrderLineInput } from '../../lib/order-contract.ts';
import { sha256 } from '../crypto.ts';

export interface PricedLine {
  productId: string;
  optionId: string;
  kind: ProductKind;
  title: string;
  option: string;
  /** Empty for single-option products (the option adds no information). */
  optionDisplay: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export type PricingResult =
  | { ok: true; lines: PricedLine[]; total: number }
  | { ok: false; error: 'unavailable'; productIds: string[] }
  | { ok: false; error: 'invalid' };

export function priceLines(input: OrderLineInput[]): PricingResult {
  const seen = new Set<string>();
  const unavailable: string[] = [];
  const lines: PricedLine[] = [];

  for (const line of input) {
    const key = `${line.productId}\u0000${line.optionId}`;
    if (seen.has(key)) return { ok: false, error: 'invalid' }; // the cart merges duplicates; a duplicate is tampering
    seen.add(key);

    const product = getProductById(line.productId);
    const option = product && getOption(product, line.optionId);
    if (!product || !option) {
      unavailable.push(line.productId);
      continue;
    }
    if (line.quantity > maxQuantity(product)) return { ok: false, error: 'invalid' };

    lines.push({
      productId: product.id,
      optionId: option.id,
      kind: productKind(product),
      title: product.title.en,
      option: option.label.en,
      optionDisplay: product.options.length > 1 ? option.label.en : '',
      unitPrice: option.price,
      quantity: line.quantity,
      lineTotal: option.price * line.quantity,
    });
  }

  if (unavailable.length > 0) return { ok: false, error: 'unavailable', productIds: unavailable };
  return { ok: true, lines, total: lines.reduce((sum, l) => sum + l.lineTotal, 0) };
}

/** Order-independent fingerprint of a cart, used to spot duplicate submissions. */
export function linesHash(lines: { productId: string; optionId: string; quantity: number }[]): string {
  const canonical = lines
    .map((l) => `${l.productId}:${l.optionId}:${l.quantity}`)
    .sort()
    .join('|');
  return sha256(canonical);
}

/**
 * Fingerprint of the price list in force, stored on every order so it is
 * always clear which prices applied, even after the catalogue changes.
 */
export const CATALOG_VERSION = sha256(
  JSON.stringify({
    currency: COMMERCE.currency,
    products: activeProducts().map((p) => ({ id: p.id, options: p.options.map((o) => [o.id, o.price]) })),
  }),
).slice(0, 16);
