import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PDFDocument, PDFName } from 'pdf-lib';
import { parseLayout } from '../../src/core/ooxml/layout/index.js';
import { renderPdf } from '../../src/adapters/pdf/render-pdf.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import type { FontStyle } from '../../src/core/ooxml/font-map.js';

/** Every embedded TrueType file the first page's fonts point at, decompressed. */
function embeddedFontFiles(pdf: PDFDocument): Uint8Array[] {
  const page = pdf.getPages()[0]!;
  const fonts = page.node.normalizedEntries().Font;
  const seen = new Set<string>();
  const files: Uint8Array[] = [];

  for (const [, ref] of fonts.entries()) {
    if (seen.has(String(ref))) continue;
    seen.add(String(ref));

    const font = pdf.context.lookup(ref) as unknown as { get(k: PDFName): unknown };
    const descendants = font.get(PDFName.of('DescendantFonts')) as
      | { asArray(): unknown[] }
      | undefined;
    if (!descendants) continue;

    const descendant = pdf.context.lookup(descendants.asArray()[0] as never) as unknown as {
      get(k: PDFName): unknown;
    };
    const descriptor = pdf.context.lookup(
      descendant.get(PDFName.of('FontDescriptor')) as never,
    ) as unknown as { get(k: PDFName): unknown };
    const file = pdf.context.lookup(descriptor.get(PDFName.of('FontFile2')) as never) as unknown as {
      getContents(): Uint8Array;
    };

    const raw = Buffer.from(file.getContents());
    try {
      files.push(new Uint8Array(inflateSync(raw)));
    } catch {
      files.push(new Uint8Array(raw));
    }
  }

  return files;
}

