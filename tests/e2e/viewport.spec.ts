import { expect, test } from '@playwright/test';
import { FIXTURE_PATH } from './helpers.js';

/** Portrait sizes, since that is where a narrow screen actually bites. */
const DESKTOP = { width: 1280, height: 900 };
const TABLET = { width: 768, height: 1024 };
const PHONE = { width: 390, height: 844 };

const guard = /This screen is too narrow for the merge workflow/i;

test.describe('the workflow is offered only where it can be completed (FR-026, FR-027)', () => {
  for (const [name, size] of [
    ['desktop', DESKTOP],
    ['tablet', TABLET],
  ] as const) {
    test(`${name} gets the whole workflow, not the guidance screen`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('.');

      await expect(page.getByText(guard)).toBeHidden();
      await expect(page.getByRole('heading', { name: /Choose your report/ })).toBeVisible();

      // Proves the step is usable at this width, not merely present in the DOM.
      await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
      await expect(page.getByRole('heading', { name: /What was found/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Download spreadsheet' })).toBeEnabled();
    });
  }

  test('a phone is told to switch devices instead of being given the workflow', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('.');

    await expect(page.getByText(guard)).toBeVisible();
    await expect(page.getByRole('heading', { name: /Choose your report/ })).toBeHidden();
    await expect(page.locator('input[type="file"]')).toBeHidden();
  });

  test('rotating a phone to a tablet-sized width reveals the workflow', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('.');
    await expect(page.getByText(guard)).toBeVisible();

    await page.setViewportSize(TABLET);

    await expect(page.getByText(guard)).toBeHidden();
    await expect(page.getByRole('heading', { name: /Choose your report/ })).toBeVisible();
  });
});
