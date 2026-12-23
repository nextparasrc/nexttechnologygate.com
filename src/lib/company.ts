// Display helpers for the statutory details in src/data/company.ts.
import { COMPANY, type PostalAddress } from '../data/company.ts';
import { STRINGS, type Locale } from '../i18n/index.ts';

/** "Registered in England and Wales · Company No. …", or null when withheld. */
export function registrationLine(locale: Locale): string | null {
  if (!COMPANY.registration) return null;
  const c = STRINGS[locale].common;
  return `${c.registeredIn} · ${c.companyNo} ${COMPANY.registration.number}`;
}

/** The address as printed on post, one entry per line. */
export function addressLines(address: PostalAddress): string[] {
  return [...address.lines, `${address.locality} ${address.postalCode}`, address.country];
}
