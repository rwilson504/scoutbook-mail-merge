import { inflateSync } from 'node:zlib';
import { PDFDocument, PDFName, type PDFPage } from 'pdf-lib';

/** Maps the glyph codes a subset font draws back to characters, via the font's ToUnicode CMap. */
function readCMap(cmap: string): Map<string, string> {
  const map = new Map<string, string>();

  for (const block of cmap.match(/beginbfchar([\s\S]*?)endbfchar/g) ?? []) {
    for (const [, code, value] of block.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      map.set(code!.toLowerCase(), fromUtf16(value!));
    }
  }

  for (const block of cmap.match(/beginbfrange([\s\S]*?)endbfrange/g) ?? []) {
    // Word-form: <lo> <hi> <start>
    const words = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    for (const [, lo, hi, start] of block.matchAll(words)) {
      const from = Number.parseInt(lo!, 16);
      const to = Number.parseInt(hi!, 16);
      const base = Number.parseInt(start!, 16);

      for (let code = from; code <= to; code += 1) {
        map.set(code.toString(16).padStart(lo!.length, '0'), String.fromCodePoint(base + code - from));
      }
    }

    // Array-form: <lo> <hi> [ <v1> <v2> ... ], which pdf-lib emits for non-contiguous runs.
    const arrays = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*\[([^\]]*)\]/g;
    for (const [, lo, , values] of block.matchAll(arrays)) {
      const from = Number.parseInt(lo!, 16);
      let offset = 0;

      for (const [, value] of values!.matchAll(/<([0-9a-fA-F]*)>/g)) {
        map.set((from + offset).toString(16).padStart(lo!.length, '0'), fromUtf16(value!));
        offset += 1;
      }
    }
  }

  return map;
}

function fromUtf16(hex: string): string {
  let out = '';
  for (let i = 0; i < hex.length; i += 4) out += String.fromCharCode(Number.parseInt(hex.slice(i, i + 4), 16));
  return out;
}

interface ByteStream {
  getContents(): Uint8Array;
}

interface Dict {
  get(key: PDFName): unknown;
}

function inflateOrRaw(stream: ByteStream): string {
  const bytes = Buffer.from(stream.getContents());
  try {
    return inflateSync(bytes).toString('latin1');
  } catch {
    return bytes.toString('latin1');
  }
}

function contentOf(pdf: PDFDocument, page: PDFPage): string {
  const contents = page.node.normalizedEntries().Contents as unknown as
    | { asArray?: () => unknown[] }
    | undefined;
  if (!contents) return '';

  const refs = contents.asArray ? contents.asArray() : [contents];

  return refs
    .map((ref) => inflateOrRaw(pdf.context.lookup(ref as never) as unknown as ByteStream))
    .join('');
}

function cmapsFor(pdf: PDFDocument, page: PDFPage): Map<string, Map<string, string>> {
  const byName = new Map<string, Map<string, string>>();
  const fonts = page.node.normalizedEntries().Font;
  if (!fonts) return byName;

  for (const [name, ref] of fonts.entries()) {
    const font = pdf.context.lookup(ref) as unknown as Dict | undefined;
    const toUnicode = font?.get(PDFName.of('ToUnicode'));
    if (!toUnicode) continue;

    const stream = pdf.context.lookup(toUnicode as never) as unknown as ByteStream;
    byName.set(name.asString(), readCMap(inflateOrRaw(stream)));
  }

  return byName;
}

/** Reads back what a page actually draws, so fidelity can be asserted rather than assumed. */
export async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdf = await PDFDocument.load(bytes);

  return pdf.getPages().map((page) => {
    const cmaps = cmapsFor(pdf, page);
    const content = contentOf(pdf, page);
    let current: Map<string, string> | undefined;
    let out = '';

    const tokens = content.matchAll(/(\/[^\s/]+)\s+[\d.]+\s+Tf|<([0-9a-fA-F]+)>\s*Tj/g);

    for (const [, fontName, hex] of tokens) {
      if (fontName) {
        current = cmaps.get(fontName);
        continue;
      }
      if (!hex) continue;

      for (let i = 0; i < hex.length; i += 4) {
        const code = hex.slice(i, i + 4).toLowerCase();
        // A glyph with no ToUnicode entry — a ligature, typically — draws fine but cannot be
        // read back. Marked rather than dropped, so extraction never silently loses text.
        out += current?.get(code) ?? '\uFFFD';
      }
      out += ' ';
    }

    return out.replace(/\s+/g, ' ').trim();
  });
}
