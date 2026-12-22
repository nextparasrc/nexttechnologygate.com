import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../../src/data/catalog/categories';
import { COURSES } from '../../src/data/catalog/products/courses';
import { validateCatalog } from '../../src/data/catalog/validate';
import { deliverablePath, missingDeliverables } from '../../src/server/orders/deliverables';
import { deliverablesDir } from '../helpers/server';

describe('deliverable files', () => {
  it('never resolves outside the deliverables directory', () => {
    expect(deliverablePath('/srv/files', 'a/b.pdf')).toBe('/srv/files/a/b.pdf');
    expect(deliverablePath('/srv/files', '../etc/passwd')).toBeNull();
    expect(deliverablePath('/srv/files', '/etc/passwd')).toBeNull();
    expect(deliverablePath('/srv/files', 'a/../../x')).toBeNull();
  });

  it('rejects unsafe paths in the catalogue config', () => {
    const bad = { ...COURSES[0]!, deliverables: [{ key: 'pdf', label: { en: 'x' }, file: '../secret.pdf' }] };
    expect(() => validateCatalog(CATEGORIES, [bad])).toThrow(/plain relative path/);
  });

  it('reports missing files and unconfigured products', () => {
    const dir = deliverablesDir(['ml-foundations/machine-learning-foundations.epub']);
    expect(missingDeliverables(dir, ['ml-foundations'])).toEqual(['ml-foundations/machine-learning-foundations.epub']);
    expect(missingDeliverables(dir, ['one-to-one-training'])).toEqual(['one-to-one-training: no deliverables configured']);
    expect(missingDeliverables(null, ['ml-foundations'])).toHaveLength(3);
  });
});
