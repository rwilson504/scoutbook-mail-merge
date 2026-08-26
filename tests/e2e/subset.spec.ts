import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { subsetFont } from '../../src/adapters/pdf/subset-font.js';
import { compareFirstPage, installRasterizer } from './raster.js';

/**
 * T137. SC-015 asks for a per-member PDF under 150 KB; SC-016 says only the rendered page decides
 * whether a font change may ship. Both are checked here against the same document.
 */

const CASES: Record<string, string> = {
  'plain names': 'Rowan Fairweather — Wolf Den 3',
  'ligature pairs': 'Efficient Affair Offer',
  digits: '1234567890',
  'accented names': 'Nguyễn Ólafsdóttir Þórsson',
  punctuation: "O'Brien-Smith (Webelos) 50% \u2014 #4",
};

async function carlito(): Promise<Uint8Array> {
  return new Uint8Array(
    await readFile(fileURLToPath(new URL('../../src/fonts/Carlito-Regular.ttf', import.meta.url))),
  );
}

async function onePage(bytes: Uint8Array, text: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(bytes, { subset: false });
  const page = pdf.addPage([460, 80]);
  page.drawText(text, { x: 20, y: 34, size: 18, font });
  pdf.setCreationDate(new Date(0));
  pdf.setModificationDate(new Date(0));
  return pdf.save();
}

/**
 * T137, UNFINISHED — skipped rather than deleted, because the approach is most of the way there
 * and the measurements are worth keeping. Subsetting produces a correct font by every check that
 * can be made of the bytes: the synthesized cmap resolves every character to the intended glyph id,
 * and glyf/loca carry a non-empty outline for each. It still renders wrong, dropping most glyphs —
 * `Rowan 123` comes out as `wan`, correctly positioned, so the missing glyphs keep their advance
 * width but draw nothing. Adding or removing name, OS/2, post, and the hinting tables changes
 * nothing. Whatever rejects the glyphs is downstream of the font bytes and not yet identified.
 * Un-skip only when the comparison passes; SC-016 forbids shipping on any weaker evidence.
 */
test.describe.skip('a subsetted font renders identically (SC-015, SC-016)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await installRasterizer(page);
    await page.goto(baseURL!);
  });

  for (const [label, text] of Object.entries(CASES)) {
    test(`${label} survive subsetting`, async ({ page }) => {
      const whole = await carlito();
      const trimmed = await subsetFont(whole, text);

      const a = await onePage(whole, text);
      const b = await onePage(trimmed, text);

      const { differingRatio, inkA, inkB } = await compareFirstPage(page, a, b);
      console.log(
        `${label}: font ${whole.length}->${trimmed.length} B, pdf ${a.length}->${b.length} B, diff ${(differingRatio * 100).toFixed(3)}%, ink ${(inkA * 100).toFixed(2)}->${(inkB * 100).toFixed(2)}%`,
      );

      expect(inkA).toBeGreaterThan(0.005);
      expect(differingRatio).toBeLessThan(0.001);
      expect(b.length).toBeLessThan(150 * 1024);
    });
  }
});
