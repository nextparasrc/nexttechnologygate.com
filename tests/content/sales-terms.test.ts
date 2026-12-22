// The Sales Terms are prose, so they can't read config. This test keeps
// the numbers in the prose and the numbers the code enforces in step.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMERCE } from '../../src/data/commerce';
import { CONSENTS } from '../../src/data/consents';

const read = (name: string) => readFileSync(new URL(`../../src/content/legal/${name}`, import.meta.url), 'utf8');

const EXPECTATIONS = {
  'sales-terms-en.md': [
    `**${COMMERCE.refundWindowDays}-day**`,
    `**${COMMERCE.downloadLinkTtlDays} days**`,
    `**${COMMERCE.downloadLinkMaxUses} downloads**`,
    `**${COMMERCE.serviceResponseBusinessDays} business days**`,
    `**${COMMERCE.verificationLinkTtlHours} hours**`,
    `(${COMMERCE.currency})`,
  ],
  'sales-terms-tr.md': [
    `**${COMMERCE.refundWindowDays} günlük**`,
    `**${COMMERCE.downloadLinkTtlDays} gün**`,
    `**${COMMERCE.downloadLinkMaxUses} indirme**`,
    `**${COMMERCE.serviceResponseBusinessDays} iş günü**`,
    `**${COMMERCE.verificationLinkTtlHours} saat**`,
    `(${COMMERCE.currency})`,
  ],
};

describe('sales terms', () => {
  for (const [file, phrases] of Object.entries(EXPECTATIONS)) {
    it(`${file} states the configured store rules`, () => {
      const text = read(file);
      for (const phrase of phrases) expect(text, `missing "${phrase}"`).toContain(phrase);
    });
  }

  it('consent wording matches the cancellation window', () => {
    const waiver = CONSENTS.find((c) => c.key === 'digitalWaiver')!.current.text;
    expect(waiver.en).toContain(`${COMMERCE.refundWindowDays}-day`);
    expect(waiver.tr).toContain(`${COMMERCE.refundWindowDays} günlük`);
  });
});
