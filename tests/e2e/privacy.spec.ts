import { expect, test, type Page } from '@playwright/test';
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
