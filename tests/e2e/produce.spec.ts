import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { findStarter } from '../../src/templates/index.js';
import { FIXTURE_PATH } from './helpers.js';

let STARTER = '';

test('explains the optional spreadsheet and can skip it (T160, FR-012a)', async ({ page }) => {
  await page.goto('.');
  await page.getByLabel(/Upload the CSV/).setInputFiles(FIXTURE_PATH);
  const spreadsheet = page.getByRole('button', { name: 'Download spreadsheet', exact: true });
  await expect(spreadsheet).toHaveAccessibleDescription(/Excel.*review.*data source.*Word mail merge/i);
  await expect(spreadsheet).toHaveAccessibleDescription(/optional.*Word or PDF.*here/i);
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download merged output/ }).click();
  expect((await download).suggestedFilename()).toBe(
    'advancement-item-purchase-order-compact-ten-up.docx',
  );
});

test.beforeAll(() => {
  STARTER = join(mkdtempSync(join(tmpdir(), 'smm-')), 'award-cards.docx');
  writeFileSync(STARTER, findStarter('purchase-order-award-card')!.build());
});

/**
 * Produces a real PDF in a real browser. The font files are fetched from the app's own origin, so
 * this is what catches a Content-Security-Policy that forbids fetch.
 */
test('produces a PDF from an uploaded template (US3, FR-016)', async ({ page }) => {
  const blocked: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) blocked.push(m.text());
  });

  await page.goto('.');
  await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
  await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);

  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();

  // The supported set is published where a template is being checked (FR-016a).
  const supported = page.getByText('What the PDF can reproduce from your template');
  await expect(supported).toBeVisible();
  await supported.click();
  await expect(page.getByText('Row height, both "at least" and "exactly"')).toBeVisible();

  await page.getByRole('radio', { name: 'PDF', exact: true }).check();

  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: /Download merged output/ }).click();

  expect((await download).suggestedFilename()).toBe(
    'advancement-item-purchase-order-award-cards.pdf',
  );
  expect(blocked).toEqual([]);
});

test('produces a Word document from the same template', async ({ page }) => {
  await page.goto('.');
  await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
  await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);

  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();

  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: /Download merged output/ }).click();

  expect((await download).suggestedFilename()).toBe(
    'advancement-item-purchase-order-award-cards.docx',
  );
});

test('names a combined Word and PDF archive and both entries consistently (FR-011)', async ({
  page,
}) => {
  await page.goto('.');
  await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
  await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Both', exact: true }).check();

  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: /Download merged output/ }).click();
  const archive = await download;
  const base = 'advancement-item-purchase-order-award-cards';
  expect(archive.suggestedFilename()).toBe(`${base}.zip`);
  expect(Object.keys(unzipSync(readFileSync((await archive.path())!))).sort()).toEqual([
    `${base}.docx`,
    `${base}.pdf`,
  ]);
});
