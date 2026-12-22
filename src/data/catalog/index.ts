// The product catalogue: the single source of truth for what is sold,
// read by pages at build time and by the order API at runtime.
//
// To add a product: append it to the relevant file in ./products, add an
// image prompt in src/data/image-prompts.ts, and run `pnpm build`.
// Validation below fails the build on any structural mistake.

import { CATEGORIES } from './categories.ts';
import { COURSES } from './products/courses.ts';
import { DIGITAL_PRODUCTS } from './products/digital.ts';
import { SERVICES } from './products/services.ts';
import { VIDEO_SERVICES } from './products/video.ts';
import { validateCatalog } from './validate.ts';
import type { ProductConfig } from './types.ts';

export { CATEGORIES };
export type * from './types.ts';

/** Every configured product, including hidden ones. */
export const ALL_PRODUCTS: ProductConfig[] = [
  ...COURSES,
  ...DIGITAL_PRODUCTS,
  ...SERVICES,
  ...VIDEO_SERVICES,
];

validateCatalog(CATEGORIES, ALL_PRODUCTS);
