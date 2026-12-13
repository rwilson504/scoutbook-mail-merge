import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { findStarter } from '../../src/templates/index.js';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined, mergeOne } from '../../src/adapters/docx/merge-docx.js';
import { resolveAdaptiveAwardFontSizes } from '../../src/adapters/docx/adaptive-award-fonts.js';
import { docxToPdf, findUnfitDocuments } from '../../src/adapters/pdf/docx-to-pdf.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import type { FontStyle } from '../../src/core/ooxml/font-map.js';
import { pdfText } from '../pdf-text.js';
import { runSample } from '../helpers.js';

const carlito = async (style: FontStyle): Promise<Uint8Array> =>
  new Uint8Array(
    await readFile(fileURLToPath(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
  );

async function renderStarter(memberCount: number) {
  const { members } = runSample();
  const chosen = members.slice(0, memberCount);
  const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
  const docx = await mergeCombined(inspection, chosen);

  return { chosen, ...(await docxToPdf(docx, { carlito })) };
}

describe('the merged card renders to PDF with the real content (SC-008, US3 scenario 1)', () => {
  it('draws every scout, their den, and every item they earned', async () => {
    const { chosen, bytes } = await renderStarter(4);
    const text = (await pdfText(bytes)).join(' ');

    for (const member of chosen) {
      expect(text).toContain(`${member.firstName} ${member.lastName}`);
      expect(text).toContain(member.subgroup!);
      for (const item of member.items) expect(text).toContain(item.name);
    }
  });

  it('leaves no unreplaced placeholder in the PDF', async () => {
    const { bytes } = await renderStarter(6);
    const text = (await pdfText(bytes)).join(' ');

    expect(text).not.toContain('{');
    expect(text).not.toMatch(/undefined|\[object/);
  });

  it('flows onto more pages as more scouts are merged', async () => {
    const few = await renderStarter(4);
    const many = await renderStarter(40);

    expect(many.pageCount).toBeGreaterThan(few.pageCount);
  });

  it('keeps each scout on a single page rather than splitting a card', async () => {
    const { chosen, bytes } = await renderStarter(12);
    const pages = await pdfText(bytes);

    for (const member of chosen) {
      const containing = pages.filter((page) => page.includes(member.firstName));
      expect(containing, member.firstName).toHaveLength(1);
    }
  });

  it('warns about nothing, because a starter stays inside the supported set (FR-014c)', async () => {
    const { warnings } = await renderStarter(8);

    expect(warnings).toEqual([]);
  });

  it('renders one PDF per member for the archive path (US3 scenario 3)', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());

    for (const member of members.slice(0, 3)) {
      const single = await docxToPdf(await mergeOne(inspection, member), { carlito });
      const text = (await pdfText(single.bytes)).join(' ');

      expect(text).toContain(`${member.firstName} ${member.lastName}`);
      expect(single.pageCount).toBe(1);
    }
  });

  it('produces the same PDF bytes for the same members every time (FR-011)', async () => {
    const first = await renderStarter(5);
    const second = await renderStarter(5);

    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
  });
});

describe('the award card holds one exact height (T123, FR-014c-i)', () => {
  it('keeps every card the same height whatever the scout earned', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
    const docx = await mergeCombined(inspection, members.slice(0, 8));
    const xml = strFromU8(unzipSync(docx)['word/document.xml']!);

    const rows = [...xml.matchAll(/<w:tr>[\s\S]*?<\/w:tr>/g)].map((row) => row[0]);
    expect(rows).toHaveLength(8);

    for (const row of rows) {
      expect(row).toContain('<w:trHeight w:val="3600" w:hRule="exact"/>');
    }
  });

  it('fits the item counts a real report produces, so clipping is the exception', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
    const awardFontSizesPt = await resolveAdaptiveAwardFontSizes(inspection, members, { carlito });
    const documents = await Promise.all(
      members.map((member, index) =>
        mergeOne(inspection, member, { awardFontSizePt: awardFontSizesPt?.[index] }),
      ),
    );
    const fit = await findUnfitDocuments(documents, { carlito });
    const affected = members.filter((_, index) => fit[index]!.clipped);
    const overlapping = members.filter((_, index) => fit[index]!.overlapped);

    // Measured, not assumed: with adaptive sizing (FR-003) the busiest sample scout still fits.
    expect(affected).toEqual([]);
    expect(overlapping).toEqual([]);
    expect(members.length).toBe(42);
  });
});

