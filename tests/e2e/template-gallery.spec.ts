import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from 'pdf-lib';
import { STARTER_TEMPLATES } from '../../src/templates/index.js';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined } from '../../src/adapters/docx/merge-docx.js';
import { docxToPdf } from '../../src/adapters/pdf/docx-to-pdf.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import { runSample } from '../helpers.js';
import { dumpLocalStorage, FIXTURE_PATH, loadFixture, PREFERENCES_KEY } from './helpers.js';
import { firstPagePng, installRasterizer } from './raster.js';

test('preview assets match the actual templates (T158, FR-014h)', async ({ page }) => {
  await page.goto('.');
  await installRasterizer(page);
  const { members } = runSample();
  for (const starter of STARTER_TEMPLATES) {
    const inspection = await inspectTemplate(starter.build());
    const merged = await mergeCombined(inspection, members.slice(0, starter.peoplePerPage));
    const pdf = await docxToPdf(merged, {
      carlito: async (style) => new Uint8Array(await readFile(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
    });
    const png = await firstPagePng(page, pdf.bytes);
    const target = new URL(`../../public/${starter.previewPath}`, import.meta.url);
    if (process.env['UPDATE_TEMPLATE_PREVIEWS'] === '1') {
      await mkdir(new URL('../../public/template-previews/', import.meta.url), { recursive: true });
      await writeFile(target, png);
    }
    expect(png.length).toBeGreaterThan(10_000);
    expect(png.equals(await readFile(target))).toBe(true);
  }
});

for (const starter of STARTER_TEMPLATES) {
  test(`${starter.displayName} produces Word and PDF without an upload (SC-017)`, async ({ page }) => {
    await loadFixture(page);
    await page.getByRole('radio', { name: starter.displayName, exact: true }).check();
    await expect(page.getByText(`Using ${starter.displayName}.`, { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
    const wordPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download merged output/ }).click();
    const word = await wordPromise;
    expect(word.suggestedFilename()).toBe('merged.docx');
    const expected = await mergeCombined(await inspectTemplate(starter.build()), runSample().members);
    expect(await readFile((await word.path())!)).toEqual(Buffer.from(expected));
    await page.getByRole('radio', { name: 'PDF', exact: true }).check();
    const pdfPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /Download merged output/ }).click();
    const pdf = await pdfPromise;
    expect(pdf.suggestedFilename()).toBe('merged.pdf');
    const document = await PDFDocument.load(await readFile((await pdf.path())!));
    expect(document.getPageCount()).toBe(Math.ceil(runSample().members.length / starter.peoplePerPage));
  });
}

test('preview, download, upload and restore stay independent (FR-014a/b/h, FR-028)', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://localhost:4173') external.push(request.url());
  });
  await loadFixture(page);
  expect(await dumpLocalStorage(page)).toEqual({});
  await expect(page.getByRole('radio', { name: 'Compact ten-up', exact: true })).toBeChecked();
  await expect(page.getByRole('radio').first()).toHaveAccessibleName('Compact ten-up');
  await page.getByRole('radio', { name: 'Roomy two-up', exact: true }).check();
  const trigger = page.getByRole('button', { name: 'Preview Colorful four-up', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('radio', { name: 'Roomy two-up', exact: true })).toBeChecked();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Recognition letter Word template' }).click();
  const downloaded = await downloadPromise;
  await page.getByLabel('Upload your Word template:').setInputFiles((await downloaded.path())!);
  await expect(page.getByRole('radio', { name: 'Roomy two-up', exact: true })).not.toBeChecked();
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  await expect(page.getByText('one member per page', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: 'Colorful four-up', exact: true }).check();
  const stored = JSON.parse((await dumpLocalStorage(page))[PREFERENCES_KEY]!);
  expect(stored.lastTemplateId).toBe('purchase-order-celebration');
  await page.reload();
  await page.getByLabel(/Upload the CSV/).setInputFiles(FIXTURE_PATH);
  await expect(page.getByRole('radio', { name: 'Colorful four-up', exact: true })).toBeChecked();
  expect(external).toEqual([]);
});

