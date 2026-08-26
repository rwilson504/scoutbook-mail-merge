import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { compareFirstPage, installRasterizer } from './raster.js';

/**
 * T136. The harness exists to catch a failure that every structural check misses, so it is only
 * evidence once it has been shown to fail on the artefact R8 recorded: pdf-lib's own subsetter,
 * which validates cleanly and extracts correct text while rendering nearly blank.
 */

const SAMPLE = 'Rowan Fairweather — Wolf Den 3 — Call of the Wild';

async function carlito(): Promise<Uint8Array> {
  return new Uint8Array(
    await readFile(fileURLToPath(new URL('../../src/fonts/Carlito-Regular.ttf', import.meta.url))),
  );
}

async function onePage(bytes: Uint8Array, subset: boolean): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const font = await pdf.embedFont(bytes, { subset });
  const page = pdf.addPage([420, 160]);

  page.drawText(SAMPLE, { x: 24, y: 96, size: 16, font });
  page.drawText('Adventure earned 8/1/2026', { x: 24, y: 60, size: 12, font });

  pdf.setCreationDate(new Date(0));
  pdf.setModificationDate(new Date(0));
  return pdf.save();
}

test.describe('the rendered-page comparison harness (SC-016)', () => {
  test.beforeEach(async ({ page, baseURL }) => {
    await installRasterizer(page);
    await page.goto(baseURL!);
  });

  test('reports no difference between two renders of the same document', async ({ page }) => {
    const bytes = await carlito();
    const [a, b] = [await onePage(bytes, false), await onePage(bytes, false)];

    const { differingRatio, inkA } = await compareFirstPage(page, a, b);

    expect(inkA).toBeGreaterThan(0.01);
    expect(differingRatio).toBeLessThan(0.001);
  });

  test('FAILS a subset that renders blank but validates cleanly — the R8 artefact', async ({ page }) => {
    const bytes = await carlito();
    const whole = await onePage(bytes, false);
    const broken = await onePage(bytes, true);

    const { differingRatio, inkA, inkB } = await compareFirstPage(page, whole, broken);

    console.log(
      `R8 artefact: ${(differingRatio * 100).toFixed(2)}% of pixels differ; ink ${(inkA * 100).toFixed(2)}% -> ${(inkB * 100).toFixed(2)}%`,
    );

    // The point of the gate: a harness that cannot see this difference proves nothing about SC-015.
    expect(inkA).toBeGreaterThan(0.01);
    expect(differingRatio).toBeGreaterThan(0.005);
    expect(inkB).toBeLessThan(inkA / 2);
  });
});
