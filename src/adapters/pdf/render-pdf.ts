import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import type { FontStyle } from '../../core/ooxml/font-map.js';
import type { LayoutDocument, LayoutWarning } from '../../core/ooxml/layout/types.js';
import { resolveDocumentFonts, type FontKey } from '../../core/ooxml/layout/resolve-fonts.js';
import {
  paginate,
  type FontLookup,
  type PaginatedDocument,
  type PlacedPage,
} from '../../core/ooxml/layout/measure.js';
import { loadCarlito, type CarlitoBytes } from './load-fonts.js';

export const PDF_MIME = 'application/pdf';

/** Fixed so the same input always produces the same bytes (FR-011). */
const FIXED_DATE = new Date(Date.UTC(1980, 0, 1));

const STANDARD: Readonly<Record<string, Readonly<Record<FontStyle, StandardFonts>>>> = {
  helvetica: {
    regular: StandardFonts.Helvetica,
    bold: StandardFonts.HelveticaBold,
    italic: StandardFonts.HelveticaOblique,
    boldItalic: StandardFonts.HelveticaBoldOblique,
  },
  times: {
    regular: StandardFonts.TimesRoman,
    bold: StandardFonts.TimesRomanBold,
    italic: StandardFonts.TimesRomanItalic,
    boldItalic: StandardFonts.TimesRomanBoldItalic,
  },
  courier: {
    regular: StandardFonts.Courier,
    bold: StandardFonts.CourierBold,
    italic: StandardFonts.CourierOblique,
    boldItalic: StandardFonts.CourierBoldOblique,
  },
};

function keyOf(family: string, style: FontStyle): string {
  return `${family}:${style}`;
}

async function embedFonts(
  pdf: PDFDocument,
  needed: readonly FontKey[],
  carlito: CarlitoBytes,
): Promise<Map<string, PDFFont>> {
  const embedded = new Map<string, PDFFont>();

  for (const { family, style } of needed) {
    const standard = STANDARD[family]?.[style];
    embedded.set(
      keyOf(family, style),
      standard
        ? await pdf.embedFont(standard)
        : // Subsetting is deliberately off: pdf-lib's subsetter drops most glyph outlines for
          // Carlito, producing a PDF whose text extracts correctly but renders nearly blank.
          await pdf.embedFont(await carlito(style)),
    );
  }

  return embedded;
}

function color(hex: string): ReturnType<typeof rgb> {
  const value = Number.parseInt(hex, 16);
  if (!Number.isFinite(value)) return rgb(0, 0, 0);

  return rgb(((value >> 16) & 0xff) / 255, ((value >> 8) & 0xff) / 255, (value & 0xff) / 255);
}

function lookupFor(embedded: Map<string, PDFFont>): FontLookup {
  return (family, style) => {
    const font =
      embedded.get(keyOf(family, style)) ??
      embedded.get(keyOf(family, 'regular')) ??
      [...embedded.values()][0];

    if (!font) throw new Error('No font was available to lay out the document.');

    return {
      widthOfText: (text, sizePt) => font.widthOfTextAtSize(text, sizePt),
      lineHeight: (sizePt) => font.heightAtSize(sizePt),
      ascent: (sizePt) => font.heightAtSize(sizePt, { descender: false }),
    };
  };
}

/** pdf-lib throws on a character the embedded font cannot encode; skip it rather than fail a run. */
function drawable(font: PDFFont, text: string): string {
  try {
    font.widthOfTextAtSize(text, 12);
    return text;
  } catch {
    return [...text]
      .map((char) => {
        try {
          font.widthOfTextAtSize(char, 12);
          return char;
        } catch {
          return '';
        }
      })
      .join('');
  }
}

