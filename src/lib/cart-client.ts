// Browser cart, persisted in localStorage.
//
// Stores ONLY product id, option id and quantity. Prices, titles and
// limits always come from the catalogue (the embedded payload in the
// browser, the catalogue itself on the server), so a stale or tampered
// cart can never change what an order costs.
//
// Every read sanitises: malformed entries are dropped, duplicate lines
// merged, quantities clamped. Changes are broadcast within the tab
// (CART_EVENT) and picked up from other tabs via the `storage` event.

import { COMMERCE } from '../data/commerce.ts';
import { readCatalogIndex, type ClientCatalog } from './client-catalog.ts';

export interface CartLine {
  productId: string;
  optionId: string;
  quantity: number;
}

interface StoredCart {
  v: 1;
  lines: CartLine[];
}

export const CART_EVENT = 'ntg:cart-change';
const KEY = COMMERCE.cartStorageKey;
const HARD_MAX = COMMERCE.maxLineQuantity;

// Fallback when storage is unavailable (blocked cookies, some private
// modes, quota exceeded): the cart then lives for the current page only.
let memoryCart: CartLine[] = [];
let backend: Storage | null | undefined; // undefined = not probed yet

function storage(): Storage | null {
  if (backend !== undefined) return backend;
  try {
    const s = window.localStorage;
    const probe = `${KEY}.probe`;
    s.setItem(probe, '1');
    s.removeItem(probe);
    backend = s;
  } catch {
    backend = null;
  }
  return backend;
}

function clamp(quantity: number, max: number): number {
  return Math.min(Math.max(1, Math.floor(quantity)), Math.max(1, Math.min(max, HARD_MAX)));
}

function isLine(value: unknown): value is CartLine {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.productId === 'string' &&
    v.productId.length > 0 &&
    typeof v.optionId === 'string' &&
    v.optionId.length > 0 &&
    typeof v.quantity === 'number' &&
    Number.isFinite(v.quantity) &&
    v.quantity >= 1
  );
}

/** Merges duplicate product/option pairs and applies the hard quantity cap. */
function normalise(lines: CartLine[]): CartLine[] {
  const merged = new Map<string, CartLine>();
  for (const line of lines) {
    const key = `${line.productId}\u0000${line.optionId}`;
    const existing = merged.get(key);
    const quantity = clamp((existing?.quantity ?? 0) + line.quantity, HARD_MAX);
    merged.set(key, { productId: line.productId, optionId: line.optionId, quantity });
  }
  return [...merged.values()];
}

/** Lines exactly as stored (shape-checked and merged, not catalogue-checked). */
function readStored(): CartLine[] {
  const s = storage();
  if (!s) return memoryCart.map((l) => ({ ...l }));
  try {
    const parsed = JSON.parse(s.getItem(KEY) ?? 'null') as Partial<StoredCart> | null;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.lines)) return [];
    return normalise(parsed.lines.filter(isLine));
  } catch {
    return [];
  }
}

/** Drops lines the catalogue no longer sells and clamps to per-product limits. */
function applyIndex(lines: CartLine[]): CartLine[] {
  const index = readCatalogIndex();
  if (!index) return lines;
  return lines.flatMap((line) => {
    const entry = index[line.productId];
    if (!entry || !entry.options.includes(line.optionId)) return [];
    return [{ ...line, quantity: clamp(line.quantity, entry.max) }];
  });
}

/** The cart as every page should see it: valid lines only, limits applied. */
export function readCart(): CartLine[] {
  return applyIndex(readStored());
}

function writeCart(lines: CartLine[]): void {
  const clean = normalise(lines);
  const s = storage();
  if (s) {
    try {
      s.setItem(KEY, JSON.stringify({ v: 1, lines: clean } satisfies StoredCart));
    } catch {
      // Quota exceeded: switch to memory for the rest of this page so
      // reads and writes stay consistent.
      backend = null;
      memoryCart = clean;
    }
  } else {
    memoryCart = clean;
  }
  window.dispatchEvent(new CustomEvent(CART_EVENT));
}

export function findLine(productId: string, optionId?: string): CartLine | undefined {
  return readCart().find((l) => l.productId === productId && (optionId === undefined || l.optionId === optionId));
}

/**
 * Adds `quantity` of a product option, respecting `maxQuantity`.
 * Returns the resulting quantity and whether the request was capped.
 */
export function addToCart(
  productId: string,
  optionId: string,
  quantity: number,
  maxQuantity: number,
): { quantity: number; capped: boolean } {
  const lines = readCart();
  const existing = lines.find((l) => l.productId === productId && l.optionId === optionId);
  const wanted = (existing?.quantity ?? 0) + Math.max(1, Math.floor(quantity));
  const next = clamp(wanted, maxQuantity);
  if (existing) existing.quantity = next;
  else lines.push({ productId, optionId, quantity: next });
  writeCart(lines);
  return { quantity: next, capped: next < wanted };
}

export function setQuantity(productId: string, optionId: string, quantity: number, maxQuantity: number): void {
  const lines = readCart();
  const line = lines.find((l) => l.productId === productId && l.optionId === optionId);
  if (!line) return;
  line.quantity = clamp(quantity, maxQuantity);
  writeCart(lines);
}

export function removeFromCart(productId: string, optionId: string): void {
  writeCart(readCart().filter((l) => !(l.productId === productId && l.optionId === optionId)));
}

/** Empties the cart (after an order is confirmed). */
export function clearCart(): void {
  writeCart([]);
}

/** Total number of units in the cart. */
export function cartCount(): number {
  return readCart().reduce((sum, l) => sum + l.quantity, 0);
}

/**
 * Persists the cleaned-up cart if it differs from what is stored, and
 * reports whether any line had to be removed (so the page can say so).
 */
export function reconcileCart(): { lines: CartLine[]; pruned: boolean } {
  const stored = readStored();
  const lines = applyIndex(stored);
  const changed =
    lines.length !== stored.length || lines.some((l, i) => l.quantity !== stored[i]!.quantity);
  if (changed) writeCart(lines);
  return { lines, pruned: lines.length < stored.length };
}

export function cartTotal(lines: CartLine[], catalog: ClientCatalog): number {
  return lines.reduce((sum, l) => sum + (catalog.products[l.productId]?.options[l.optionId]?.price ?? 0) * l.quantity, 0);
}

/** Subscribes to cart changes from this tab and others. Returns an unsubscribe function. */
export function onCartChange(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) callback();
  };
  window.addEventListener(CART_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CART_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}
