import { strFromU8, unzipSync } from 'fflate';
import { parseLayout } from '../../core/ooxml/layout/index.js';
import { resolveDocumentFonts } from '../../core/ooxml/layout/resolve-fonts.js';
import type { LayoutDocument, LayoutWarning } from '../../core/ooxml/layout/types.js';
import { findContentFit, renderPdf, type ContentFit, type RenderOptions } from './render-pdf.js';

export interface PdfResult {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly warnings: readonly LayoutWarning[];
  readonly clipped: boolean;
  readonly overlapped: boolean;
}

function partOf(entries: Record<string, Uint8Array>, name: string): string | undefined {
  const part = entries[name];
  return part ? strFromU8(part) : undefined;
}

function layoutOf(docx: Uint8Array): LayoutDocument | undefined {
  const entries = unzipSync(docx);
  const documentXml = partOf(entries, 'word/document.xml');
  if (!documentXml) return undefined;

  const numberingXml = partOf(entries, 'word/numbering.xml');
  return parseLayout({ documentXml, ...(numberingXml === undefined ? {} : { numberingXml }) });
}

/** Renders a merged .docx to PDF by re-drawing its OOXML; the .docx itself is not modified. */
export async function docxToPdf(docx: Uint8Array, options: RenderOptions = {}): Promise<PdfResult> {
  const layout = layoutOf(docx);

  if (!layout) throw new Error('That Word file has no document part to render.');

  return renderPdf(layout, options);
}

/** Reported before producing anything, so the leader can simplify the template first (FR-016b). */
export async function inspectForPdf(docx: Uint8Array): Promise<readonly LayoutWarning[]> {
  const layout = layoutOf(docx);
  if (!layout) return [];

  return resolveDocumentFonts(layout).document.warnings;
}

/** Which of these documents lose content to a fixed height, in the order supplied (FR-016d, FR-016f). */
export async function findUnfitDocuments(
  files: readonly Uint8Array[],
  options: RenderOptions = {},
): Promise<readonly ContentFit[]> {
  const layouts = files.map((file) => layoutOf(file));
  const fit = await findContentFit(
    layouts.filter((layout): layout is LayoutDocument => layout !== undefined),
    options,
  );

  let next = 0;
  return layouts.map((layout) =>
    layout === undefined ? { clipped: false, overlapped: false } : fit[next++]!,
  );
}
