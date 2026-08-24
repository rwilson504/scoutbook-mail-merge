import { describe, expect, it } from 'vitest';
import { identifyReport, overrideReportType, describeExpectedColumns } from '../../src/core/reports/identify.js';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { loadSampleReport } from '../helpers.js';

describe('report identification', () => {
  it('recognizes the Advancement Item Purchase Order', () => {
    const identification = identifyReport(loadSampleReport());
    expect(identification.status).toBe('identified');
    expect(identification.reportTypeId).toBe('advancement-item-purchase-order');
  });

  it('reports an unrecognized file as unknown rather than guessing', () => {
    const report = parseCsvText('mystery.csv', 'Alpha,Beta\n1,2\n');
    expect(identifyReport(report).status).toBe('unknown');
  });

  it('names expected and unplaceable columns so the error is actionable (FR-001c)', () => {
    const report = parseCsvText('mystery.csv', 'Alpha,Beta\n1,2\n');
    const identification = identifyReport(report);
    const described = describeExpectedColumns(report);

    expect(identification.unplaceableColumns).toEqual(['Alpha', 'Beta']);
    expect(described.expectedColumnsByType[0]?.missing).toContain('First Name');
  });

  it('honours a leader override', () => {
    const report = loadSampleReport();
    const identification = overrideReportType(report, 'advancement-item-purchase-order');
    expect(identification).toMatchObject({
      status: 'identified',
      reportTypeId: 'advancement-item-purchase-order',
      wasOverridden: true,
    });
  });

  it('matches headers regardless of casing and spacing', () => {
    const report = parseCsvText(
      'odd.csv',
      'first name,LAST_NAME,Den Type,den number,SKU,Item Name\njane,doe,Wolf,3,1,Bobcat\n',
    );
    expect(identifyReport(report).status).toBe('identified');
  });
});
