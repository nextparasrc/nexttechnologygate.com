// Resolves generated images on disk and assembles full image prompts.
//
// Build-time only: use from prerendered pages and CLI scripts. Paths are
// resolved against the project root's /public, which doesn't exist next to
// the production server bundle, so don't call this from server-rendered
// (`prerender = false`) routes. Never import from client-side scripts.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_PRODUCTS, CATEGORIES } from '../data/catalog/index.ts';
import type { ProductConfig } from '../data/catalog/index.ts';
import {
  IMAGE_EXTENSIONS,
  IMAGE_SLOTS,
  NEGATIVE,
  PAGE_IMAGES,
  PRODUCT_IMAGES,
  STYLE,
  TONE_ACCENT,
  type ImageBrief,
  type ImageSlot,
} from '../data/image-prompts.ts';

// Astro (dev + build) and the CLI scripts all run from the project root.
const PUBLIC_DIR = join(process.cwd(), 'public');

/**
 * Looks for `<slot dir>/<name>.<ext>` under /public, trying each accepted
 * extension in order. Returns the public URL, or null if no file exists yet.
 */
export function findImage(slot: ImageSlot, name: string): string | null {
  const { dir } = IMAGE_SLOTS[slot];
  for (const ext of IMAGE_EXTENSIONS) {
    const relative = `${dir}/${name}.${ext}`;
    if (existsSync(join(PUBLIC_DIR, relative))) return `/${relative}`;
  }
  return null;
}

/** The product's generated cover image, or null to use the SVG fallback. */
export function productImage(product: ProductConfig): string | null {
  return findImage('product', product.id);
}

export interface AssembledBrief {
  /** Product id or page image name. */
  key: string;
  slot: ImageSlot;
  /** Human label, e.g. the product title. */
  label: string;
  /** Where the image is used. */
  usedOn: string;
  /** Hidden products are briefed ahead of launch. */
  hidden: boolean;
  /** Path to save at, relative to the project root, without extension. */
  saveAs: string;
  width: number;
  height: number;
  aspect: string;
  prompt: string;
  negative: string;
  /** Public URL of the existing file, or null if not created yet. */
  existing: string | null;
}

function assemble(
  key: string,
  slot: ImageSlot,
  brief: ImageBrief,
  accent: string,
  meta: Pick<AssembledBrief, 'label' | 'usedOn' | 'hidden'>,
): AssembledBrief {
  const size = IMAGE_SLOTS[slot];
  return {
    key,
    slot,
    ...meta,
    saveAs: `public/${size.dir}/${key}`,
    width: size.width,
    height: size.height,
    aspect: size.aspect,
    prompt: `${brief.subject} ${accent} ${STYLE}`,
    negative: brief.negative ? `${brief.negative}, ${NEGATIVE}` : NEGATIVE,
    existing: findImage(slot, key),
  };
}

/** Every image brief: products (active first, then hidden), then page images. */
export function imageBriefs(): AssembledBrief[] {
  const toneByCategory = new Map(CATEGORIES.map((c) => [c.id, c.tone]));

  const products = [...ALL_PRODUCTS]
    .sort((a, b) => Number(a.status === 'hidden') - Number(b.status === 'hidden'))
    .flatMap((product) => {
      const brief = PRODUCT_IMAGES[product.id];
      if (!brief) return [];
      const tone = toneByCategory.get(product.category) ?? 'blue';
      return [
        assemble(product.id, 'product', brief, TONE_ACCENT[tone], {
          label: product.title.en,
          usedOn: `/products/${product.slug} + product cards`,
          hidden: product.status === 'hidden',
        }),
      ];
    });

  const pages = Object.entries(PAGE_IMAGES).map(([key, brief]) =>
    assemble(key, 'page', brief, TONE_ACCENT[brief.tone], {
      label: key,
      usedOn: brief.usedOn,
      hidden: false,
    }),
  );

  return [...products, ...pages];
}

/**
 * Consistency check between the catalogue and the briefs:
 * - `missingBriefs`: products without a prompt (would ship without an image brief)
 * - `orphanBriefs`: prompts for product ids that no longer exist (stale entries)
 */
export function auditImageBriefs(): { missingBriefs: string[]; orphanBriefs: string[] } {
  const productIds = new Set(ALL_PRODUCTS.map((p) => p.id));
  return {
    missingBriefs: ALL_PRODUCTS.filter((p) => !PRODUCT_IMAGES[p.id]).map((p) => p.id),
    orphanBriefs: Object.keys(PRODUCT_IMAGES).filter((id) => !productIds.has(id)),
  };
}
