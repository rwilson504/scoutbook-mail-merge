import { TemplateHandler } from 'easy-template-x';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { at, childrenNamed, firstNamed, isElement, parseXml, type XmlNode } from '../../core/ooxml/xml.js';
import type { TemplateData } from 'easy-template-x';
import type { MemberRecord } from '../../core/model/member-record.js';
import { RECORD_BLOCK_TAG, memberData } from '../../core/ooxml/match-placeholders.js';
import { makeDeterministic } from '../archive/deterministic.js';
import type { TemplateInspection } from './inspect-template.js';
import { toBlobLike } from './inspect-template.js';

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

interface CombinedMergeOptions {
  readonly awardFontSizesPt?: readonly number[];
}

interface SingleMergeOptions {
  readonly awardFontSizePt?: number;
}

/**
 * A record block fills successive blocks with successive members, so several cards land on one
 * sheet (FR-013c). Surplus blocks on the final sheet are left empty because the loop simply
 * runs out of data (FR-013e).
 */
export async function mergeCombined(
  inspection: TemplateInspection,
  members: readonly MemberRecord[],
  options: CombinedMergeOptions = {},
): Promise<Uint8Array> {
  if (inspection.layout === 'one-per-page' && members.length > 0) {
    const files = await Promise.all(members.map((member, index) =>
      mergeOne(inspection, member, { awardFontSizePt: options.awardFontSizesPt?.[index] }),
    ));
    const entries = unzipSync(files[0]!);
    const root = parseXml(strFromU8(entries['word/document.xml']!));
    const body = firstNamed(root, 'w:body')!;
    const section = firstNamed(body, 'w:sectPr');
    const children: XmlNode[] = [];
    for (const [index, file] of files.entries()) {
      if (index > 0) children.push(parseXml('<w:p><w:r><w:br w:type="page"/></w:r></w:p>'));
      const memberRoot = parseXml(strFromU8(unzipSync(file)['word/document.xml']!));
      children.push(...firstNamed(memberRoot, 'w:body')!.children.filter(
        (node) => !isElement(node) || node.name !== 'w:sectPr',
      ));
    }
    if (section) children.push(section);
    entries['word/document.xml'] = strToU8(serializeXml({
      ...root,
      children: root.children.map((node) => node === body ? { ...body, children } : node),
    }));
    return makeDeterministic(zipSync(entries));
  }
  const handler = new TemplateHandler();
  const data = {
    [RECORD_BLOCK_TAG]: members.map((member) =>
      memberData(member, inspection.memberTagNames, inspection.itemTagNames),
    ),
  };

  const result = await handler.process(toBlobLike(inspection.bytes), data as TemplateData);
  const sized = applyAdaptiveAwardFontSizes(new Uint8Array(result), options.awardFontSizesPt);
  return makeDeterministic(packCompactCards(sized));
}

function packCompactCards(bytes: Uint8Array): Uint8Array {
  const entries = unzipSync(bytes);
  const root = parseXml(strFromU8(entries['word/document.xml']!));
  let changed = false;
  const transform = (node: XmlNode): XmlNode => {
    if (!isElement(node)) return node;
    if (node.name !== 'w:tbl' || at(node, 'w:tblPr', 'w:tblCaption')?.attrs['w:val'] !== 'scoutbook-compact-two-column-v1') {
      return { ...node, children: node.children.map(transform) };
    }
    changed = true;
    const sourceRows = childrenNamed(node, 'w:tr');
    const cards = sourceRows.map((row) => {
      const cells = childrenNamed(row, 'w:tc');
      return {
        ...cells[0]!,
        children: [
          ...cells[0]!.children,
          ...cells.slice(1).flatMap((cell) => cell.children.filter((child) => !isElement(child) || child.name !== 'w:tcPr')),
        ],
      };
    });
    const rows: XmlNode[] = [];
    for (let index = 0; index < cards.length; index += 2) {
      const row = sourceRows[index]!;
      rows.push({ ...row, children: [
        ...row.children.filter((child) => isElement(child) && child.name === 'w:trPr'),
        cards[index]!,
        cards[index + 1] ?? parseXml('<w:tc><w:tcPr><w:tcW w:w="5400" w:type="dxa"/></w:tcPr><w:p/></w:tc>'),
      ] });
    }
    return { ...node, children: [
      ...node.children.filter((child) => !isElement(child) || child.name !== 'w:tr').map((child) =>
        isElement(child) && child.name === 'w:tblPr'
          ? { ...child, children: child.children.filter((property) => !isElement(property) || property.name !== 'w:tblCaption') }
          : child),
      ...rows,
    ] };
  };
  const packed = transform(root);
  if (!changed) return bytes;
  entries['word/document.xml'] = strToU8(serializeXml(packed));
  return zipSync(entries);
}

