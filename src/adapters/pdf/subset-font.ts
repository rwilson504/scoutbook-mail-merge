import fontkit from '@pdf-lib/fontkit';

/**
 * Cuts a font down to the characters a document actually draws, then puts back the tables
 * fontkit's subsetter drops. `createSubset` emits only the glyph outlines and metrics, because it
 * is built for a PDF writer that supplies its own encoding; pdf-lib's non-subset path instead
 * resolves characters through the font's own `cmap`, so the subset needs one to be usable here.
 *
 * This deliberately avoids pdf-lib's `subset: true`, whose glyph-id wiring loses most of the marks
 * on the page while still validating (R8, R16). The glyph data fontkit produces is sound — the
 * outlines and offset table agree — so only the lookup tables have to be rebuilt.
 */

interface GlyphLike {
  readonly id: number;
}

interface SubsetStreamLike {
  on: (event: string, callback: (chunk: Uint8Array) => void) => SubsetStreamLike;
}

interface SubsetLike {
  includeGlyph: (glyph: GlyphLike) => number;
  encodeStream: () => SubsetStreamLike;
}

interface FontLike {
  hasGlyphForCodePoint: (codePoint: number) => boolean;
  glyphForCodePoint: (codePoint: number) => GlyphLike;
  createSubset: () => SubsetLike;
}

const TAG_SIZE = 4;
const RECORD_SIZE = 16;
const CHECKSUM_MAGIC = 0xb1b0afba;

function readTables(bytes: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint16(4);
  const tables = new Map<string, Uint8Array>();

  for (let i = 0; i < count; i += 1) {
    const at = 12 + i * RECORD_SIZE;
    const tag = String.fromCharCode(...bytes.subarray(at, at + TAG_SIZE));
    const offset = view.getUint32(at + 8);
    const length = view.getUint32(at + 12);
    tables.set(tag, bytes.subarray(offset, offset + length));
  }

  return tables;
}

function checksum(table: Uint8Array): number {
  let sum = 0;
  // Trailing bytes of an unpadded table are read as if zero-filled, per the OpenType spec.
  for (let i = 0; i < table.length; i += 4) {
    sum =
      (sum +
        (((table[i] ?? 0) << 24) |
          ((table[i + 1] ?? 0) << 16) |
          ((table[i + 2] ?? 0) << 8) |
          (table[i + 3] ?? 0))) >>>
      0;
  }
  return sum;
}

/**
 * One segment per character rather than packed ranges: subset glyph ids are handed out in the
 * order glyphs are first seen, so they do not run parallel to code points and cannot be expressed
 * as a delta over a range.
 */
function buildCmap(mapping: ReadonlyMap<number, number>): Uint8Array {
  const codes = [...mapping.keys()].filter((c) => c <= 0xffff).sort((a, b) => a - b);
  const segCount = codes.length + 1; // the required 0xFFFF terminator
  const subtableLength = 16 + segCount * 8;
  const bytes = new Uint8Array(12 + subtableLength);
  const view = new DataView(bytes.buffer);

  view.setUint16(0, 0);
  view.setUint16(2, 1);
  view.setUint16(4, 3); // Windows
  view.setUint16(6, 1); // Unicode BMP
  view.setUint32(8, 12);

  const base = 12;
  const entrySelector = Math.floor(Math.log2(segCount));
  view.setUint16(base, 4);
  view.setUint16(base + 2, subtableLength);
  view.setUint16(base + 4, 0);
  view.setUint16(base + 6, segCount * 2);
  view.setUint16(base + 8, 2 ** entrySelector * 2);
  view.setUint16(base + 10, entrySelector);
  view.setUint16(base + 12, segCount * 2 - 2 ** entrySelector * 2);

  const endCodes = base + 14;
  const startCodes = endCodes + segCount * 2 + 2;
  const idDeltas = startCodes + segCount * 2;
  const idRangeOffsets = idDeltas + segCount * 2;

  codes.forEach((code, index) => {
    const glyphId = mapping.get(code)!;
    view.setUint16(endCodes + index * 2, code);
    view.setUint16(startCodes + index * 2, code);
    view.setUint16(idDeltas + index * 2, (glyphId - code) & 0xffff);
    view.setUint16(idRangeOffsets + index * 2, 0);
  });

  view.setUint16(endCodes + codes.length * 2, 0xffff);
  view.setUint16(startCodes + codes.length * 2, 0xffff);
  view.setUint16(idDeltas + codes.length * 2, 1);
  view.setUint16(idRangeOffsets + codes.length * 2, 0);

  return bytes;
}

