import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { STARTER_TEMPLATES, findStarter, startersForReportType } from '../../src/templates/index.js';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined } from '../../src/adapters/docx/merge-docx.js';
import { findIncompleteRecords } from '../../src/core/summary/incomplete.js';
import { runSample } from '../helpers.js';

function docText(bytes: Uint8Array): string {
  return strFromU8(unzipSync(bytes)['word/document.xml']!)
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

describe('starter templates', () => {
  it('offers only starters that suit the identified report (FR-014b)', () => {
    expect(startersForReportType('advancement-item-purchase-order').map((t) => t.id)).toEqual([
      'purchase-order-award-card',
    ]);
    expect(startersForReportType('some-other-report')).toEqual([]);
  });

  it('offers nothing when the report was not identified (FR-014f)', () => {
    expect(startersForReportType(null)).toEqual([]);
  });

  it('every starter names a report type that exists and builds a real docx', () => {
    for (const starter of STARTER_TEMPLATES) {
      expect(starter.reportTypeIds.length).toBeGreaterThan(0);

      const entries = unzipSync(starter.build());
      expect(Object.keys(entries)).toContain('word/document.xml');
    }
  });

  it('resolves every placeholder against its report type, leaving none unmatched (FR-014c)', async () => {
    for (const starter of STARTER_TEMPLATES) {
      const inspection = await inspectTemplate(starter.build());
      expect(inspection.unmatchedPlaceholders).toEqual([]);
    }
  });

  it('is a record-block layout with an item list, so cards share a sheet', async () => {
    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());

    expect(inspection.layout).toBe('record-block');
    expect(inspection.hasItemListSection).toBe(true);
  });

  it('produces one card per scout listing every item (SC-010, SC-012)', async () => {
    const { members } = runSample();
    const chosen = members.slice(0, 4);

    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
    const text = docText(await mergeCombined(inspection, chosen));

    for (const member of chosen) {
      expect(text).toContain(`${member.firstName} ${member.lastName}`);
      expect(text).toContain(member.subgroup!);
      for (const item of member.items) expect(text).toContain(item.name);
    }

    expect(text).not.toContain('{');
    expect(text).not.toContain('undefined');
  });

  it('leaves no blank line between items, however many a scout earned (FR-013b)', async () => {
    const { members } = runSample();
    const chosen = members.slice(0, 8);

    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
    const xml = strFromU8(
      unzipSync(await mergeCombined(inspection, chosen))['word/document.xml']!,
    );

    const rows = [...xml.matchAll(/<w:tr>[\s\S]*?<\/w:tr>/g)].map((row) => row[0]);
    expect(rows).toHaveLength(chosen.length);

    for (const [index, row] of rows.entries()) {
      const itemCell = [...row.matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map((c) => c[0])[1]!;
      const paragraphs = [...itemCell.matchAll(/<w:p>[\s\S]*?<\/w:p>|<w:p\/>/g)].map((p) =>
        p[0].replace(/<[^>]+>/g, ''),
      );

      // Heading, one line per item, and the single closing-tag paragraph the layout forces.
      expect(paragraphs).toHaveLength(chosen[index]!.items.length + 2);
      expect(paragraphs.slice(0, -1).filter((t) => t === '')).toEqual([]);
    }
  });

  it('builds byte-identically every time (FR-011)', () => {
    const starter = findStarter('purchase-order-award-card')!;
    expect(Buffer.from(starter.build()).equals(Buffer.from(starter.build()))).toBe(true);
  });
});

describe('incomplete records (FR-018)', () => {
  it('reports nothing when every placeholder can be filled', () => {
    const { members } = runSample();
    expect(findIncompleteRecords(members, ['FirstName', 'LastName', 'Den'])).toEqual([]);
  });

  it('names the members whose placeholder would render blank', () => {
    const { members } = runSample();
    const incomplete = findIncompleteRecords(members, ['FirstName', 'Email']);

    expect(incomplete.length).toBe(members.length);
    expect(incomplete[0]?.missingFieldIds).toEqual(['email']);
  });

  it('carries no field values, only keys and field ids (FR-024)', () => {
    const { members } = runSample();
    const incomplete = findIncompleteRecords(members, ['Phone']);

    for (const record of incomplete) {
      expect(Object.keys(record).sort()).toEqual(['memberKey', 'missingFieldIds']);
    }
  });
});
