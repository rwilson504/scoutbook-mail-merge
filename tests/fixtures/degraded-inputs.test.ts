import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { SourceReportError } from '../../src/core/model/source-report.js';
import { runPipeline } from '../../src/core/pipeline.js';

describe('degraded inputs', () => {
  it('refuses an empty file', () => {
    expect(() => parseCsvText('empty.csv', '')).toThrow(SourceReportError);
  });

  it('refuses a header-only file with no members', () => {
    expect(() => parseCsvText('headers.csv', 'First Name,Last Name\n')).toThrowError(
      expect.objectContaining({ reason: 'no-data-rows' }),
    );
  });

  it('reports an unrecognized report and blocks nothing silently (FR-001c)', () => {
    const report = parseCsvText('mystery.csv', 'Alpha,Beta\nx,y\n');
    const { summary } = runPipeline(report);

    expect(summary.identification.status).toBe('unknown');
    expect(summary.identification.unplaceableColumns).toEqual(['Alpha', 'Beta']);
  });

  it('recovers an unrecognized report through manual mapping (FR-002b)', () => {
    const report = parseCsvText('mystery.csv', 'Given,Family,Award\njane,doe,Bobcat\n');
    const { members } = runPipeline(report, {
      manualMapping: { firstName: 'Given', lastName: 'Family', itemName: 'Award' },
    });

    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({ firstName: 'Jane', lastName: 'Doe' });
  });

  it('continues with the rest of the report when an optional column is missing (FR-002c)', () => {
    const report = parseCsvText(
      'noden.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\njane,doe,,,1,Bobcat\n',
    );
    const { members, summary } = runPipeline(report);

    expect(members).toHaveLength(1);
    expect(members[0]?.subgroup).toBeNull();
    expect(summary.rejectedRows).toHaveLength(0);
  });

  it('survives quoted fields containing commas', () => {
    const report = parseCsvText(
      'quoted.csv',
      'First Name,Last Name,Den Type,Den Number,SKU,Item Name\n"jane","doe, jr",Wolf,3,1,"Bobcat, Level 1"\n',
    );
    const { members } = runPipeline(report);
    expect(members[0]?.items[0]?.name).toBe('Bobcat, Level 1');
  });

  it('strips a UTF-8 BOM from the first header', () => {
    const report = parseCsvText(
      'bom.csv',
      '\uFEFFFirst Name,Last Name,Den Type,Den Number,SKU,Item Name\njane,doe,Wolf,3,1,Bobcat\n',
    );
    expect(report.columns[0]).toBe('First Name');
  });
});
