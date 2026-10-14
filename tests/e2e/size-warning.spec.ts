import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { unzipSync } from 'fflate';
import { findStarter } from '../../src/templates/index.js';
import { FIXTURE_PATH } from './helpers.js';

/**
 * FR-015c. A per-member PDF run embeds the whole font in every file, so a large roster produces an
 * archive a browser may not survive. The leader is told before it starts, offered the cheap
 * alternative, and still allowed to go ahead.
 */

let STARTER = '';
let BIG_REPORT = '';

/** Above the 50-member threshold; the committed sample has 42 and deliberately stays below it. */
const MEMBERS = 60;

test.beforeAll(() => {
  const directory = mkdtempSync(join(tmpdir(), 'smm-warn-'));

  STARTER = join(directory, 'award-cards.docx');
  writeFileSync(STARTER, findStarter('purchase-order-award-card')!.build());

  const rows = [
    'First Name,Last Name,Den Type,Den Number,Quantity,SKU,Item Type,Price,Item Name,Date Earned',
  ];
  for (let member = 0; member < MEMBERS; member += 1) {
    rows.push(
      `Scout${member},Surname${member},wolves,1,1,BSA-9001,Adventure,$3.99,Call of the Wild,8/1/2026`,
    );
  }
  BIG_REPORT = join(directory, 'big-report.csv');
  writeFileSync(BIG_REPORT, rows.join('\n'));
});

async function openProduceStep(page: import('@playwright/test').Page, report: string) {
  await page.goto('.');
  await page.setInputFiles('input[type="file"]', report);
  await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);
  await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();
}

const warning = (page: import('@playwright/test').Page) =>
  page.getByText(/separate files, each carrying its own copy of the font/);

test.describe('a costly per-member PDF run is flagged first (FR-015c)', () => {
  test('warns with a size and a time before producing anything', async ({ page }) => {
    await openProduceStep(page, BIG_REPORT);
    await page.getByRole('radio', { name: 'PDF', exact: true }).check();

    await expect(warning(page)).toBeHidden();

    await page.getByRole('radio', { name: /One document per member/ }).check();

    await expect(warning(page)).toBeVisible();
    await expect(page.getByText(/roughly \d+ MB to download/)).toBeVisible();
    await expect(page.getByText(/about \d+ seconds to produce/)).toBeVisible();
  });

  test('offers the combined document as a way out, and taking it clears the warning', async ({
    page,
  }) => {
    await openProduceStep(page, BIG_REPORT);
    await page.getByRole('radio', { name: 'PDF', exact: true }).check();
    await page.getByRole('radio', { name: /One document per member/ }).check();
    await expect(warning(page)).toBeVisible();

    await page.getByRole('button', { name: /Use one combined document instead/ }).click();

    await expect(warning(page)).toBeHidden();
    await expect(page.getByRole('radio', { name: /One combined document/ })).toBeChecked();
  });

  test('does not block the leader who wants the separate files anyway', async ({ page }) => {
    await openProduceStep(page, BIG_REPORT);
    await page.getByRole('radio', { name: 'Word', exact: true }).check();
    await page.getByRole('radio', { name: /One document per member/ }).check();

    // Word output carries no embedded font, so it is unaffected and must not be warned about.
    await expect(warning(page)).toBeHidden();

    const produce = page.getByRole('button', { name: /Download merged output/ });
    await expect(produce).toBeEnabled();

    const download = page.waitForEvent('download', { timeout: 60_000 });
    await produce.click();
    const archive = await download;
    expect(archive.suggestedFilename()).toBe(
      'advancement-item-purchase-order-award-cards.zip',
    );
    const entries = Object.keys(unzipSync(readFileSync((await archive.path())!)));
    expect(entries).toHaveLength(MEMBERS);
    expect(entries).toContain('surname0-scout0.docx');
  });

  test('stays out of the way for a roster small enough not to matter', async ({ page }) => {
    await openProduceStep(page, FIXTURE_PATH);
    await page.getByRole('radio', { name: 'PDF', exact: true }).check();
    await page.getByRole('radio', { name: /One document per member/ }).check();

    await expect(warning(page)).toBeHidden();
    await expect(page.getByRole('button', { name: /Download merged output/ })).toBeEnabled();
  });
});