function drawPage(
  pdf: PDFDocument,
  placed: PlacedPage,
  paginated: PaginatedDocument,
  embedded: Map<string, PDFFont>,
): void {
  const { widthPt, heightPt } = paginated.page;
  const page = pdf.addPage([widthPt, heightPt]);
  const flip = (y: number): number => heightPt - y;

  // Shading first, then rules, then text, so nothing is painted over.
  for (const rect of placed.rects) {
    page.drawRectangle({
      x: rect.xPt,
      y: flip(rect.yPt + rect.heightPt),
      width: rect.widthPt,
      height: rect.heightPt,
      color: color(rect.color),
    });
  }

  for (const line of placed.lines) {
    page.drawLine({
      start: { x: line.x1, y: flip(line.y1) },
      end: { x: line.x2, y: flip(line.y2) },
      thickness: line.thicknessPt,
      color: color(line.color),
    });
  }

  for (const text of placed.texts) {
    const style = text.style;
    const font =
      embedded.get(keyOf(style.fontFamily, styleKey(style))) ??
      embedded.get(keyOf(style.fontFamily, 'regular'));

    if (!font) continue;

    const safe = drawable(font, text.text);
    if (safe === '') continue;

    page.drawText(safe, {
      ...(text.rotationDegrees ? { rotate: degrees(text.rotationDegrees) } : {}),
      x: text.xPt,
      y: flip(text.baselinePt),
      size: style.sizePt,
      font,
      color: color(style.color),
    });
  }
}

function styleKey(style: { bold: boolean; italic: boolean }): FontStyle {
  if (style.bold && style.italic) return 'boldItalic';
  if (style.bold) return 'bold';
  if (style.italic) return 'italic';
  return 'regular';
}

export interface RenderedPdf {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
  readonly warnings: readonly LayoutWarning[];
  /** True when an exact-height row was too small for its content (FR-016d). */
  readonly clipped: boolean;
  /** True when an exact-height line was too small for its own text (FR-016f). */
  readonly overlapped: boolean;
}

/** The ways a template's fixed heights can spoil a member's card, reported together. */
export interface ContentFit {
  readonly clipped: boolean;
  readonly overlapped: boolean;
}

export interface RenderOptions {
  /** Injected so tests can read the fonts from disk instead of the network. */
  readonly carlito?: CarlitoBytes;
}

export async function renderPdf(
  document: LayoutDocument,
  options: RenderOptions = {},
): Promise<RenderedPdf> {
  const resolved = resolveDocumentFonts(document);

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const embedded = await embedFonts(pdf, resolved.needed, options.carlito ?? loadCarlito);
  const lookup = lookupFor(embedded);
  const paginated = paginate(resolved.document, lookup);

  for (const placed of paginated.pages) drawPage(pdf, placed, paginated, embedded);

  pinMetadata(pdf);

  return {
    bytes: await pdf.save({ useObjectStreams: false }),
    pageCount: paginated.pages.length,
    warnings: resolved.document.warnings,
    clipped: paginated.clipped,
    overlapped: paginated.overlapped,
  };
}

/**
 * Lays the documents out without producing a PDF, so the leader can be told which members lose
 * content before anything is rendered (FR-016d, FR-016f). The fonts are embedded once and shared,
 * because every member of one merge run draws on the same handful of faces.
 */
export async function findContentFit(
  documents: readonly LayoutDocument[],
  options: RenderOptions = {},
): Promise<readonly ContentFit[]> {
  if (documents.length === 0) return [];

  const resolved = documents.map((document) => resolveDocumentFonts(document));
  const needed = new Map<string, FontKey>();
  for (const { needed: keys } of resolved) {
    for (const key of keys) needed.set(keyOf(key.family, key.style), key);
  }

  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);

  const lookup = lookupFor(
    await embedFonts(pdf, [...needed.values()], options.carlito ?? loadCarlito),
  );

  return resolved.map(({ document }) => {
    const paginated = paginate(document, lookup);
    return { clipped: paginated.clipped, overlapped: paginated.overlapped };
  });
}

/** Every generated value pdf-lib would otherwise vary run to run (R9). */
function pinMetadata(pdf: PDFDocument): void {
  pdf.setCreationDate(FIXED_DATE);
  pdf.setModificationDate(FIXED_DATE);
  pdf.setProducer('scoutbook-mail-merge');
  pdf.setCreator('scoutbook-mail-merge');
  pdf.setTitle('');
  pdf.setAuthor('');
  pdf.setSubject('');
  pdf.setKeywords([]);
}
