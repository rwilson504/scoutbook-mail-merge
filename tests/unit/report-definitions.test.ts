import { describe, expect, it } from 'vitest';
import { REPORT_TYPES } from '../../src/core/reports/index.js';
import { FIELD_IDS } from '../../src/core/model/fields.js';

describe('shipped report type definitions', () => {
  it('have unique ids', () => {
    const ids = REPORT_TYPES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('declare a non-empty signature', () => {
    for (const type of REPORT_TYPES) expect(type.signature.length).toBeGreaterThan(0);
  });

  it('provide a member key when rows are one per item', () => {
    for (const type of REPORT_TYPES) {
      if (type.grain !== 'item') continue;
      expect(type.fieldMap.memberKey ?? type.derived?.memberKey).toBeDefined();
    }
  });

  it('only reference known field ids', () => {
    for (const type of REPORT_TYPES) {
      for (const fieldId of Object.keys(type.fieldMap)) expect(FIELD_IDS).toContain(fieldId);
      for (const fieldId of Object.keys(type.derived ?? {})) expect(FIELD_IDS).toContain(fieldId);
    }
  });

  it('derive only from fields the definition actually maps', () => {
    for (const type of REPORT_TYPES) {
      for (const rule of Object.values(type.derived ?? {})) {
        for (const source of rule.from) expect(type.fieldMap[source]).toBeDefined();
      }
    }
  });

  it('contain no executable logic', () => {
    for (const type of REPORT_TYPES) {
      const serialized = JSON.stringify(type);
      expect(serialized).toBeTruthy();
      expect(JSON.parse(serialized)).toEqual(type);
    }
  });
});
