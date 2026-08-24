import { at, childElements, parseXml, type XmlElement } from '../xml.js';
import { parseParagraph } from './paragraphs.js';
import { NO_NUMBERING, NumberingState, parseNumbering, type NumberingDefinitions } from './lists.js';
import { parseTable } from './tables.js';
import { DEFAULT_PAGE, parseSection } from './sections.js';
import type { Block, LayoutDocument, LayoutWarning } from './types.js';

/** Constructs the renderer does not reproduce, named so the leader can decide what to do. */
const UNSUPPORTED_BLOCKS: Readonly<Record<string, string>> = {
  'w:sdt': 'content controls',
  'w:bookmarkStart': '',
  'w:bookmarkEnd': '',
  'w:proofErr': '',
  'w:commentRangeStart': 'comments',
  'w:commentRangeEnd': 'comments',
};

function readBlocks(
  container: XmlElement,
  numbering: NumberingState,
  warnings: LayoutWarning[],
): Block[] {
  const blocks: Block[] = [];

  for (const child of childElements(container)) {
    if (child.name === 'w:p') {
      const paragraph = parseParagraph(child, numbering, warnings);

      if (paragraph.pageBreakBefore && blocks.length > 0) blocks.push({ kind: 'page-break' });
      blocks.push(paragraph);
      continue;
    }

    if (child.name === 'w:tbl') {
      blocks.push(parseTable(child, numbering, warnings, readBlocks));
      continue;
    }

    if (child.name === 'w:sdt') {
      // Content controls wrap real content; render what is inside rather than dropping it.
      warnings.push({ feature: 'content controls' });
      const content = at(child, 'w:sdtContent');
      if (content) blocks.push(...readBlocks(content, numbering, warnings));
      continue;
    }

    const feature = UNSUPPORTED_BLOCKS[child.name];
    if (feature) warnings.push({ feature });
  }

  return blocks;
}

function dedupe(warnings: readonly LayoutWarning[]): LayoutWarning[] {
  const seen = new Map<string, LayoutWarning>();
  for (const warning of warnings) {
    const key = `${warning.feature}|${warning.detail ?? ''}`;
    if (!seen.has(key)) seen.set(key, warning);
  }
  return [...seen.values()].sort((a, b) => a.feature.localeCompare(b.feature));
}

export interface ParseLayoutInput {
  readonly documentXml: string;
  readonly numberingXml?: string;
}

export function parseLayout({ documentXml, numberingXml }: ParseLayoutInput): LayoutDocument {
  const root = parseXml(documentXml);
  const body = root.name === 'w:body' ? root : at(root, 'w:body');

  if (!body) return { page: DEFAULT_PAGE, blocks: [], warnings: [] };

  let definitions: NumberingDefinitions = NO_NUMBERING;
  if (numberingXml) {
    try {
      definitions = parseNumbering(parseXml(numberingXml));
    } catch {
      definitions = NO_NUMBERING;
    }
  }

  const warnings: LayoutWarning[] = [];
  const blocks = readBlocks(body, new NumberingState(definitions), warnings);
  const section = parseSection(body);

  return {
    page: section.page,
    blocks,
    warnings: dedupe([...section.warnings, ...warnings]),
  };
}

export * from './types.js';
export { contentHeight, contentWidth, DEFAULT_PAGE } from './sections.js';
