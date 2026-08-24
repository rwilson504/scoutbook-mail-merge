import { describe, expect, it } from 'vitest';
import { buildSheetRows, writeWorkbook } from '../../src/adapters/workbook/write-workbook.js';
import { defaultColumns, describeItem } from '../../src/core/filter/columns.js';
import { runSample } from '../helpers.js';

describe('workbook output', () => {
  it('emits one header row and one row per member', () => {
    const { members, summary } = runSample();
    const rows = buildSheetRows(members, defaultColumns(members));

    expect(rows).toHaveLength(summary.memberCount + 1);
    expect(rows[0]).toContain('First Name');
  });

  it('offers only columns the loaded report can fill', () => {
    const { members } = runSample();
    const headers = defaultColumns(members).map((c) => c.header);

    expect(headers).toContain('Den');
    expect(headers).toContain('Items Earned');
    // The Purchase Order has no address, email, phone, or youth/adult marker.
    expect(headers).not.toContain('Mailing Address');
    expect(headers).not.toContain('Member Type');
  });

  it('shows a multiplier only when quantity exceeds one (FR-005d)', () => {
    expect(describeItem({ name: 'Bobcat', quantity: 1 } as never)).toBe('Bobcat');
    expect(describeItem({ name: 'Bobcat', quantity: 2 } as never)).toBe('2 × Bobcat');
  });

  it('includes every member exactly once (SC-002)', () => {
    const { members } = runSample();
    const rows = buildSheetRows(members, defaultColumns(members)).slice(1);
    const names = rows.map((r) => `${r[0]} ${r[1]}`);

    expect(new Set(names).size).toBe(names.length);
  });

  it('produces a readable workbook', async () => {
    const { members } = runSample();
    const blob = await writeWorkbook(members, defaultColumns(members));

    expect(blob.size).toBeGreaterThan(0);
    const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    expect(Array.from(header)).toEqual([0x50, 0x4b]); // PK — a zip container
  });
});
