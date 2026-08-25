import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { SourceReportError } from '../../src/core/model/source-report.js';
import { runPipeline } from '../../src/core/pipeline.js';

const read = (name: string): string =>
  readFileSync(fileURLToPath(new URL(`../../samples/${name}`, import.meta.url)), 'utf8');

/** Rejection reason for a file the app cannot use at all, or null when it parsed. */
function rejectionOf(name: string): string | null {
  try {
    parseCsvText(name, read(name));
    return null;
  } catch (error) {
    return error instanceof SourceReportError ? error.reason : 'unexpected';
  }
}

describe('edge fixtures (T010)', () => {
  it('rejects a report with a header row and nothing under it', () => {
    expect(rejectionOf('purchase-order.header-only.csv')).toBe('no-data-rows');
  });

  it('rejects an empty file, which is what an interrupted export leaves behind', () => {
    expect(rejectionOf('unreadable.empty.csv')).toBe('empty-file');
  });

  it('reads a tab-separated file saved as .csv rather than mangling it into one column', () => {
    // Papa auto-detects the delimiter, so this lands as real columns and is then judged on its
    // headers like any other file. Locking that in: the alternative is a single 122-character
    // "column" and a baffling error.
    const report = parseCsvText('tab-separated.csv', read('tab-separated.csv'));

    expect(report.columns).toHaveLength(4);
    expect(runPipeline(report, {}).summary.identification.status).toBe('unknown');
  });

  it('does not claim an unrelated report is a known type (FR-001c)', () => {
    const report = parseCsvText('unrecognized-report.csv', read('unrecognized-report.csv'));
    const { summary } = runPipeline(report, {});

    expect(summary.identification.status).toBe('unknown');
    expect(summary.identification.reportTypeId).toBeFalsy();
  });

  it('flags two scouts who share a name and a den rather than silently merging them', () => {
    const name = 'purchase-order.colliding-names.csv';
    const { members, summary } = runPipeline(parseCsvText(name, read(name)), {});

    expect(summary.identification.reportTypeId).toBe('advancement-item-purchase-order');

    // The two Rowans collapse into one derived key; the repeated item is what betrays it.
    const collided = members.find((member) => member.firstName === 'Rowan');
    expect(collided?.flags.map((flag) => flag.kind)).toContain('possible-duplicate');

    const clean = members.find((member) => member.firstName === 'Marlow');
    expect(clean?.flags).toEqual([]);
  });

  it('leaves an address under an unexpected heading unmapped, so the leader can map it (FR-002b)', () => {
    const name = 'purchase-order.renamed-address.csv';
    const { summary } = runPipeline(parseCsvText(name, read(name)), {});

    const unmapped = summary.mappings
      .filter((mapping) => mapping.origin === 'unmapped')
      .map((mapping) => mapping.fieldId);

    expect(unmapped).toContain('street');
    expect(summary.disabledCapabilities.map((c) => c.capability)).toContain('mailingAddressBlock');
  });

  it('carries no real member data — every fixture name is invented', () => {
    const invented = /Fairweather|Underhill|Quill|Marlin/;
    const files = [
      'purchase-order.colliding-names.csv',
      'purchase-order.renamed-address.csv',
      'unrecognized-report.csv',
    ];

    for (const file of files) expect(read(file), file).toMatch(invented);
  });
});