/** The browser fetches these from the app's own origin; here they come off disk. */
const carlito = async (style: FontStyle): Promise<Uint8Array> =>
  new Uint8Array(
    await readFile(fileURLToPath(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
  );

function docXml(body: string): string {
  return `<w:document><w:body>${body}</w:body></w:document>`;
}

const para = (text: string, properties = '', runProperties = ''): string =>
  `<w:p>${properties}<w:r>${runProperties}<w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

async function render(body: string) {
  return renderPdf(parseLayout({ documentXml: docXml(body) }), { carlito });
}

function asText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('latin1');
}

describe('PDF rendering (T075)', () => {
  it('produces a well-formed PDF', async () => {
    const { bytes, pageCount } = await render(para('Hello'));

    expect(asText(bytes).startsWith('%PDF-')).toBe(true);
    expect(asText(bytes).trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pageCount).toBe(1);
  });

  it('uses the page size from the template', async () => {
    const { bytes } = await render(
      para('x') + '<w:sectPr><w:pgSz w:w="7200" w:h="5040"/></w:sectPr>',
    );

    expect(asText(bytes)).toContain('/MediaBox [ 0 0 360 252 ]');
  });

  it('embeds nothing for Arial, Times, and Courier, which the standard fonts cover', async () => {
    const { bytes } = await render(
      para('a', '', '<w:rPr><w:rFonts w:ascii="Arial"/></w:rPr>') +
        para('b', '', '<w:rPr><w:rFonts w:ascii="Times New Roman"/></w:rPr>') +
        para('c', '', '<w:rPr><w:rFonts w:ascii="Courier New"/></w:rPr>'),
    );

    const text = asText(bytes);
    expect(text).toContain('/Helvetica');
    expect(text).toContain('/Times-Roman');
    expect(text).toContain('/Courier');
    expect(text).not.toContain('/FontFile2');
  });

  it('embeds Carlito for Calibri', async () => {
    const { bytes } = await render(para('a', '', '<w:rPr><w:rFonts w:ascii="Calibri"/></w:rPr>'));

    expect(asText(bytes)).toContain('/FontFile2');
    expect(asText(bytes)).toMatch(/Carlito/);
  });

  it('embeds the font whole, because subsetting silently drops glyph outlines', async () => {
    const { bytes } = await render(para('Aiden', '', '<w:rPr><w:rFonts w:ascii="Calibri"/></w:rPr>'));

    const pdf = await PDFDocument.load(bytes);
    const embedded = embeddedFontFiles(pdf);
    const source = await carlito('regular');

    // pdf-lib's subsetter produces a Carlito subset whose text still extracts correctly but
    // renders nearly blank, so the whole file must go in. Byte equality is what pins that.
    expect(embedded).toHaveLength(1);
    expect(Buffer.from(embedded[0]!).equals(Buffer.from(source))).toBe(true);
  });

  it('spans several pages when the content does', async () => {
    const { pageCount } = await render(Array.from({ length: 120 }, () => para('line')).join(''));

    expect(pageCount).toBeGreaterThan(1);
  });

  it('honours an explicit page break', async () => {
    const { pageCount } = await render(
      para('a') + para('b', '<w:pPr><w:pageBreakBefore/></w:pPr>'),
    );

    expect(pageCount).toBe(2);
  });

  it('draws a table without throwing', async () => {
    const { bytes, pageCount } = await render(
      `<w:tbl><w:tblGrid><w:gridCol w:w="2880"/><w:gridCol w:w="2880"/></w:tblGrid>
       <w:tr><w:tc><w:tcPr><w:shd w:fill="EEEEEE"/><w:tcBorders><w:top w:val="single" w:sz="8"/></w:tcBorders></w:tcPr>${para('one')}</w:tc>
       <w:tc>${para('two')}</w:tc></w:tr></w:tbl>`,
    );

    expect(pageCount).toBe(1);
    expect(bytes.length).toBeGreaterThan(500);
  });
});

describe('unsupported-feature warnings (T078, FR-016b)', () => {
  it('names headers, footers, and floating images before producing the PDF', async () => {
    const { warnings } = await render(
      '<w:p><w:r><w:drawing/></w:r></w:p><w:sectPr><w:headerReference r:id="h"/></w:sectPr>',
    );

    expect(warnings.map((w) => w.feature)).toEqual(
      expect.arrayContaining(['floating images', 'headers']),
    );
  });

  it('names a font it had to substitute, because line breaks move with it', async () => {
    const { warnings } = await render(
      para('x', '', '<w:rPr><w:rFonts w:ascii="Comic Sans MS"/></w:rPr>'),
    );

    const warning = warnings.find((w) => w.feature === 'unsupported fonts');
    expect(warning?.detail).toContain('Comic Sans MS');
  });

  it('warns when accented characters force a different font', async () => {
    const { warnings } = await render(
      para('Nguy\u1ec5n', '', '<w:rPr><w:rFonts w:ascii="Arial"/></w:rPr>'),
    );

    expect(warnings.map((w) => w.feature)).toContain('font substituted for accented characters');
  });

  it('renders a name the standard fonts cannot encode rather than failing', async () => {
    const { bytes, pageCount } = await render(
      para('\u0141ukasz Nguy\u1ec5n', '', '<w:rPr><w:rFonts w:ascii="Times New Roman"/></w:rPr>'),
    );

    expect(pageCount).toBe(1);
    expect(bytes.length).toBeGreaterThan(500);
  });

  it('reports characters no font can draw instead of crashing', async () => {
    const { warnings, pageCount } = await render(para('good \u597d'));

    expect(warnings.map((w) => w.feature)).toContain('characters no available font can draw');
    expect(pageCount).toBe(1);
  });

  it('says nothing when the template stays inside the supported set', async () => {
    const { warnings } = await render(
      para('Plain', '<w:pPr><w:jc w:val="center"/></w:pPr>', '<w:rPr><w:b/></w:rPr>'),
    );

    expect(warnings).toEqual([]);
  });
});

describe('determinism (T076, FR-011)', () => {
  it('produces byte-identical output for a standard-font document', async () => {
    const body = para('Same every time', '<w:pPr><w:jc w:val="center"/></w:pPr>');

    const first = await render(body);
    const second = await render(body);

    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
  });

  it('produces byte-identical output with an embedded subset font', async () => {
    const body = para('Calibri text', '', '<w:rPr><w:rFonts w:ascii="Calibri"/></w:rPr>');

    const first = await render(body);
    const second = await render(body);

    expect(Buffer.from(first.bytes).equals(Buffer.from(second.bytes))).toBe(true);
  });

  it('pins the dates so nothing carries the time of the run', async () => {
    const text = asText((await render(para('x'))).bytes);

    expect(text).toContain("D:19800101000000Z");
    expect(text).not.toMatch(new RegExp(`D:${new Date().getUTCFullYear()}`));
  });
});
