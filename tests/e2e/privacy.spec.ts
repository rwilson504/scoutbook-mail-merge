import { expect, test, type Page } from '@playwright/test';
import { makeDocx, textRun } from '../docx-helpers.js';
import {
  dumpLocalStorage,
  fixtureValues,
  loadFixture,
  PREFERENCES_KEY,
} from './helpers.js';

const ALLOWED_KEYS = [
  'schemaVersion',
  'formats',
  'granularity',
  'lastTemplateId',
  'includedColumns',
];

test('content-fit warnings identify source rows without report values (T155, FR-024)', async ({ page }) => {
  const report = [
    'First Name,Last Name,Den Type,Den Number,Quantity,SKU,Item Type,Price,Item Name,Date Earned',
    'Rowan,Fairweather,wolves,3,1,9001,Adventure,4.50,Trail Skills,4/12/2026',
    'Casey,Meadow,bears,2,1,9002,Adventure,4.50,Water Skills,4/12/2026',
    'Rowan,Fairweather,wolves,3,1,9003,Adventure,4.50,Camp Skills,4/12/2026',
  ].join('\n');
  const template = makeDocx(
    '<w:tbl><w:tblGrid><w:gridCol w:w="6000"/></w:tblGrid><w:tr>' +
      '<w:trPr><w:trHeight w:val="20" w:hRule="exact"/></w:trPr><w:tc>' +
      '<w:p><w:pPr><w:spacing w:line="20" w:lineRule="exact"/></w:pPr>' +
      textRun('{FirstName} {LastName}') +
      textRun('{#items}') + '<w:r><w:br/></w:r>' + textRun('{label}{/items}') +
      '</w:p></w:tc></w:tr></w:tbl>' +
      '<w:p><w:pPr><w:spacing w:line="20" w:lineRule="exact"/></w:pPr>' +
      textRun('{FirstName}') + '<w:r><w:br/></w:r>' + textRun('{LastName}') + '</w:p>',
  );

  await page.goto('.');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'invented.csv', mimeType: 'text/csv', buffer: Buffer.from(report),
  });
  await page.locator('input[type="file"]').nth(1).setInputFiles({
    name: 'fixed-heights.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(template),
  });
  await page.getByRole('radio', { name: 'PDF', exact: true }).check();

  const clipped = page.getByRole('alert').filter({ hasText: 'extra content will be cut off' });
  const overlapped = page.getByRole('alert').filter({ hasText: 'lines will print on top of each other' });
  for (const warning of [clipped, overlapped]) {
    await expect(warning).toBeVisible();
    const diagnostic = (await warning.innerText()).toLowerCase();
    for (const value of ['rowan', 'fairweather', 'casey', 'meadow', 'wolf', 'bear', 'trail skills', 'water skills', 'camp skills']) {
      expect(diagnostic).not.toContain(value);
    }
    await expect(warning).toContainText('source data rows 1, 3');
    await expect(warning).toContainText('source data row 2');
  }

  await page.locator('input[type="file"]').nth(1).setInputFiles({
    name: 'automatic-heights.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(makeDocx(`<w:p>${textRun('{FirstName} {LastName}')}</w:p>`)),
  });
  await expect(clipped).toBeHidden();
  await expect(overlapped).toBeHidden();
});

/**
 * Storage is on by default, so a write is triggered by changing an allowlisted choice rather than
 * by opting in (FR-028). Toggling a spreadsheet column is the earliest such choice a leader reaches.
 */
async function changeARememberedChoice(page: Page): Promise<void> {
  await page.getByRole('group', { name: 'Spreadsheet columns' }).getByRole('checkbox').first().click();
  await expect
    .poll(async () => Object.keys(await dumpLocalStorage(page)))
    .toEqual([PREFERENCES_KEY]);
}

test.describe('nothing from a loaded report reaches the device (SC-014, FR-029)', () => {
  test('a full run stores no key but the documented one', async ({ page }) => {
    await loadFixture(page);
    await page.getByRole('button', { name: 'Download spreadsheet' }).click();
    await changeARememberedChoice(page);

    const stored = await dumpLocalStorage(page);

    expect(Object.keys(stored)).toEqual([PREFERENCES_KEY]);
  });

  test('the stored object carries only allowlisted keys', async ({ page }) => {
    await loadFixture(page);
    await changeARememberedChoice(page);

    const stored = await dumpLocalStorage(page);
    const parsed = JSON.parse(stored[PREFERENCES_KEY]!);

    expect(Object.keys(parsed).sort()).toEqual([...ALLOWED_KEYS].sort());
  });

  test('no value from the fixture appears anywhere in storage', async ({ page }) => {
    await loadFixture(page);
    await changeARememberedChoice(page);

    const everything = JSON.stringify(await dumpLocalStorage(page));
    const leaked = fixtureValues().filter((value) => everything.includes(value));

    expect(leaked).toEqual([]);
  });

  test('a reload discards every loaded member (FR-023)', async ({ page }) => {
    await loadFixture(page);
    await page.reload();

    await expect(page.getByRole('heading', { name: /What was found/ })).toBeHidden();
    await expect(page.getByRole('heading', { name: /Choose your report/ })).toBeVisible();
  });

  test('clearing preferences removes the key entirely (FR-033)', async ({ page }) => {
    await loadFixture(page);
    await changeARememberedChoice(page);
    await page.getByRole('button', { name: 'Forget my choices' }).click();

    expect(await dumpLocalStorage(page)).toEqual({});
  });

  test('the browser-storage notice is up front and cannot be dismissed (FR-028a)', async ({
    page,
  }) => {
    await page.goto('.');

    const notice = page.getByText(/keeps your interface choices/i);

    // Stated before any report is loaded, and without scrolling.
    await expect(notice).toBeVisible();
    await expect(notice).toBeInViewport();
    await expect(page.getByRole('button', { name: /dismiss|close|got it/i })).toHaveCount(0);
  });

  test('preferences are described as a convenience, not saved work (FR-032)', async ({ page }) => {
    await page.goto('.');

    await expect(page.getByText(/conveniences, not saved work/i)).toBeVisible();
    await expect(page.getByText(/disappear when you clear your browser data/i)).toBeVisible();
  });

  test('nothing is written merely by loading a report (contract rule 5)', async ({ page }) => {
    await loadFixture(page);

    expect(await dumpLocalStorage(page)).toEqual({});
  });

  test('nothing is written by producing output (contract rule 5)', async ({ page }) => {
    await loadFixture(page);
    await page.getByRole('button', { name: 'Download spreadsheet' }).click();

    expect(await dumpLocalStorage(page)).toEqual({});
  });

  test('no control offers to store a report, template, or output (FR-034)', async ({ page }) => {
    await loadFixture(page);

    const controls = [
      ...(await page.getByRole('button').allInnerTexts()),
      ...(await page.getByRole('checkbox').allInnerTexts()),
      ...(await page.locator('label, summary').allInnerTexts()),
    ];

    // Uploading and downloading move a file between the leader and the app; only an offer to KEEP
    // one here would breach FR-034.
    const offersToKeep = controls.filter((text) =>
      /\b(save|store|keep|remember)\b.*\b(report|template|document|output|file|copy)\b/i.test(text),
    );

    expect(offersToKeep).toEqual([]);
  });
});
