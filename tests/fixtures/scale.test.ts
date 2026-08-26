import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCsvText } from '../../src/adapters/csv/parse-csv.js';
import { runPipeline } from '../../src/core/pipeline.js';
import { writeWorkbook } from '../../src/adapters/workbook/write-workbook.js';
import { defaultColumns } from '../../src/core/filter/columns.js';
import { findStarter } from '../../src/templates/index.js';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined, mergeOne } from '../../src/adapters/docx/merge-docx.js';
import { docxToPdf } from '../../src/adapters/pdf/docx-to-pdf.js';
import { buildArchive } from '../../src/adapters/archive/zip.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import type { FontStyle } from '../../src/core/ooxml/font-map.js';

const MEMBERS = 500;
const ITEMS_EACH = 6;
const BUDGET_MS = 60_000;

const carlito = async (style: FontStyle): Promise<Uint8Array> =>
  new Uint8Array(
    await readFile(fileURLToPath(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
  );

/** Synthetic rather than a committed fixture: 3,000 rows of invented data has no business in git. */
function syntheticReport(): string {
  const dens = ['wolves', 'bears', 'tigers', 'aol'];
  const rows = ['First Name,Last Name,Den Type,Den Number,Quantity,SKU,Item Type,Price,Item Name,Date Earned'];

  for (let member = 0; member < MEMBERS; member += 1) {
    for (let item = 0; item < ITEMS_EACH; item += 1) {
      rows.push(
        [
          `Scout${member}`,
          `Surname${member}`,
          dens[member % dens.length],
          String((member % 6) + 1),
          '1',
          `BSA-${9000 + item}`,
          'Adventure',
          '4.50',
          `Adventure Number ${item}`,
          '4/12/2026',
        ].join(','),
      );
    }
  }

  return rows.join('\n');
}

describe('scale (T105, SC-003)', () => {
  it(
    `produces every format for ${MEMBERS} members inside ${BUDGET_MS / 1000}s`,
    async () => {
      const started = performance.now();
      const timings: Record<string, number> = {};
      const mark = (label: string): void => {
        timings[label] = Math.round(performance.now() - started);
      };

      const { members } = runPipeline(parseCsvText('scale.csv', syntheticReport()));
      expect(members).toHaveLength(MEMBERS);
      mark('parse+pipeline');

      await writeWorkbook(members, defaultColumns(members));
      mark('xlsx');

      const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
      const combined = await mergeCombined(inspection, members);
      mark('docx combined');

      const pdf = await docxToPdf(combined, { carlito });
      expect(pdf.pageCount).toBeGreaterThan(0);
      mark('pdf combined');

      // The archive path merges per member, which is the heaviest option a leader can pick.
      const perMember = await Promise.all(
        members.slice(0, 50).map((member) => mergeOne(inspection, member)),
      );
      buildArchive(perMember.map((bytes, index) => ({ name: `member-${index}.docx`, bytes })));
      mark('docx per-member x50 + zip');

      const elapsed = Math.round(performance.now() - started);
      console.log(`SC-003 timings (ms): ${JSON.stringify(timings)} | total ${elapsed}`);

      expect(elapsed).toBeLessThan(BUDGET_MS);
    },
    BUDGET_MS * 3,
  );

  /**
   * The timings above guard SC-003, but size is the constraint that actually breaks the per-member
   * path: whole-font embedding puts about 0.9 MB in every file, so 500 of them is an archive no
   * browser will build. Nothing watched that until this assertion (T140).
   */
  it(
    'measures what one per-member PDF weighs (SC-015)',
    async () => {
      const { members } = runPipeline(parseCsvText('scale.csv', syntheticReport()));
      const inspection = await inspectTemplate(findStarter('purchase-order-award-card')!.build());
      const one = await docxToPdf(await mergeOne(inspection, members[0]!), { carlito });
      const kb = Math.round(one.bytes.length / 1024);

      console.log(
        `SC-015: one per-member PDF is ${kb} KB, so ${MEMBERS} would be about ${Math.round((kb * MEMBERS) / 1024)} MB`,
      );

      // Deliberately asserts today's behaviour rather than SC-015's 150 KB target, which is not met:
      // the target needs subsetting (T137, unresolved), and until then FR-015c warns the leader.
      // Tighten this to SC-015 the moment subsetting ships; a regression past 1 MB is a new problem.
      expect(kb).toBeLessThan(1024);
    },
    BUDGET_MS,
  );
});
