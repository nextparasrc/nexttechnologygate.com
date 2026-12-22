import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../../src/data/catalog/categories';
import { COURSES } from '../../src/data/catalog/products/courses';
import { validateCatalog } from '../../src/data/catalog/validate';
import {
  activeProducts,
  decimalAmount,
  fallbackLang,
  formatPrice,
  getProductById,
  getProductBySlug,
  maxQuantity,
  text,
  visibleCategories,
} from '../../src/lib/catalog';
import { createMinorUnitFormatter } from '../../src/lib/price-format';
import { auditImageBriefs } from '../../src/lib/images';
import { COMMERCE } from '../../src/data/commerce';

describe('catalogue', () => {
  it('passes validation as configured, with video production hidden', () => {
    expect(activeProducts()).toHaveLength(15);
    expect(getProductById('custom-video-production')).toBeUndefined();
    expect(getProductBySlug('custom-video-production')).toBeUndefined();
    expect(visibleCategories().map((c) => c.id)).toEqual(['courses', 'digital', 'training', 'software', 'content']);
  });

  it('reports every structural problem at once', () => {
    const bad = {
      ...COURSES[0]!,
      slug: 'Bad Slug',
      category: 'nope' as never,
      options: [
        { id: 'a', label: { en: 'x' }, price: 49.99 },
        { id: 'a', label: { en: 'y' }, price: 0 },
      ],
    };
    expect(() => validateCatalog(CATEGORIES, [COURSES[0]!, bad])).toThrowError(
      /slug "Bad Slug"[\s\S]*duplicate id[\s\S]*unknown category[\s\S]*positive integer[\s\S]*duplicate option id/,
    );
  });

  it('enforces quantity limits', () => {
    expect(maxQuantity(getProductById('ml-foundations')!)).toBe(1);
    expect(maxQuantity(getProductById('mobile-app-development')!)).toBe(1);
    expect(maxQuantity(getProductById('one-to-one-training')!)).toBe(10);
    expect(() => validateCatalog(CATEGORIES, [{ ...COURSES[0]!, maxQuantity: 3 }])).toThrow(/digital products are always limited to 1/);
  });

  it('formats prices identically everywhere', () => {
    const format = createMinorUnitFormatter('en-US', 'USD', 100);
    expect(format(4999)).toBe('$49.99');
    expect(format(190000)).toBe('$1,900');
    expect(formatPrice(1800000, 'en')).toBe('$18,000');
    expect(decimalAmount(4999)).toBe('49.99');
  });

  it('falls back to English and marks the fallback language', () => {
    expect(text({ en: 'x' }, 'tr')).toBe('x');
    expect(text({ en: 'x', tr: 'y' }, 'tr')).toBe('y');
    expect(fallbackLang({ en: 'x' }, 'tr')).toBe('en');
    expect(fallbackLang({ en: 'x', tr: 'y' }, 'tr')).toBeUndefined();
    expect(fallbackLang({ en: 'x' }, 'en')).toBeUndefined();
  });

  it('has an image brief for every product and no stale briefs', () => {
    expect(auditImageBriefs()).toEqual({ missingBriefs: [], orphanBriefs: [] });
  });

  it('keeps store rules within what the payment provider accepts', () => {
    // Stripe Checkout sessions must expire between 30 minutes and 24 hours.
    expect(COMMERCE.paymentSessionTtlMinutes).toBeGreaterThanOrEqual(30);
    expect(COMMERCE.paymentSessionTtlMinutes).toBeLessThanOrEqual(24 * 60);
    // An unpaid order must outlive its payment page.
    expect(COMMERCE.unpaidOrderTtlHours * 60).toBeGreaterThan(COMMERCE.paymentSessionTtlMinutes);
  });
});
