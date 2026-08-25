import type { FontStyle } from '../../core/ooxml/font-map.js';

export type CarlitoBytes = (style: FontStyle) => Promise<Uint8Array>;

const FILE_FOR: Readonly<Record<FontStyle, string>> = {
  regular: 'Carlito-Regular.ttf',
  bold: 'Carlito-Bold.ttf',
  italic: 'Carlito-Italic.ttf',
  boldItalic: 'Carlito-BoldItalic.ttf',
};

const cache = new Map<FontStyle, Promise<Uint8Array>>();

/**
 * Fetched from the app's own origin the first time a PDF needs Calibri, so the 2.6 MB of font
 * never loads for a leader who only produces spreadsheets or Word documents.
 */
export const loadCarlito: CarlitoBytes = (style) => {
  const existing = cache.get(style);
  if (existing) return existing;

  const pending = (async () => {
    const url = new URL(`../../fonts/${FILE_FOR[style]}`, import.meta.url);
    const response = await fetch(url);

    if (!response.ok) throw new Error(`The Calibri substitute font could not be loaded.`);
    return new Uint8Array(await response.arrayBuffer());
  })();

  cache.set(style, pending);
  return pending;
};

export function fontFileName(style: FontStyle): string {
  return FILE_FOR[style];
}

/**
 * Fetching only when a PDF is produced would strand a leader who loads the app, goes offline, and
 * only then asks for one. Warming the cache in the background keeps the bytes off the critical
 * path while still having them in hand before the network can go away (FR-025, SC-007). A failure
 * is dropped from the cache so the lazy fetch can still try again later.
 */
export function precacheCarlito(): void {
  for (const style of Object.keys(FILE_FOR) as FontStyle[]) {
    void loadCarlito(style).catch(() => cache.delete(style));
  }
}
