// Count label templates. Kept separate from the string catalogues so
// browser scripts can import it without bundling every UI string.

/** Count label template; `{n}` is replaced with the number. */
export interface Plural {
  one: string;
  other: string;
}

/** Picks and fills a plural template. */
export function plural(template: Plural, n: number): string {
  return (n === 1 ? template.one : template.other).replace('{n}', String(n));
}
