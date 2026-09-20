import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { findStarter } from '../../src/templates/index.js';
import { FIXTURE_PATH } from './helpers.js';

let STARTER = '';

test.beforeAll(() => {
  STARTER = join(mkdtempSync(join(tmpdir(), 'smm-a11y-')), 'award-cards.docx');
  writeFileSync(STARTER, findStarter('purchase-order-award-card')!.build());
});

/** WCAG 2.1 A and AA — what a volunteer-facing public tool should clear. */
const scan = (page: Page): AxeBuilder =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);

async function violationsOf(page: Page): Promise<string[]> {
  const { violations } = await scan(page).analyze();

  return violations.map((v) => `${v.id} (${v.impact}) on ${v.nodes.length}: ${v.help}`);
}

test.describe('the wizard is usable without sight or a mouse (T104)', () => {
  test('the first screen has no violations', async ({ page }) => {
    await page.goto('.');

    expect(await violationsOf(page)).toEqual([]);
  });

  test('the wizard has none once a report and template are loaded', async ({ page }) => {
    await page.goto('.');
    await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
    await page.locator('input[type="file"]').nth(1).setInputFiles(STARTER);
    await expect(page.getByRole('heading', { name: /Check the template/ })).toBeVisible();

    expect(await violationsOf(page)).toEqual([]);
  });

  test('the phone guidance screen has none either', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('.');

    expect(await violationsOf(page)).toEqual([]);
  });

  test('every file input says what it is for', async ({ page }) => {
    await page.goto('.');
    await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
    await expect(page.getByRole('heading', { name: /Choose a Word template/ })).toBeVisible();

    for (const input of await page.locator('input[type="file"]').all()) {
      // An unlabelled file input is announced as nothing more than "file upload button".
      const name = await input.evaluate((el) => {
        const label = el.closest('label')?.textContent ?? '';
        return (el.getAttribute('aria-label') ?? label).trim();
      });

      expect(name.length, (await input.getAttribute('accept')) ?? 'file input').toBeGreaterThan(0);
    }
  });

  test('the workflow can be reached by keyboard alone', async ({ page }) => {
    await page.goto('.');

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to report' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: /Choose your report/ })).toBeFocused();
    await page.keyboard.press('Tab');

    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return { tag: el?.tagName ?? '', type: el?.getAttribute('type') ?? '' };
    });

    expect(focused).toEqual({ tag: 'INPUT', type: 'file' });
  });
});
