// Presentation helpers shared by the shop components (build time only).

import type { ProductConfig } from '../data/catalog/index.ts';
import { SHOP_STRINGS } from '../i18n/shop.ts';
import { localisedPath, type Locale } from '../i18n/index.ts';
import { formatPrice, priceRange } from './catalog.ts';

export function productUrl(slug: string, locale: Locale): string {
  return localisedPath(`/products/${slug}`, locale);
}

/** "From $1,900" style label parts. */
export function priceLabel(product: ProductConfig, locale: Locale): { from: string | null; amount: string } {
  const { min, max } = priceRange(product);
  return {
    from: min === max ? null : SHOP_STRINGS[locale].product.from,
    amount: formatPrice(min, locale),
  };
}

/** One-line summary under a card, e.g. "Beginner · ~420 pages" or "PDF + ZIP". */
export function factsSummary(product: ProductConfig, locale: Locale): string {
  const s = SHOP_STRINGS[locale].product;
  const { level, pages, formats } = product.facts;
  const parts: string[] = [];
  if (level) parts.push(s.levels[level]);
  if (pages) parts.push(s.pages(pages));
  else if (formats?.length) parts.push(formats.map((f) => s.formats[f]).join(' + '));
  return parts.join(' · ');
}
