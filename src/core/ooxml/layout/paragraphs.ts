import { at, attr, childElements, isElement, textOf, type XmlElement } from '../xml.js';
import {
  type Alignment,
  DEFAULT_RUN,
  type LayoutWarning,
  type Paragraph,
  type TextRun,
  twipsToPoints,
} from './types.js';
import { markerFor, type NumberingState } from './lists.js';

const ALIGNMENTS: Readonly<Record<string, Alignment>> = {
  left: 'left',
  start: 'left',
  center: 'center',
  centre: 'center',
  right: 'right',
  end: 'right',
  both: 'justify',
  justify: 'justify',
};

/** Word writes an on/off property as the element's presence, optionally negated by `w:val`. */
function toggle(properties: XmlElement | undefined, name: string): boolean {
  const element = at(properties, name);
  if (!element) return false;

  const value = attr(element, 'w:val');
  return value !== '0' && value !== 'false' && value !== 'none';
}

function halfPoints(properties: XmlElement | undefined): number | undefined {
  const raw = attr(at(properties, 'w:sz'), 'w:val');
  if (raw === undefined) return undefined;

  const half = Number.parseFloat(raw);
  return Number.isFinite(half) ? half / 2 : undefined;
}

function colorOf(properties: XmlElement | undefined): string | undefined {
  const raw = attr(at(properties, 'w:color'), 'w:val');
  if (!raw || raw === 'auto') return undefined;
  return /^[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : undefined;
}

function familyOf(properties: XmlElement | undefined): string | undefined {
  const fonts = at(properties, 'w:rFonts');
  return attr(fonts, 'w:ascii') ?? attr(fonts, 'w:hAnsi') ?? attr(fonts, 'w:cs');
}

export function runProperties(properties: XmlElement | undefined): Omit<TextRun, 'text'> {
  return {
    fontFamily: familyOf(properties) ?? DEFAULT_RUN.fontFamily,
    sizePt: halfPoints(properties) ?? DEFAULT_RUN.sizePt,
    bold: toggle(properties, 'w:b'),
    italic: toggle(properties, 'w:i'),
    underline: toggle(properties, 'w:u'),
    color: colorOf(properties) ?? DEFAULT_RUN.color,
  };
}

const UNSUPPORTED_IN_RUN: Readonly<Record<string, string>> = {
  'w:drawing': 'floating images',
  'w:pict': 'floating images',
  'w:object': 'embedded objects',
  'w:footnoteReference': 'footnotes',
  'w:endnoteReference': 'endnotes',
  'w:fldChar': 'fields other than merge fields',
  'w:instrText': 'fields other than merge fields',
};

/** Splits a run at explicit line breaks so pagination sees them as separate lines. */
function readRun(run: XmlElement, warnings: LayoutWarning[]): TextRun[] {
  const style = runProperties(at(run, 'w:rPr'));
  const pieces: string[] = [''];

  for (const child of childElements(run)) {
    const unsupported = UNSUPPORTED_IN_RUN[child.name];
    if (unsupported) {
      warnings.push({ feature: unsupported });
      continue;
    }

    if (child.name === 'w:t') pieces[pieces.length - 1] += textOf(child);
    else if (child.name === 'w:tab') pieces[pieces.length - 1] += '\t';
    else if (child.name === 'w:br') {
      if (attr(child, 'w:type') === 'page') continue; // handled as a block-level break
      pieces.push('');
    }
  }

  return pieces.map((text) => ({ ...style, text }));
}

export function hasPageBreak(paragraph: XmlElement): boolean {
  for (const run of childElements(paragraph)) {
    if (run.name !== 'w:r') continue;
    for (const child of childElements(run)) {
      if (child.name === 'w:br' && attr(child, 'w:type') === 'page') return true;
    }
  }
  return false;
}

const UNSUPPORTED_IN_PARAGRAPH: Readonly<Record<string, string>> = {
  'w:framePr': 'text frames',
  'w:sdt': 'content controls',
};

export function parseParagraph(
  paragraph: XmlElement,
  numbering: NumberingState,
  warnings: LayoutWarning[],
): Paragraph {
  const properties = at(paragraph, 'w:pPr');
  const runs: TextRun[] = [];

  for (const child of childElements(paragraph)) {
    if (child.name === 'w:r') runs.push(...readRun(child, warnings));
    else if (child.name === 'w:hyperlink') {
      for (const inner of childElements(child)) {
        if (inner.name === 'w:r') runs.push(...readRun(inner, warnings));
      }
    } else if (child.name === 'w:ins' || child.name === 'w:del') {
      warnings.push({ feature: 'tracked changes' });
      if (child.name === 'w:ins') {
        for (const inner of childElements(child)) {
          if (inner.name === 'w:r') runs.push(...readRun(inner, warnings));
        }
      }
    }
  }

  for (const name of Object.keys(UNSUPPORTED_IN_PARAGRAPH)) {
    if (at(properties, name)) warnings.push({ feature: UNSUPPORTED_IN_PARAGRAPH[name]! });
  }

  const spacing = at(properties, 'w:spacing');
  const indent = at(properties, 'w:ind');
  const lineRule = attr(spacing, 'w:lineRule');
  const line = Number.parseFloat(attr(spacing, 'w:line') ?? '');
  const fixed = (lineRule === 'exact' || lineRule === 'atLeast') && Number.isFinite(line);

  return {
    kind: 'paragraph',
    runs,
    alignment: ALIGNMENTS[attr(at(properties, 'w:jc'), 'w:val') ?? ''] ?? 'left',
    spaceBeforePt: twipsToPoints(Number.parseFloat(attr(spacing, 'w:before') ?? '0') || 0),
    spaceAfterPt: twipsToPoints(Number.parseFloat(attr(spacing, 'w:after') ?? '0') || 0),
    // `auto` states line spacing in 240ths of a line; the fixed rules carry twips instead.
    lineSpacing:
      !fixed && Number.isFinite(line) ? Math.max(line / 240, 0.5) : 1,
    ...(fixed ? { lineHeightPt: twipsToPoints(line) } : {}),
    lineRule: fixed ? (lineRule as 'exact' | 'atLeast') : 'auto',
    indentLeftPt: twipsToPoints(Number.parseFloat(attr(indent, 'w:left') ?? '0') || 0),
    indentFirstLinePt: twipsToPoints(Number.parseFloat(attr(indent, 'w:firstLine') ?? '0') || 0),
    ...markerFor(properties, numbering),
    pageBreakBefore: toggle(properties, 'w:pageBreakBefore') || hasPageBreak(paragraph),
  };
}

export function paragraphText(paragraph: Paragraph): string {
  return paragraph.runs.map((run) => run.text).join('');
}

export function isBlank(node: unknown): boolean {
  return !isElement(node as never);
}
