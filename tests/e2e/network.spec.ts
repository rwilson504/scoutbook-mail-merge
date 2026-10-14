import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { findStarter } from '../../src/templates/index.js';
import { FIXTURE_PATH } from './helpers.js';

const ORIGIN = 'http://localhost:4173';

let STARTER = '';

test.beforeAll(() => {
  STARTER = join(mkdtempSync(join(tmpdir(), 'smm-offline-')), 'award-cards.docx');
  writeFileSync(STARTER, findStarter('purchase-order-award-card')!.build());
});

/** Loads a report and a template, then produces a PDF — the path that touches every adapter. */
async function runToPdf(page: Page): Promise<string> {
  await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
  await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);

  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
  await page.getByRole('radio', { name: 'PDF', exact: true }).check();

  const download = page.waitForEvent('download', { timeout: 60_000 });
  await page.getByRole('button', { name: /Download merged output/ }).click();

  return (await download).suggestedFilename();
}

test.describe('no report data leaves the device (FR-022, FR-025, SC-007)', () => {
  test('a whole run contacts no origin but the app’s own', async ({ page, context }) => {
    const foreign: string[] = [];

    // Aborting rather than only recording means a stray request cannot quietly succeed.
    await context.route('**', (route) => {
      const url = route.request().url();
      if (url.startsWith(ORIGIN) || /^(data|blob|about):/.test(url)) return route.continue();

      foreign.push(url);
      return route.abort();
    });

    await page.goto('.');
    expect(await runToPdf(page)).toBe('advancement-item-purchase-order-award-cards.pdf');
    expect(foreign).toEqual([]);
  });
});
