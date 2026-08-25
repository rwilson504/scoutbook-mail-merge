import { expect, test } from '@playwright/test';
import { FIXTURE_PATH } from './helpers.js';

/** Reproduces a private window, where localStorage exists but throws on access (FR-031). */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const thrower = {
      get length(): number {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
      key: () => {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
      getItem: () => {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
      removeItem: () => {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
      clear: () => {
        throw new DOMException('storage is disabled', 'SecurityError');
      },
    };

    Object.defineProperty(window, 'localStorage', { get: () => thrower, configurable: true });
  });
});

test.describe('the whole workflow survives storage being refused (SC-013)', () => {
  test('a report loads and produces a spreadsheet with no error', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('.');
    await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
    await expect(page.getByRole('heading', { name: /What was found/ })).toBeVisible();

    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download spreadsheet' }).click();

    expect((await download).suggestedFilename()).toBe('members.xlsx');
    expect(errors).toEqual([]);
  });

  test('the app says choices cannot be remembered, rather than failing', async ({ page }) => {
    await page.goto('.');
    await page.setInputFiles('input[type="file"]', FIXTURE_PATH);

    await expect(page.getByText(/will not let the app remember anything/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Forget my choices' })).toBeHidden();
  });

  test('the up-front notice says nothing is stored, not that choices are kept (FR-028a)', async ({
    page,
  }) => {
    await page.goto('.');

    const notice = page.getByText(/will not let the app remember your choices/i);

    await expect(notice).toBeVisible();
    await expect(notice).toBeInViewport();
    // The claim that would be false here must not appear at all.
    await expect(page.getByText(/keeps your interface choices/i)).toHaveCount(0);
  });

  test('the same members are found as with storage working', async ({ page }) => {
    await page.goto('.');
    await page.setInputFiles('input[type="file"]', FIXTURE_PATH);

    await expect(page.getByText(/42 of 42 members selected/)).toBeVisible();
  });
});
