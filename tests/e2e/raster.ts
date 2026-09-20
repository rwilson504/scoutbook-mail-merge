import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

/** Pixels differing beyond this per-channel delta count as a real difference, not codec noise. */
const CHANNEL_TOLERANCE = 8;

export interface RenderComparison {
  readonly differingRatio: number;
  readonly inkA: number;
  readonly inkB: number;
}

interface PdfPageLike {
  getViewport: (options: { scale: number }) => { width: number; height: number };
  render: (options: {
    canvas: HTMLCanvasElement;
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => { promise: Promise<void> };
}

interface PdfDocumentLike {
  getPage: (index: number) => Promise<PdfPageLike>;
}

function pdfjsFile(name: string): Buffer {
  return readFileSync(fileURLToPath(new URL(`../../node_modules/pdfjs-dist/build/${name}`, import.meta.url)));
}

/**
 * Serves pdf.js from the app's own origin. A blob: or data: URL would be refused by the page's
 * `default-src 'self'` policy, and that policy is deliberately not relaxed for tests.
 */
export async function installRasterizer(page: Page): Promise<void> {
  await page.route('**/pdfjs/*.mjs', (route) => {
    const name = route.request().url().split('/').pop() ?? '';
    route.fulfill({ body: pdfjsFile(name), contentType: 'text/javascript' });
  });
}

export async function firstPagePng(page: Page, bytes: Uint8Array): Promise<Buffer> {
  const base64 = await page.evaluate(async (encoded) => {
    const entry = '/pdfjs/pdf.min.mjs';
    const pdfjs = await import(/* @vite-ignore */ entry) as {
      GlobalWorkerOptions: { workerSrc: string };
      getDocument: (options: { data: Uint8Array }) => { promise: Promise<PdfDocumentLike> };
    };
    pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
    const doc = await pdfjs.getDocument({ data: Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)) }).promise;
    const first = await doc.getPage(1);
    const viewport = first.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const context = canvas.getContext('2d')!;
    await first.render({ canvas, canvasContext: context, viewport }).promise;
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, Buffer.from(bytes).toString('base64'));
  return Buffer.from(base64, 'base64');
}

/**
 * Renders page 1 of both PDFs and reports how much of the page differs, plus how much ink each
 * one laid down — a subset that has lost its outlines renders nearly blank, so ink near zero is
 * the signature to watch for even when a diff is not being taken.
 */
export async function compareFirstPage(
  page: Page,
  a: Uint8Array,
  b: Uint8Array,
  scale = 2,
): Promise<RenderComparison> {
  return page.evaluate(
    async ([base64A, base64B, renderScale, tolerance]) => {
      // Held in a variable so TypeScript cannot try to resolve a URL that only exists at runtime.
      const entry = '/pdfjs/pdf.min.mjs';
      const pdfjs = (await import(/* @vite-ignore */ entry)) as {
        GlobalWorkerOptions: { workerSrc: string };
        getDocument: (options: { data: Uint8Array }) => { promise: Promise<PdfDocumentLike> };
      };
      pdfjs.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';

      const decode = (base64: string): Uint8Array =>
        Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

      const rasterize = async (bytes: Uint8Array): Promise<ImageData> => {
        const doc = await pdfjs.getDocument({ data: bytes }).promise;
        const first = await doc.getPage(1);
        const viewport = first.getViewport({ scale: renderScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d')!;
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await first.render({ canvas, canvasContext: context, viewport }).promise;
        return context.getImageData(0, 0, canvas.width, canvas.height);
      };

      const [imageA, imageB] = await Promise.all([rasterize(decode(base64A)), rasterize(decode(base64B))]);

      if (imageA.width !== imageB.width || imageA.height !== imageB.height) {
        return { differingRatio: 1, inkA: 0, inkB: 0 };
      }

      let differing = 0;
      let inkA = 0;
      let inkB = 0;

      for (let i = 0; i < imageA.data.length; i += 4) {
        const rA = imageA.data[i]!;
        const gA = imageA.data[i + 1]!;
        const bA = imageA.data[i + 2]!;
        const rB = imageB.data[i]!;
        const gB = imageB.data[i + 1]!;
        const bB = imageB.data[i + 2]!;

        if (rA < 250 || gA < 250 || bA < 250) inkA += 1;
        if (rB < 250 || gB < 250 || bB < 250) inkB += 1;

        if (
          Math.abs(rA - rB) > tolerance ||
          Math.abs(gA - gB) > tolerance ||
          Math.abs(bA - bB) > tolerance
        ) {
          differing += 1;
        }
      }

      const total = imageA.data.length / 4;
      return { differingRatio: differing / total, inkA: inkA / total, inkB: inkB / total };
    },
    [
      Buffer.from(a).toString('base64'),
      Buffer.from(b).toString('base64'),
      scale,
      CHANNEL_TOLERANCE,
    ] as const,
  );
}
