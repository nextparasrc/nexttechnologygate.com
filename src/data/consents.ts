// Checkout consents. The checkout page renders these texts, the browser
// sends back only `key → version`, and the order API stores the matching
// text snapshot from this file. The server never trusts consent wording
// sent by a client, so the record always shows exactly what was on screen.
//
// RULE: never edit a published text in place. Change the wording, bump
// `version` (ISO date), and keep the old version in `history` so orders
// placed under it can still be resolved. A material change to a linked
// document (e.g. the Sales Terms) also needs a version bump here, since
// the version is what records which terms the customer accepted.
//
// Tokens {salesTerms} and {privacy} are rendered as links.

import type { Localized, ProductKind } from './catalog/index.ts';
import { COMMERCE } from './commerce.ts';
import { localisedPath, type Locale } from '../i18n/index.ts';

export type ConsentKey = 'terms' | 'digitalWaiver';

export interface ConsentText {
  version: string;
  text: Localized;
}

export interface ConsentConfig {
  key: ConsentKey;
  /** Required whenever the cart contains a product of one of these kinds. */
  requiredFor: ProductKind[];
  current: ConsentText;
  history: ConsentText[];
}

export const CONSENTS: ConsentConfig[] = [
  {
    key: 'terms',
    requiredFor: ['digital', 'service'],
    current: {
      version: '2026-12-22',
      text: {
        en: 'I have read and agree to the {salesTerms} and the {privacy}.',
        tr: '{salesTerms} ve {privacy} metinlerini okudum ve kabul ediyorum.',
      },
    },
    history: [],
  },
  {
    key: 'digitalWaiver',
    requiredFor: ['digital'],
    current: {
      version: '2026-12-22',
      text: {
        en: 'I request immediate delivery of the digital content in my order and acknowledge that I lose my 14-day right to cancel once delivery begins.',
        tr: 'Siparişimdeki dijital içeriğin hemen teslim edilmesini talep ediyorum ve teslimat başladığında 14 günlük cayma hakkımı kaybettiğimi kabul ediyorum.',
      },
    },
    history: [],
  },
];

/** Link labels substituted for the tokens, per locale. */
export const CONSENT_LINKS = {
  salesTerms: { path: '/sales-terms', label: { en: 'Sales Terms', tr: 'Satış Koşulları' } },
  privacy: { path: '/privacy', label: { en: 'Privacy Policy', tr: 'Gizlilik Politikası' } },
} as const;

type ConsentLinkKey = keyof typeof CONSENT_LINKS;
export type ConsentPart = { text: string } | { href: string; label: string };

/**
 * Splits consent text into plain text and links, for the given locale.
 * The single source for how tokens become links: the checkout renders
 * these parts, and the server stores consentPlainText() of the same parts.
 */
export function consentParts(text: string, locale: Locale): ConsentPart[] {
  return text
    .split(/(\{(?:salesTerms|privacy)\})/)
    .filter((part) => part !== '')
    .map((part) => {
      const key = part.match(/^\{(salesTerms|privacy)\}$/)?.[1] as ConsentLinkKey | undefined;
      if (!key) return { text: part };
      const link = CONSENT_LINKS[key];
      return { href: localisedPath(link.path, locale), label: link.label[locale] };
    });
}

/** The wording exactly as displayed, with each link's target in brackets. */
export function consentPlainText(text: string, locale: Locale): string {
  return consentParts(text, locale)
    .map((p) => ('href' in p ? `${p.label} [${p.href}]` : p.text))
    .join('');
}

/** Consents that apply to a cart containing the given product kinds. */
export function consentsFor(kinds: Iterable<ProductKind>): ConsentConfig[] {
  const present = new Set(kinds);
  return CONSENTS.filter((c) => c.requiredFor.some((k) => present.has(k)));
}

/** Resolves an accepted version to its text (current or historical). */
export function consentText(key: ConsentKey, version: string): ConsentText | undefined {
  const consent = CONSENTS.find((c) => c.key === key);
  if (!consent) return undefined;
  if (consent.current.version === version) return consent.current;
  return consent.history.find((h) => h.version === version);
}

// Consent wording is a literal legal snapshot, so it can't interpolate
// COMMERCE values. Instead, fail fast if the two drift apart.
{
  const waiver = CONSENTS.find((c) => c.key === 'digitalWaiver')!.current.text.en;
  if (!waiver.includes(`${COMMERCE.refundWindowDays}-day`)) {
    throw new Error(
      `digitalWaiver consent text does not mention the ${COMMERCE.refundWindowDays}-day cancellation window ` +
        'set in COMMERCE.refundWindowDays. Update the text and bump its version.',
    );
  }
}
