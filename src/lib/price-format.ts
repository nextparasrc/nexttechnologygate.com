// The single price formatter used at build time and in the browser, so
// a price always renders identically wherever it appears.
// Whole amounts drop their decimals ($1,900 not $1,900.00); others keep them ($49.99).

export function createMinorUnitFormatter(
  numberLocale: string,
  currency: string,
  minorPerMajor: number,
): (minor: number) => string {
  const withDecimals = new Intl.NumberFormat(numberLocale, { style: 'currency', currency });
  const whole = new Intl.NumberFormat(numberLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  return (minor) => (minor % minorPerMajor === 0 ? whole : withDecimals).format(minor / minorPerMajor);
}