/** Version 3.0 carries no glyph names, which is what a subset wants — the originals no longer apply. */
function buildPost(original: Uint8Array | undefined): Uint8Array {
  const bytes = new Uint8Array(32);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x00030000);

  if (original && original.length >= 16) {
    const from = new DataView(original.buffer, original.byteOffset, original.byteLength);
    view.setUint32(4, from.getUint32(4)); // italicAngle
    view.setInt16(8, from.getInt16(8)); // underlinePosition
    view.setInt16(10, from.getInt16(10)); // underlineThickness
    view.setUint32(12, from.getUint32(12)); // isFixedPitch
  }

  return bytes;
}

function assemble(tables: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const tags = [...tables.keys()].sort();
  const headerSize = 12 + tags.length * RECORD_SIZE;

  let total = headerSize;
  for (const tag of tags) total += (tables.get(tag)!.length + 3) & ~3;

  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  const entrySelector = Math.floor(Math.log2(tags.length));

  view.setUint32(0, 0x00010000);
  view.setUint16(4, tags.length);
  view.setUint16(6, 2 ** entrySelector * 16);
  view.setUint16(8, entrySelector);
  view.setUint16(10, tags.length * 16 - 2 ** entrySelector * 16);

  let offset = headerSize;
  tags.forEach((tag, index) => {
    const table = tables.get(tag)!;
    const at = 12 + index * RECORD_SIZE;

    for (let i = 0; i < TAG_SIZE; i += 1) bytes[at + i] = tag.charCodeAt(i);
    view.setUint32(at + 4, checksum(table));
    view.setUint32(at + 8, offset);
    view.setUint32(at + 12, table.length);

    bytes.set(table, offset);
    offset += (table.length + 3) & ~3;
  });

  const headIndex = tags.indexOf('head');
  if (headIndex !== -1) {
    const headOffset = view.getUint32(12 + headIndex * RECORD_SIZE + 8);
    view.setUint32(headOffset + 8, 0);
    view.setUint32(headOffset + 8, (CHECKSUM_MAGIC - checksum(bytes)) >>> 0);
  }

  return bytes;
}

function encode(subset: SubsetLike): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const chunks: Uint8Array[] = [];
    subset
      .encodeStream()
      .on('data', (chunk) => chunks.push(chunk))
      .on('end', () => {
        const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const out = new Uint8Array(total);
        let at = 0;
        for (const chunk of chunks) {
          out.set(chunk, at);
          at += chunk.length;
        }
        resolve(out);
      });
  });
}

/**
 * Returns a font carrying only the glyphs `text` needs, still usable through pdf-lib's ordinary
 * `embedFont(..., { subset: false })` path. Returns the original bytes unchanged when no character
 * could be resolved, so a caller never ends up with a font that can draw nothing.
 */
export async function subsetFont(bytes: Uint8Array, text: string): Promise<Uint8Array> {
  const font = fontkit.create(bytes as never) as never as FontLike;
  const subset = font.createSubset();
  const mapping = new Map<number, number>();

  for (const character of new Set(text)) {
    const codePoint = character.codePointAt(0);
    if (codePoint === undefined || !font.hasGlyphForCodePoint(codePoint)) continue;
    mapping.set(codePoint, subset.includeGlyph(font.glyphForCodePoint(codePoint)));
  }

  if (mapping.size === 0) return bytes;

  const tables = readTables(await encode(subset));
  const original = readTables(bytes);

  tables.set('cmap', buildCmap(mapping));
  tables.set('post', buildPost(original.get('post')));

  const name = original.get('name');
  const os2 = original.get('OS/2');
  if (name) tables.set('name', name);
  if (os2) tables.set('OS/2', os2);

  return assemble(tables);
}