test('downloaded compact template retains its grid after upload (T162, FR-014i)', async ({ page }) => {
  await loadFixture(page);
  const templateDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Compact ten-up Word template', exact: true }).click();
  await page.getByLabel('Upload your Word template:').setInputFiles((await (await templateDownload).path())!);
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  const outputDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download merged output/ }).click();
  const starter = STARTER_TEMPLATES.find((template) => template.id === 'purchase-order-compact')!;
  const expected = await mergeCombined(await inspectTemplate(starter.build()), runSample().members);
  expect(await readFile((await (await outputDownload).path())!)).toEqual(Buffer.from(expected));
});

test('selection works without preview images or storage (FR-014h, FR-031)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.route('**/template-previews/*.png', (route) => route.abort());
  await loadFixture(page);
  await expect(page.getByText('Preview unavailable', { exact: true })).toHaveCount(5);
  await page.getByRole('radio', { name: 'Recognition letter', exact: true }).check();
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download merged output/ }).click();
  expect((await download).suggestedFilename()).toBe('merged.docx');
});

test('gallery fits desktop and tablet with loaded previews (FR-026)', async ({ page }, testInfo) => {
  await loadFixture(page);
  for (const width of [1440, 768]) {
    await page.setViewportSize({ width, height: 1000 });
    const gallery = page.getByRole('group', { name: 'Built-in templates' });
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('img')).toHaveCount(5);
    for (const image of await gallery.locator('img').all()) {
      await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await gallery.screenshot({ path: testInfo.outputPath(`gallery-${width}.png`) });
  }
});

test('stage navigation moves focus without changing selections or storage (T163, FR-035)', async ({ page }) => {
  await page.goto('.');
  const navigation = page.getByRole('navigation', { name: 'Workflow' });
  await expect(navigation.getByRole('link', { name: /Report/ })).toBeVisible();
  await expect(navigation.getByRole('link', { name: /Templates|Output/ })).toHaveCount(0);
  await expect(navigation.locator('[aria-disabled="true"]')).toHaveCount(4);
  await page.getByLabel(/Upload the CSV/).setInputFiles(FIXTURE_PATH);
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  await navigation.getByRole('link', { name: /Templates/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Choose a Word template/ })).toBeFocused();
  await page.getByRole('radio', { name: 'Compact ten-up', exact: true }).check();
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  const subgroup = runSample().members[0]!.subgroup!;
  await page.getByRole('checkbox', { name: subgroup, exact: true }).check();
  const selectedCount = runSample().members.filter((member) => member.subgroup === subgroup).length;
  const stored = await dumpLocalStorage(page);
  for (const [stage, heading] of [
    ['Review', /What was found/], ['Members', /Choose who and what/],
    ['Output', /Produce documents/], ['Report', /Choose your report/],
  ] as const) {
    await navigation.getByRole('link', { name: new RegExp(stage) }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: heading })).toBeFocused();
    await expect(page.getByRole('heading', { name: heading })).toHaveCSS('outline-style', 'solid');
  }
  await expect(page.getByRole('radio', { name: 'Compact ten-up', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: subgroup, exact: true })).toBeChecked();
  expect(await dumpLocalStorage(page)).toEqual(stored);
  await expect(page.locator('.output-summary')).toContainText('Compact ten-up');
  await expect(page.locator('.output-summary')).toContainText(`${selectedCount} members`);
  await navigation.getByRole('link', { name: 'Output', exact: true }).focus();
  await page.keyboard.press('Enter');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download merged output/ }).click();
  expect((await download).suggestedFilename()).toBe('merged.docx');
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`workflow is readable in ${colorScheme} on desktop and tablet (T164, SC-019)`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await loadFixture(page);
    await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
    for (const width of [1440, 768]) {
      await page.setViewportSize({ width, height: 1000 });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`workflow-${colorScheme}-${width}.png`), fullPage: true });
    }
  });
}