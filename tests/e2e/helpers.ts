import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

export const FIXTURE_PATH = fileURLToPath(
  new URL('../../samples/purchase-order.sample.csv', import.meta.url),
);

export const PREFERENCES_KEY = 'scoutbook-mail-merge:preferences';

export function fixtureText(): string {
  return readFileSync(FIXTURE_PATH, 'utf8');
}

/** Every distinct value in the fixture, which must never reach the device (SC-014). */
export function fixtureValues(): string[] {
  const lines = fixtureText().split(/\r?\n/).filter((line) => line.trim() !== '');
  const values = new Set<string>();

  for (const line of lines) {
    for (const cell of line.split(',')) {
      const trimmed = cell.trim().replace(/^"|"$/g, '');
      // Short values collide with ordinary words like "1" or "of"; they prove nothing.
      if (trimmed.length >= 4) values.add(trimmed);
    }
  }

  return [...values];
}

export async function loadFixture(page: Page): Promise<void> {
  await page.goto('.');
  await page.setInputFiles('input[type="file"]', FIXTURE_PATH);
  await expect(page.getByRole('heading', { name: /What was found/ })).toBeVisible();
}

export async function dumpLocalStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const out: Record<string, string> = {};
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key !== null) out[key] = localStorage.getItem(key) ?? '';
      }
    } catch {
      // Storage refused; an empty dump is the correct answer.
    }
    return out;
  });
}
