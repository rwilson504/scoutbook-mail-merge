import { describe, expect, it } from 'vitest';
import { mergedOutputBase } from '../../src/core/summary/filenames.js';

describe('merged output filenames', () => {
  it('combines the report type and built-in template names (FR-001, FR-002)', () => {
    expect(mergedOutputBase('Advancement Item Purchase Order', 'Simple four-up')).toBe(
      'advancement-item-purchase-order-simple-four-up',
    );
  });

  it('removes the uploaded template extension and normalizes punctuation (FR-003, FR-006)', () => {
    expect(mergedOutputBase('Advancement Item Purchase Order', 'Pack 123 Awards.v2.docx')).toBe(
      'advancement-item-purchase-order-pack-123-awards-v2',
    );
  });

  it('removes unsafe filename characters and collapses separators (FR-006, FR-007)', () => {
    expect(mergedOutputBase('  Advancement / Items  ', 'Awards:* 2026?.docx')).toBe(
      'advancement-items-awards-2026',
    );
  });

  it('uses stable fallbacks for missing components (FR-008)', () => {
    expect(mergedOutputBase('', '')).toBe('report-template');
    expect(mergedOutputBase('Purchase Order', '.docx')).toBe('purchase-order-template');
  });

  it('normalizes accented display text to readable ASCII', () => {
    expect(mergedOutputBase('Résumé Report', 'Café Cards.docx')).toBe(
      'resume-report-cafe-cards',
    );
  });
});
