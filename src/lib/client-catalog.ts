// Shape of the catalogue data embedded in cart/checkout pages for the
// browser (a <script type="application/json"> block, built at build time
// by src/lib/shop-payload.ts). Types + a reader only: safe for browser code.

import type { Locale } from '../i18n/index.ts';
import type { ProductKind, Tone } from '../data/catalog/index.ts';
import { createMinorUnitFormatter } from './price-format.ts';

export const CATALOG_PAYLOAD_ID = 'ntg-catalog';
export const CATALOG_INDEX_ID = 'ntg-catalog-index';

/**
 * Minimal index of what can be in a cart, embedded on EVERY page so the
 * cart is validated identically everywhere (nav badge included):
 * product id → max quantity + sellable option ids.
 */
export type CatalogIndex = Record<string, { max: number; options: string[] }>;

export interface ClientOption {
  label: string;
  detail?: string;
  price: number;
}

export interface ClientProduct {
  url: string;
  title: string;
  kind: ProductKind;
  maxQuantity: number;
  tone: Tone;
  image: string | null;
  /** Shown in cart rows for single-option products (e.g. "PDF + EPUB"). */
  formatSummary: string;
  options: Record<string, ClientOption>;
}

export interface ClientCatalog {
  locale: Locale;
  numberLocale: string;
  currency: string;
  minorPerMajor: number;
  products: Record<string, ClientProduct>;
}

/** Reads the embedded payload. Returns null if the page has none or it is malformed. */
export function readClientCatalog(doc: Document = document): ClientCatalog | null {
  const el = doc.getElementById(CATALOG_PAYLOAD_ID);
  if (!el?.textContent) return null;
  try {
    return JSON.parse(el.textContent) as ClientCatalog;
  } catch {
    return null;
  }
}

let cachedIndex: CatalogIndex | null | undefined;

/** Reads the embedded cart index once per page. Null if absent or malformed. */
export function readCatalogIndex(doc: Document = document): CatalogIndex | null {
  if (cachedIndex !== undefined) return cachedIndex;
  try {
    const text = doc.getElementById(CATALOG_INDEX_ID)?.textContent;
    cachedIndex = text ? (JSON.parse(text) as CatalogIndex) : null;
  } catch {
    cachedIndex = null;
  }
  return cachedIndex;
}

export function createPriceFormatter(catalog: ClientCatalog): (minor: number) => string {
  return createMinorUnitFormatter(catalog.numberLocale, catalog.currency, catalog.minorPerMajor);
}
