import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SUPPORTED_PDF_FEATURES } from '../../src/core/ooxml/layout/supported.js';

const LAYOUT_DIR = fileURLToPath(new URL('../../src/core/ooxml/layout/', import.meta.url));

/** Every layout source except the published list itself, which would trivially match. */
const layoutSource = readdirSync(LAYOUT_DIR)
  .filter((name) => name.endsWith('.ts') && name !== 'supported.ts')
  .map((name) => readFileSync(LAYOUT_DIR + name, 'utf8'))
  .join('\n');

const all = SUPPORTED_PDF_FEATURES.flatMap((group) => group.features);

describe('the published list of supported PDF features (T131, FR-016a)', () => {
  it('names something in every area', () => {
    expect(SUPPORTED_PDF_FEATURES.length).toBeGreaterThan(0);
    for (const group of SUPPORTED_PDF_FEATURES) {
      expect(group.features.length, group.area).toBeGreaterThan(0);
    }
  });

  it('lists each element once', () => {
    const elements = all.map((feature) => feature.element);

    expect(elements).toEqual([...new Set(elements)]);
  });

  it('claims only what the layout parser actually reads', () => {
    // The guard that matters: drop support for a feature and this list stops being a promise.
    const unread = all.filter((feature) => !layoutSource.includes(`'${feature.element}'`));

    expect(unread.map((feature) => feature.element)).toEqual([]);
  });
});
