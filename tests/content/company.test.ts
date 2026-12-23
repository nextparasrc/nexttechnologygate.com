// The statutory details (company number, registered office) are config
// in src/data/company.ts. These tests keep the /company page and the rest
// of the source in step with that config.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { STATUTORY_DETAILS_PUBLISHED } from '../../src/data/company';

const root = fileURLToPath(new URL('../../', import.meta.url));
const REGISTRY_HOST = 'company-information.service.gov.uk';

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : [path];
  });
}

describe('company details', () => {
  for (const page of ['src/pages/company.astro', 'src/pages/tr/company.astro']) {
    it(`${page} is published only with the statutory details`, () => {
      expect(existsSync(join(root, page))).toBe(STATUTORY_DETAILS_PUBLISHED);
    });
  }

  it('the company register is linked only from config or unpublished pages', () => {
    const offenders = sourceFiles(join(root, 'src'))
      .filter((path) => !path.endsWith(join('data', 'company.ts')))
      .filter((path) => !/[\\/]_[^\\/]+\.astro$/.test(path))
      .filter((path) => readFileSync(path, 'utf8').includes(REGISTRY_HOST));
    expect(offenders).toEqual([]);
  });
});
