import { strFromU8, unzipSync } from 'fflate';
import { parseLayout } from '../../core/ooxml/layout/index.js';
import type { LayoutWarning } from '../../core/ooxml/layout/types.js';
import { renderPdf, type RenderOptions } from './render-pdf.js';

export interface PdfResult {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly warnings: readonly LayoutWarning[];
}

function partOf(entries: Record<string, Uint8Array>, name: string): string | undefined {
  const part = entries[name];
  return part ? strFromU8(part) : undefined;
}

/** Renders a merged .docx to PDF by re-drawing its OOXML; the .docx itself is not modified. */
export async function docxToPdf(docx: Uint8Array, options: RenderOptions = {}): Promise<PdfResult> {
  const entries = unzipSync(docx);
  const documentXml = partOf(entries, 'word/document.xml');

  if (!documentXml) throw new Error('That Word file has no document part to render.');

  const numberingXml = partOf(entries, 'word/numbering.xml');

  return renderPdf(
    parseLayout({ documentXml, ...(numberingXml === undefined ? {} : { numberingXml }) }),
    options,
  );
}

/** Reported before producing anything, so the leader can simplify the template first (FR-016b). */
export async function inspectForPdf(docx: Uint8Array): Promise<readonly LayoutWarning[]> {
  const entries = unzipSync(docx);
  const documentXml = partOf(entries, 'word/document.xml');
  if (!documentXml) return [];

  const numberingXml = partOf(entries, 'word/numbering.xml');
  const layout = parseLayout({
    documentXml,
    ...(numberingXml === undefined ? {} : { numberingXml }),
  });

  const { resolveDocumentFonts } = await import('../../core/ooxml/layout/resolve-fonts.js');
  return resolveDocumentFonts(layout).document.warnings;
}
