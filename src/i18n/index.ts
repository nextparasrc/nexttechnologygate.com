// Shared UI strings used across chrome (nav, footer, common labels).
// Page-level prose lives inside each .astro file — this file is only
// for repeated bits of UI so we don't have to touch five pages to
// change one button label.

import { STATUTORY_DETAILS_PUBLISHED } from '../data/company.ts';

export const LOCALES = ['en', 'tr'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/**
 * Given an incoming URL pathname, returns which locale it is served
 * in. Uses the same convention as astro.config.mjs (EN at /, TR at
 * /tr/). Falls back to the default locale on any unrecognized shape.
 */
export function localeFromPath(pathname: string): Locale {
  if (pathname === '/tr' || pathname.startsWith('/tr/')) return 'tr';
  return 'en';
}

/**
 * Localises a path by adding or removing the /tr/ prefix. Used by the
 * language toggle to jump to the equivalent page in the other locale
 * (or the closest thing if the equivalent doesn't exist).
 */
export function localisedPath(pathname: string, locale: Locale): string {
  const stripped = pathname.replace(/^\/tr(?=\/|$)/, '') || '/';
  if (locale === 'tr') {
    return stripped === '/' ? '/tr/' : `/tr${stripped}`;
  }
  return stripped;
}

/**
 * Set of pathnames (without locale prefix) that have a translated
 * counterpart. If a URL isn't in this set for a given locale, the
 * language toggle sends the user to the homepage in that locale
 * instead of a 404. Update as new TR pages ship.
 */
// /company is unpublished while the statutory details are withheld.
const COMPANY_PATHS = STATUTORY_DETAILS_PUBLISHED ? ['/company'] : [];

const TRANSLATED_PATHS: Record<Locale, Set<string>> = {
  en: new Set(['/', '/about', ...COMPANY_PATHS, '/contact', '/privacy', '/terms', '/cookies', '/products', '/cart', '/checkout', '/checkout/confirm', '/checkout/complete', '/download', '/sales-terms']),
  tr: new Set(['/', '/about', ...COMPANY_PATHS, '/contact', '/privacy', '/terms', '/products', '/cart', '/checkout', '/checkout/confirm', '/checkout/complete', '/download', '/sales-terms']),
};

/**
 * Path prefixes whose every page exists in both locales (product pages
 * are generated for EN and TR from the same catalogue).
 */
const TRANSLATED_PREFIXES: Record<Locale, string[]> = {
  en: ['/products/'],
  tr: ['/products/'],
};

/**
 * Where the language toggle should point on the current page. If the
 * requested locale has no translation for the current path, it
 * degrades to that locale's homepage rather than 404-ing.
 */
export function alternateHref(pathname: string, targetLocale: Locale): string {
  const stripped = pathname.replace(/^\/tr(?=\/|$)/, '') || '/';
  const stripNoTrail = stripped.length > 1 ? stripped.replace(/\/$/, '') : stripped;
  if (
    TRANSLATED_PATHS[targetLocale].has(stripNoTrail) ||
    TRANSLATED_PREFIXES[targetLocale].some((prefix) => stripNoTrail.startsWith(prefix))
  ) {
    return localisedPath(pathname, targetLocale);
  }
  return targetLocale === 'tr' ? '/tr/' : '/';
}

// -----------------------------------------------------------------
// String catalogue
// -----------------------------------------------------------------

interface Strings {
  htmlLang: string;
  ogLocale: string;
  nav: {
    products: string;
    about: string;
    company: string;
    contact: string;
    cta: string;
    languageToggleLabel: string;
    languageToggleAria: string;
  };
  footer: {
    tagline: string;
    site: string;
    product: string;
    legal: string;
    records: string;
    aboutLink: string;
    companyLink: string;
    contactLink: string;
    privacyLink: string;
    termsLink: string;
    cookiesLink: string;
    companiesHouseLink: string;
    rightsReserved: string;
    langLabel: string;
  };
  common: {
    comingIosAndroid: string;
    ukTechCompany: string;
    registeredIn: string;
    companyNo: string;
    verifyCompaniesHouse: string;
    backToHome: string;
  };
}

export const STRINGS: Record<Locale, Strings> = {
  en: {
    htmlLang: 'en',
    ogLocale: 'en_GB',
    nav: {
      products: 'Products & Services',
      about: 'About',
      company: 'Company',
      contact: 'Contact',
      cta: 'Browse products',
      languageToggleLabel: 'Türkçe',
      languageToggleAria: 'Sayfayı Türkçe görüntüle',
    },
    footer: {
      tagline: 'Mobile applications and AI-powered digital products.',
      site: 'Site',
      product: 'Product',
      legal: 'Legal',
      records: 'Records',
      aboutLink: 'About',
      companyLink: 'Company Details',
      contactLink: 'Contact',
      privacyLink: 'Privacy',
      termsLink: 'Terms',
      cookiesLink: 'Cookies',
      companiesHouseLink: 'Companies House ↗',
      rightsReserved: 'All rights reserved.',
      langLabel: '— Türkçe',
    },
    common: {
      comingIosAndroid: 'Coming to iOS and Android',
      ukTechCompany: 'A UK Technology Company',
      registeredIn: 'Registered in England and Wales',
      companyNo: 'Company No.',
      verifyCompaniesHouse: 'Verify on Companies House',
      backToHome: '← Back',
    },
  },
  tr: {
    htmlLang: 'tr',
    ogLocale: 'tr_TR',
    nav: {
      products: 'Ürünler ve Hizmetler',
      about: 'Hakkımızda',
      company: 'Şirket',
      contact: 'İletişim',
      cta: 'Ürünlere göz at',
      languageToggleLabel: 'English',
      languageToggleAria: 'View the page in English',
    },
    footer: {
      tagline: 'Mobil uygulamalar ve AI destekli dijital ürünler.',
      site: 'Site',
      product: 'Ürün',
      legal: 'Yasal',
      records: 'Kayıtlar',
      aboutLink: 'Hakkımızda',
      companyLink: 'Şirket Bilgileri',
      contactLink: 'İletişim',
      privacyLink: 'Gizlilik',
      termsLink: 'Koşullar',
      cookiesLink: 'Çerezler',
      companiesHouseLink: 'Companies House ↗',
      rightsReserved: 'Tüm hakları saklıdır.',
      langLabel: '— English',
    },
    common: {
      comingIosAndroid: 'iOS ve Android’de yakında',
      ukTechCompany: 'Birleşik Krallık teknoloji şirketi',
      registeredIn: 'İngiltere ve Galler’de kayıtlı',
      companyNo: 'Şirket No.',
      verifyCompaniesHouse: 'Companies House’de doğrulayın',
      backToHome: '← Geri',
    },
  },
};
