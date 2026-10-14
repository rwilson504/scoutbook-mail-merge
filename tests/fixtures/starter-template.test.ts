import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { docxToPdf } from '../../src/adapters/pdf/docx-to-pdf.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import { strFromU8, unzipSync } from 'fflate';
import { STARTER_TEMPLATES, findStarter, startersForReportType } from '../../src/templates/index.js';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined, mergeOne } from '../../src/adapters/docx/merge-docx.js';
import { resolveAdaptiveAwardFontSizes } from '../../src/adapters/docx/adaptive-award-fonts.js';
import { at, childrenNamed, firstNamed, isElement, parseXml, textOf, type XmlNode } from '../../src/core/ooxml/xml.js';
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

function adaptiveFontSizes(bytes: Uint8Array): number[] {
  const sizes: number[] = [];
  const visit = (node: XmlNode): void => {
    if (!isElement(node)) return;
    const style = node.name === 'w:r' ? at(node, 'w:rPr', 'w:rStyle')?.attrs['w:val'] : undefined;
    if (style?.startsWith('ScoutbookAdaptiveAward')) {
      const halfPoints = Number(at(node, 'w:rPr', 'w:sz')?.attrs['w:val']);
      if (Number.isFinite(halfPoints)) sizes.push(halfPoints / 2);
    }
    node.children.forEach(visit);
  };
  visit(parseXml(strFromU8(unzipSync(bytes)['word/document.xml']!)));
  return sizes;
}