function serializeXml(node: XmlNode): string {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  if (!isElement(node)) return escape(node.text);
  const attributes = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escape(value)}"`).join('');
  return `<${node.name}${attributes}>${node.children.map(serializeXml).join('')}</${node.name}>`;
}

/** One document per member, for per-member delivery and for templates with no record block. */
export async function mergeOne(
  inspection: TemplateInspection,
  member: MemberRecord,
  options: SingleMergeOptions = {},
): Promise<Uint8Array> {
  const handler = new TemplateHandler();
  const scoped = memberData(member, inspection.memberTagNames, inspection.itemTagNames);

  // A record-block template still repeats, so give it a single-member list to iterate.
  const data =
    inspection.layout === 'record-block' ? { ...scoped, [RECORD_BLOCK_TAG]: [scoped] } : scoped;

  const result = await handler.process(toBlobLike(inspection.bytes), data as TemplateData);
  const sizes = options.awardFontSizePt === undefined ? undefined : [options.awardFontSizePt];
  return makeDeterministic(packCompactCards(applyAdaptiveAwardFontSizes(new Uint8Array(result), sizes)));
}

function applyAdaptiveAwardFontSizes(
  bytes: Uint8Array,
  sizes: readonly number[] | undefined,
): Uint8Array {
  if (!sizes || sizes.length === 0) return bytes;
  const entries = unzipSync(bytes);
  const document = entries['word/document.xml'];
  if (!document) return bytes;
  const root = parseXml(strFromU8(document));
  const isAdaptiveRun = (node: XmlNode): boolean =>
    isElement(node) && node.name === 'w:r' &&
    at(node, 'w:rPr', 'w:rStyle')?.attrs['w:val']?.startsWith('ScoutbookAdaptiveAward') === true;
  const containsAdaptiveRun = (node: XmlNode): boolean =>
    isAdaptiveRun(node) || (isElement(node) && node.children.some(containsAdaptiveRun));
  const resize = (node: XmlNode, sizePt: number): XmlNode => {
    if (!isElement(node)) return node;
    if (!isAdaptiveRun(node)) return { ...node, children: node.children.map((child) => resize(child, sizePt)) };
    const halfPoints = String(sizePt * 2);
    return {
      ...node,
      children: node.children.map((child) => {
        if (!isElement(child) || child.name !== 'w:rPr') return child;
        const hasSize = child.children.some((property) => isElement(property) && property.name === 'w:sz');
        return {
          ...child,
          children: hasSize
            ? child.children.map((property) =>
              isElement(property) && property.name === 'w:sz'
                ? { ...property, attrs: { ...property.attrs, 'w:val': halfPoints } }
                : property)
            : [...child.children, parseXml(`<w:sz w:val="${halfPoints}"/>`)],
        };
      }),
    };
  };
  let nextSize = 0;
  const transformRows = (node: XmlNode): XmlNode => {
    if (!isElement(node)) return node;
    if (node.name === 'w:tr' && containsAdaptiveRun(node)) {
      const size = sizes[Math.min(nextSize, sizes.length - 1)]!;
      nextSize += 1;
      return resize(node, size);
    }
    return { ...node, children: node.children.map(transformRows) };
  };
  let transformed = transformRows(root);
  if (nextSize === 0 && containsAdaptiveRun(transformed)) transformed = resize(transformed, sizes[0]!);
  entries['word/document.xml'] = strToU8(serializeXml(transformed));
  return zipSync(entries);
}
