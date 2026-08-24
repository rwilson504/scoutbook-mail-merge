import { describe, expect, it } from 'vitest';
import { writeWorkbook } from '../../src/adapters/workbook/write-workbook.js';
import { defaultColumns } from '../../src/core/filter/columns.js';
import { runSample } from '../helpers.js';

async function bytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * FR-011 and SC-004. This fails at library defaults, because ZIP entry headers embed the
 * current time — a failure here is a real defect, not a flaky test.
 */
describe('determinism', () => {
  it('produces an identical record set on every run', () => {
    expect(JSON.stringify(runSample().members)).toBe(JSON.stringify(runSample().members));
  });

  it('produces a byte-identical workbook on every run', async () => {
    const first = runSample();
    const second = runSample();

    const a = await bytes(await writeWorkbook(first.members, defaultColumns(first.members)));
    const b = await bytes(await writeWorkbook(second.members, defaultColumns(second.members)));

    expect(a.length).toBe(b.length);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });
});
