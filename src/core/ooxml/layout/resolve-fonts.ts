import {
  fontForText,
  type ResolvedFont,
  styleOf,
  unrenderableCharacters,
} from '../font-map.js';
import type { Block, LayoutDocument, LayoutWarning, TextRun } from './types.js';

export interface FontKey {
  readonly family: ResolvedFont['family'];
  readonly style: ResolvedFont['style'];
}

export interface ResolvedFonts {
  /** The document with every run's family rewritten to the substitute that will draw it. */
  readonly document: LayoutDocument;
  readonly needed: readonly FontKey[];
  readonly warnings: readonly LayoutWarning[];
}

/** Stands in for a character no available font can draw, so the run still renders. */
const REPLACEMENT = '\u2013';

class Collector {
  private readonly needed = new Map<string, FontKey>();
  private readonly familyFallbacks = new Set<string>();
  private readonly characterFallbacks = new Set<string>();
  private readonly dropped = new Set<string>();

  run(run: TextRun): TextRun {
    const missing = unrenderableCharacters(run.text);
    let text = run.text;

    if (missing.length > 0) {
      for (const char of missing) this.dropped.add(char);
      text = [...text].map((char) => (missing.includes(char) ? REPLACEMENT : char)).join('');
    }

    const style = styleOf(run.bold, run.italic);
    const { font, reason } = fontForText(run.fontFamily, style, text);

    if (reason === 'family') this.familyFallbacks.add(run.fontFamily.trim());
    if (reason === 'characters') this.characterFallbacks.add(run.fontFamily.trim());

    this.needed.set(`${font.family}:${font.style}`, { family: font.family, style: font.style });

    return { ...run, text, fontFamily: font.family };
  }

  result(): { needed: FontKey[]; warnings: LayoutWarning[] } {
    const warnings: LayoutWarning[] = [];

    if (this.familyFallbacks.size > 0) {
      warnings.push({
        feature: 'unsupported fonts',
        detail: `${[...this.familyFallbacks].sort().join(', ')} — replaced with the nearest family, so line breaks will differ`,
      });
    }

    if (this.characterFallbacks.size > 0) {
      warnings.push({
        feature: 'font substituted for accented characters',
        detail: `${[...this.characterFallbacks].sort().join(', ')} — some characters are outside the substitute's range, so line breaks will differ`,
      });
    }

    if (this.dropped.size > 0) {
      warnings.push({
        feature: 'characters no available font can draw',
        detail: [...this.dropped].sort().join(' '),
      });
    }

    return {
      needed: [...this.needed.values()].sort((a, b) =>
        `${a.family}:${a.style}`.localeCompare(`${b.family}:${b.style}`),
      ),
      warnings,
    };
  }
}

function walk(blocks: readonly Block[], collector: Collector): Block[] {
  return blocks.map((block) => {
    if (block.kind === 'paragraph') {
      return { ...block, runs: block.runs.map((run) => collector.run(run)) };
    }
    if (block.kind === 'table') {
      return {
        ...block,
        rows: block.rows.map((row) => ({
          ...row,
          cells: row.cells.map((cell) => ({ ...cell, blocks: walk(cell.blocks, collector) })),
        })),
      };
    }
    return block;
  });
}

/**
 * Rewrites font families to the substitutes that will actually draw them, so measurement and
 * drawing agree, and names every substitution the leader should know about (FR-016b).
 */
export function resolveDocumentFonts(document: LayoutDocument): ResolvedFonts {
  const collector = new Collector();
  const blocks = walk(document.blocks, collector);
  const { needed, warnings } = collector.result();

  return {
    document: { ...document, blocks, warnings: [...document.warnings, ...warnings] },
    needed,
    warnings,
  };
}
