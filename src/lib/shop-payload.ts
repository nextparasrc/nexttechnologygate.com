// Builds the browser catalogue payload (see client-catalog.ts) at build
// time. Only what the cart and checkout need is included: no long copy.

import { COMMERCE, NUMBER_LOCALE } from '../data/commerce.ts';
import { SHOP_STRINGS } from '../i18n/shop.ts';
import type { Locale } from '../i18n/index.ts';
import type { CatalogIndex, ClientCatalog, ClientProduct } from './client-catalog.ts';
import {
  MINOR_UNITS_PER_MAJOR,
  activeProducts,
  getCategory,
  maxQuantity,
  productKind,
  text,
} from './catalog.ts';
import { productImage } from './images.ts';
import { productUrl } from './shop-view.ts';

export function buildCatalogIndex(): CatalogIndex {
  return Object.fromEntries(
    activeProducts().map((p) => [p.id, { max: maxQuantity(p), options: p.options.map((o) => o.id) }]),
  );
}

export function buildClientCatalog(locale: Locale): ClientCatalog {
  const formats = SHOP_STRINGS[locale].product.formats;
  const products: Record<string, ClientProduct> = {};

  for (const product of activeProducts()) {
    products[product.id] = {
      url: productUrl(product.slug, locale),
      title: text(product.title, locale),
      kind: productKind(product),
      maxQuantity: maxQuantity(product),
      tone: getCategory(product.category).tone,
      image: productImage(product),
      formatSummary: (product.facts.formats ?? []).map((f) => formats[f]).join(' + '),
      options: Object.fromEntries(
        product.options.map((o) => [
          o.id,
          {
            label: text(o.label, locale),
            ...(o.detail ? { detail: text(o.detail, locale) } : {}),
            price: o.price,
          },
        ]),
      ),
    };
  }

  return {
    locale,
    numberLocale: NUMBER_LOCALE[locale],
    currency: COMMERCE.currency,
    minorPerMajor: MINOR_UNITS_PER_MAJOR,
    products,
  };
}
