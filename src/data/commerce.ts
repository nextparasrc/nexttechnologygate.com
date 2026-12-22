// Commerce configuration — the single place to change how the shop
// behaves. Prices live in the catalogue (src/data/catalog/*); this file
// only holds store-wide rules.
//
// Nothing here is secret. This file is bundled into the static build
// and parts of it are shipped to the browser.

/**
 * How checkout behaves.
 *
 * - `enquiry` — no payment is taken. The order is recorded and the
 *   customer's email verified; the team follows up from `ordersEmail`.
 *   This is the current mode: the catalogue is live, sales are not.
 * - `closed`  — the cart works but the checkout form is replaced by a
 *   "checkout is not open yet" notice.
 *
 * `live` (verified email → card payment with 3-D Secure → automatic
 * delivery) arrives with the backend phases. See docs/commerce-plan.md.
 */
export type CheckoutMode = 'enquiry' | 'closed';

export const COMMERCE = {
  /** ISO 4217. All catalogue prices are integer minor units of this. */
  currency: 'USD',

  checkoutMode: 'enquiry' as CheckoutMode,

  /** Where order requests are sent in `enquiry` mode. */
  ordersEmail: 'contact@nexttechnologygate.com',

  /** Prefix for client-generated order references, e.g. NTG-20261222-7F3K. */
  orderRefPrefix: 'NTG',

  /** Versioned so a future shape change can't read stale carts. */
  cartStorageKey: 'ntg.cart.v1',

  /** Upper bound for any single line, whatever the product allows. */
  maxLineQuantity: 10,

  /** Business days in which we confirm scope for service orders. */
  serviceResponseBusinessDays: 2,

  /** Cancellation window shown in the delivery & refunds summary. */
  refundWindowDays: 14,

  /** Email-verification links expire after this many hours. */
  verificationLinkTtlHours: 24,

  /** Digital download links: lifetime and downloads allowed per link. */
  downloadLinkTtlDays: 7,
  downloadLinkMaxUses: 5,
} as const;

/** BCP 47 tag used for number/currency formatting per site locale. */
export const NUMBER_LOCALE = {
  en: 'en-US',
  tr: 'tr-TR',
} as const;

/**
 * Countries offered at checkout. Kept short and explicit; extend as
 * markets open. ISO 3166-1 alpha-2 → display names come from
 * Intl.DisplayNames at build time, so no translation is needed here.
 */
export const CHECKOUT_COUNTRIES = [
  'US', 'GB', 'TR', 'CA', 'AU', 'IE', 'DE', 'FR', 'NL', 'ES', 'IT',
  'SE', 'NO', 'DK', 'FI', 'CH', 'AT', 'BE', 'PL', 'PT', 'AE', 'SA',
  'QA', 'AZ', 'PK', 'IN', 'SG', 'JP', 'NZ', 'ZA',
] as const;
