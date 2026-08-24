import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { resolveMapping, hasRequiredIdentity } from '../../src/core/mapping/resolve-mapping.js';
import { purchaseOrder } from '../../src/core/reports/definitions/purchase-order.js';
import { loadSampleReport } from '../helpers.js';

describe('mapping and capability gating', () => {
  it('maps the Purchase Order columns automatically', () => {
    const mapping = resolveMapping(loadSampleReport(), purchaseOrder);
    expect(mapping.byField.firstName).toBe('First Name');
    expect(mapping.byField.itemSku).toBe('SKU');
  });

  it('marks composed fields as derived rather than unmapped', () => {
    const mapping = resolveMapping(loadSampleReport(), purchaseOrder);
    const subgroup = mapping.mappings.find((m) => m.fieldId === 'subgroup');
    expect(subgroup?.origin).toBe('derived');
  });

  it('disables only the capabilities whose columns are absent (FR-002c)', () => {
    const mapping = resolveMapping(loadSampleReport(), purchaseOrder);
    const disabled = mapping.disabledCapabilities.map((c) => c.capability);

    expect(disabled).toContain('mailingAddressBlock');
    expect(disabled).toContain('memberTypeFilter');
    expect(disabled).not.toContain('itemList');
    expect(disabled).not.toContain('subgroupFilter');
  });

  it('accepts a manual mapping for an unrecognized column (FR-002b)', () => {
    const report = parseCsvText('odd.csv', 'Given,Family,Award\njane,doe,Bobcat\n');
    const mapping = resolveMapping(report, null, { firstName: 'Given', lastName: 'Family', itemName: 'Award' });

    expect(mapping.byField.firstName).toBe('Given');
    expect(mapping.mappings.find((m) => m.fieldId === 'itemName')?.origin).toBe('manual');
    expect(hasRequiredIdentity(mapping)).toBe(true);
  });

  it('treats a member name as the only universally required mapping (FR-002a)', () => {
    const report = parseCsvText('odd.csv', 'Given,Award\njane,Bobcat\n');
    expect(hasRequiredIdentity(resolveMapping(report, null))).toBe(false);
    expect(hasRequiredIdentity(resolveMapping(report, null, { firstName: 'Given' }))).toBe(true);
  });
});