describe('starter templates', () => {
  it('exposes and applies the adaptive award size profiles (FR-001 through FR-007)', async () => {
    const member = { ...runSample().members[0]!, items: runSample().members[0]!.items.slice(0, 1) };
    const fontOptions = {
      carlito: async (style: Parameters<typeof fontFileName>[0]) =>
        new Uint8Array(await readFile(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
    };
    for (const starter of STARTER_TEMPLATES) {
      const inspection = await inspectTemplate(starter.build());
      const expected = starter.id === 'purchase-order-compact'
        ? [9, 8, 7]
        : [12, 11, 10, 9, 8];
      expect(inspection.adaptiveAwardFontSizesPt).toEqual(expected);
      expect(await resolveAdaptiveAwardFontSizes(inspection, [member], fontOptions)).toEqual([expected[0]]);

      const merged = await mergeOne(inspection, member, { awardFontSizePt: expected.at(-1)! });
      const sizes = adaptiveFontSizes(merged);
      expect(sizes.length, starter.id).toBeGreaterThan(0);
      expect(new Set(sizes)).toEqual(new Set([expected.at(-1)!]));
    }
  });

  it('shrinks dense compact awards to the readability floor and still reports overflow (FR-003 through FR-008)', async () => {
    const inspection = await inspectTemplate(findStarter('purchase-order-compact')!.build());
    const source = runSample().members[0]!;
    const oversized = {
      ...source,
      items: Array.from({ length: 40 }, (_, index) => ({
        ...source.items[0]!,
        name: `Unusually long award label number ${index + 1}`,
      })),
    };

    const fontOptions = {
      carlito: async (style: Parameters<typeof fontFileName>[0]) =>
        new Uint8Array(await readFile(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
    };
    const short = { ...source, items: source.items.slice(0, 1) };
    const decisions = await resolveAdaptiveAwardFontSizes(
      inspection,
      [short, oversized],
      fontOptions,
    );
    expect(decisions).toEqual([9, 7]);
    const combined = await mergeCombined(inspection, [short, oversized], {
      awardFontSizesPt: decisions,
    });
    expect(new Set(adaptiveFontSizes(combined))).toEqual(new Set([9, 7]));
    const merged = await mergeOne(inspection, oversized, { awardFontSizePt: 7 });
    expect((await docxToPdf(merged)).clipped).toBe(true);
  });

  it('packs compact cards across two columns, preserves order and leaves an odd cell blank (T161, SC-018)', async () => {
    const starter = findStarter('purchase-order-compact')!;
    expect(starter).toBeDefined();
    const chosen = runSample().members.slice(0, 11);
    const inspection = await inspectTemplate(starter.build());
    const merged = await mergeCombined(inspection, chosen);
    const table = firstNamed(firstNamed(parseXml(strFromU8(unzipSync(merged)['word/document.xml']!)), 'w:body')!, 'w:tbl')!;
    const rows = childrenNamed(table, 'w:tr');
    expect(rows).toHaveLength(6);
    expect(rows.map((row) => childrenNamed(row, 'w:tc').length)).toEqual([2, 2, 2, 2, 2, 2]);
    const cells = rows.flatMap((row) => childrenNamed(row, 'w:tc'));
    for (const [index, member] of chosen.entries()) {
      expect(firstNamed(firstNamed(cells[index]!, 'w:tcPr')!, 'w:textDirection')?.attrs['w:val']).toBe('btLr');
      const card = textOf(cells[index]!);
      expect(card).toContain(`${member.firstName} ${member.lastName}`);
      expect(card.indexOf(member.subgroup!)).toBeGreaterThan(card.indexOf(`${member.firstName} ${member.lastName}`));
      for (const item of member.items) expect(card.indexOf(item.name)).toBeGreaterThan(card.indexOf(member.subgroup!));
    }
    expect(textOf(cells.at(-1)!)).toBe('');
    const text = docText(merged);
    let previous = -1;
    for (const member of chosen) {
      const position = text.indexOf(`${member.firstName} ${member.lastName}`);
      expect(position).toBeGreaterThan(previous);
      previous = position;
      for (const item of member.items) expect(text).toContain(item.name);
    }
    expect(text).not.toContain('{');
    expect(Buffer.from(merged)).toEqual(Buffer.from(await mergeCombined(inspection, chosen)));
    const pdf = await docxToPdf(merged);
    expect(pdf.warnings).toEqual([]);
    expect(pdf.clipped).toBe(false);
    expect(pdf.overlapped).toBe(false);
    expect(pdf.pageCount).toBe(2);
    const rendered = await PDFDocument.load(pdf.bytes);
    for (const page of rendered.getPages()) {
      const contents = page.node.normalizedEntries().Contents!;
      const operators = contents.asArray()
        .map((ref) => rendered.context.lookup(ref))
        .filter((stream): stream is PDFRawStream => stream instanceof PDFRawStream)
        .map((stream) => strFromU8(decodePDFRawStream(stream).decode()))
        .join('\n');
      const matrices = [...operators.matchAll(/([-\d.e]+) ([-\d.e]+) ([-\d.e]+) ([-\d.e]+) [-\d.e]+ [-\d.e]+ Tm/g)];
      expect(matrices.length).toBeGreaterThan(0);
      for (const matrix of matrices) {
        [0, 1, -1, 0].forEach((expected, index) => expect(Number(matrix[index + 1])).toBeCloseTo(expected));
      }
    }
    const single = await docxToPdf(await mergeOne(inspection, chosen[0]!));
    expect(single.pageCount).toBe(1);
    expect(single.clipped).toBe(false);
  });

  it('fits all sample compact cards and warns when awards exceed the fixed card (FR-014i)', async () => {
    const members = runSample().members;
    const inspection = await inspectTemplate(findStarter('purchase-order-compact')!.build());
    const pdf = await docxToPdf(await mergeCombined(inspection, members));
    expect(pdf.pageCount).toBe(Math.ceil(members.length / 10));
    expect(pdf.clipped).toBe(false);
    expect(pdf.overlapped).toBe(false);
    const busiest = [...members].sort((left, right) => right.items.length - left.items.length)[0]!;
    const oversized = { ...busiest, items: Array.from({ length: 40 }, (_, index) => ({ ...busiest.items[0]!, name: `Award ${index + 1}` })) };
    const merged = await mergeOne(inspection, oversized);
    expect(docText(merged)).toContain('Award 40');
    expect((await docxToPdf(merged)).clipped).toBe(true);
  });
  it.each([
    ['purchase-order-award-card', 2],
    ['purchase-order-celebration', 2],
    ['purchase-order-roomy', 3],
    ['purchase-order-letter', 5],
    ['purchase-order-compact', 1],
  ] as const)('renders %s with content and expected pagination (T156, SC-017)', async (id, expectedPages) => {
    expect(STARTER_TEMPLATES).toHaveLength(5);
    const { members } = runSample();
    const chosen = members.slice(0, 5);
    const starter = findStarter(id)!;
      const inspection = await inspectTemplate(starter.build());
      const merged = await mergeCombined(inspection, chosen);
      const text = docText(merged);
      for (const member of chosen) {
        expect(text).toContain(`${member.firstName} ${member.lastName}`);
        for (const item of member.items) expect(text).toContain(item.name);
      }
      expect(text).not.toContain('{');
      expect(Buffer.from(merged)).toEqual(Buffer.from(await mergeCombined(inspection, chosen)));
      const pdf = await docxToPdf(merged, {
        carlito: async (style) => new Uint8Array(await readFile(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
      });
      expect(pdf.warnings).toEqual([]);
      expect(pdf.clipped).toBe(false);
      expect(pdf.overlapped).toBe(false);
      expect(pdf.pageCount).toBe(expectedPages);
  });

  it('offers only starters that suit the identified report (FR-014b)', () => {
    expect(startersForReportType('advancement-item-purchase-order').map((t) => t.id)).toEqual([
      'purchase-order-compact',
      'purchase-order-award-card',
      'purchase-order-celebration',
      'purchase-order-roomy',
      'purchase-order-letter',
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
      const paragraphs = [...itemCell.matchAll(/<w:p>[\s\S]*?<\/w:p>|<w:p\/>/g)].map((p) => p[0]);

      // The awards all share one paragraph, plus the single closing-tag paragraph the layout forces.
      expect(paragraphs).toHaveLength(2);

      const awards = paragraphs[0]!;
      expect((awards.match(/<w:br\/>/g) ?? [])).toHaveLength(chosen[index]!.items.length);
      expect(awards).not.toMatch(/<w:t[^>]*><\/w:t>/);
    }
  });

  /**
   * Regression guard for a defect found by eye, not by any test here: the item loop used to close
   * in the 1pt CLOSER paragraph, and the merge engine gives every repetition after the first the
   * closing paragraph's properties — so awards 2..n were drawn on top of each other. The structural
   * tests passed throughout (T145, FR-013b).
   */
  it('never renders an award on a paragraph with a fixed line height (FR-013b)', async () => {
    const { members } = runSample();
    const busiest = [...members].sort((a, b) => b.items.length - a.items.length)[0]!;
    expect(busiest.items.length).toBeGreaterThan(1);

    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
    const xml = strFromU8(
      unzipSync(await mergeCombined(inspection, [busiest]))['word/document.xml']!,
    );

    for (const match of xml.matchAll(/<w:p>[\s\S]*?<\/w:p>/g)) {
      const paragraph = match[0];
      const text = [...paragraph.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)]
        .map((t) => t[1])
        .join('');
      const carriesAnAward = busiest.items.some(
        (item) => item.name.length > 3 && text.includes(item.name.slice(0, 12)),
      );

      if (carriesAnAward) expect(paragraph).not.toMatch(/w:lineRule="(exact|atLeast)"/);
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
