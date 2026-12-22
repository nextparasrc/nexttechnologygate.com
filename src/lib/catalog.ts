// Read-side helpers over the catalogue. Pure functions: safe to use from
// Astro pages at build time and from the order API at runtime. Nothing
// here touches the browser or the file system.

import { ALL_PRODUCTS, CATEGORIES } from '../data/catalog/index.ts';
import type {
  CategoryConfig,
  CategoryId,
  Localized,
  ProductConfig,
  ProductKind,
  ProductOption,
} from '../data/catalog/index.ts';
import { COMMERCE, NUMBER_LOCALE } from '../data/commerce.ts';
import type { Locale } from '../i18n/index.ts';

/** Localized value for `locale`, falling back to English. */
export function text<T>(value: Localized<T>, locale: Locale): T {
  return (locale === 'en' ? undefined : value[locale]) ?? value.en;
}

// ------------------------------------------------------------- products

const ACTIVE_PRODUCTS = ALL_PRODUCTS.filter((p) => p.status === 'active');
const BY_ID = new Map(ACTIVE_PRODUCTS.map((p) => [p.id, p]));
const BY_SLUG = new Map(ACTIVE_PRODUCTS.map((p) => [p.slug, p]));
const CATEGORY_BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

/** Products that are for sale, in config order. Hidden products never leave this module. */
export function activeProducts(): readonly ProductConfig[] {
  return ACTIVE_PRODUCTS;
}

export function getProductById(id: string): ProductConfig | undefined {
  return BY_ID.get(id);
}

export function getProductBySlug(slug: string): ProductConfig | undefined {
  return BY_SLUG.get(slug);
}

export function productsInCategory(categoryId: CategoryId): ProductConfig[] {
  return ACTIVE_PRODUCTS.filter((p) => p.category === categoryId);
}

// ------------------------------------------------------------ categories

/** Categories with at least one active product, in config order. */
export function visibleCategories(): CategoryConfig[] {
  return CATEGORIES.filter((c) => ACTIVE_PRODUCTS.some((p) => p.category === c.id));
}

export function getCategory(id: CategoryId): CategoryConfig {
  const category = CATEGORY_BY_ID.get(id);
  // Unreachable after validateCatalog(); kept so callers get a non-optional type.
  if (!category) throw new Error(`Unknown category "${id}"`);
  return category;
}

export function productKind(product: ProductConfig): ProductKind {
  return getCategory(product.category).kind;
}

// --------------------------------------------------------- pricing / cart

export function getOption(product: ProductConfig, optionId: string): ProductOption | undefined {
  return product.options.find((o) => o.id === optionId);
}

export function defaultOption(product: ProductConfig): ProductOption {
  // validateCatalog() guarantees at least one option.
  return product.options[0]!;
}

/** Lowest and highest option price, in minor units. */
export function priceRange(product: ProductConfig): { min: number; max: number } {
  const prices = product.options.map((o) => o.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function hasPriceRange(product: ProductConfig): boolean {
  const { min, max } = priceRange(product);
  return min !== max;
}

/**
 * Most units of one product/option a cart line may hold. A digital
 * product is a licence to one copy, so buying two is always a mistake.
 */
export function maxQuantity(product: ProductConfig): number {
  return productKind(product) === 'digital' ? 1 : COMMERCE.maxLineQuantity;
}

/** Minor units per major unit for the store currency (100 for USD, 1 for JPY). */
export const MINOR_UNITS_PER_MAJOR =
  10 **
  (new Intl.NumberFormat('en', { style: 'currency', currency: COMMERCE.currency }).resolvedOptions()
    .maximumFractionDigits ?? 2);

const CURRENCY_FORMATTERS = new Map<Locale, Intl.NumberFormat>();

/** Formats integer minor units, e.g. 4999 → "$49.99" (en) / "$49,99" (tr). */
export function formatPrice(minor: number, locale: Locale): string {
  let formatter = CURRENCY_FORMATTERS.get(locale);
  if (!formatter) {
    formatter = new Intl.NumberFormat(NUMBER_LOCALE[locale], {
      style: 'currency',
      currency: COMMERCE.currency,
    });
    CURRENCY_FORMATTERS.set(locale, formatter);
  }
  return formatter.format(minor / MINOR_UNITS_PER_MAJOR);
}

/** Total lesson count across a course's curriculum, or 0. */
export function lessonCount(product: ProductConfig): number {
  return (product.curriculum ?? []).reduce((sum, m) => sum + m.lessons, 0);
}
