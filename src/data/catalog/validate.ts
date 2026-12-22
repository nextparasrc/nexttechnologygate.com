import { COMMERCE } from '../commerce.ts';
import type { CategoryConfig, ProductConfig } from './types.ts';

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Structural checks the type system can't express. Throws with every
 * problem listed, so a bad edit fails the build (and the server boot)
 * instead of shipping a broken product page or an unpriceable cart line.
 */
export function validateCatalog(categories: CategoryConfig[], products: ProductConfig[]): void {
  const errors: string[] = [];
  const categoryIds = new Set<string>();
  const kindByCategory = new Map(categories.map((c) => [c.id, c.kind]));

  for (const category of categories) {
    if (categoryIds.has(category.id)) errors.push(`Duplicate category id "${category.id}"`);
    categoryIds.add(category.id);
  }

  const ids = new Set<string>();
  const slugs = new Set<string>();

  for (const product of products) {
    const at = `Product "${product.id}"`;

    if (!ID_PATTERN.test(product.id)) errors.push(`${at}: id must be lowercase kebab-case`);
    if (!ID_PATTERN.test(product.slug)) errors.push(`${at}: slug "${product.slug}" must be lowercase kebab-case`);
    if (ids.has(product.id)) errors.push(`${at}: duplicate id`);
    if (slugs.has(product.slug)) errors.push(`${at}: duplicate slug "${product.slug}"`);
    ids.add(product.id);
    slugs.add(product.slug);

    if (!categoryIds.has(product.category)) errors.push(`${at}: unknown category "${product.category}"`);
    if (!product.title.en.trim()) errors.push(`${at}: missing English title`);
    if (!product.subtitle.en.trim()) errors.push(`${at}: missing English subtitle`);
    if (!product.coverLabel.en.trim()) errors.push(`${at}: missing English cover label`);
    if (product.highlights.en.length === 0) errors.push(`${at}: needs at least one highlight`);
    if (product.description.en.length === 0) errors.push(`${at}: needs a description`);

    if (product.options.length === 0) errors.push(`${at}: needs at least one option`);
    const optionIds = new Set<string>();
    for (const option of product.options) {
      if (!ID_PATTERN.test(option.id)) errors.push(`${at}: option id "${option.id}" must be lowercase kebab-case`);
      if (optionIds.has(option.id)) errors.push(`${at}: duplicate option id "${option.id}"`);
      optionIds.add(option.id);
      if (!Number.isSafeInteger(option.price) || option.price <= 0) {
        errors.push(`${at}: option "${option.id}" price must be a positive integer (minor units)`);
      }
    }

    if (product.maxQuantity !== undefined) {
      const max = product.maxQuantity;
      if (!Number.isInteger(max) || max < 1 || max > COMMERCE.maxLineQuantity) {
        errors.push(`${at}: maxQuantity must be an integer from 1 to ${COMMERCE.maxLineQuantity}`);
      }
      if (kindByCategory.get(product.category) === 'digital' && max !== 1) {
        errors.push(`${at}: digital products are always limited to 1 per order`);
      }
    }

    for (const module of product.curriculum ?? []) {
      if (!Number.isInteger(module.lessons) || module.lessons <= 0) {
        errors.push(`${at}: curriculum module "${module.title.en}" needs a positive lesson count`);
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid product catalogue:\n  - ${errors.join('\n  - ')}`);
  }
}
