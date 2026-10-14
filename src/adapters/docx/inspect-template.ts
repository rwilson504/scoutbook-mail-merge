import { TemplateHandler } from 'easy-template-x';
import { strFromU8, unzipSync } from 'fflate';
import {
  isItemListTag,
  isRecordBlockTag,
  matchItemField,
  matchMemberField,
  normalizePlaceholder,
} from '../../core/ooxml/match-placeholders.js';
import { normalizeTemplate } from './normalize-template.js';

export interface TemplateInspection {
  bytes: Uint8Array;
  /** 'record-block' places several members per sheet; otherwise one member per document. */
  layout: 'one-per-page' | 'record-block';
  hasItemListSection: boolean;
  memberTagNames: string[];
  itemTagNames: string[];
  unmatchedPlaceholders: string[];
  placeholderCounts: { mergeField: number; textToken: number };
  adaptiveAwardFontSizesPt?: readonly number[];
}

/**
 * Reads the template without rendering it, so unmatched placeholders and the detected layout
 * can be reported before any output is produced (FR-013f, FR-017, SC-005).
 */
export async function inspectTemplate(templateBytes: Uint8Array): Promise<TemplateInspection> {
  const normalized = normalizeTemplate(templateBytes);
  const documentXml = strFromU8(unzipSync(normalized.bytes)['word/document.xml']!);
  const handler = new TemplateHandler();
  const tags = await handler.parseTags(toBlobLike(normalized.bytes));

  const names = [...new Set(tags.map((tag) => tag.name).filter((name): name is string => !!name))];

  const layout = names.some(isRecordBlockTag) ? 'record-block' : 'one-per-page';
  const hasItemListSection = names.some(isItemListTag);

  const memberTagNames: string[] = [];
  const itemTagNames: string[] = [];
  const unmatchedPlaceholders: string[] = [];

  // Inside an item list section a bare `{name}` means the item, not the member.
  const itemScopeNames = new Set(names.filter((n) => matchItemField(n) !== null));

  for (const name of names) {
    if (isRecordBlockTag(name) || isItemListTag(name)) continue;

    if (matchMemberField(name)) {
      memberTagNames.push(name);
      continue;
    }
    if (hasItemListSection && itemScopeNames.has(name)) {
      itemTagNames.push(name);
      continue;
    }
    unmatchedPlaceholders.push(name);
  }

  const adaptiveAwardFontSizesPt = documentXml.includes('ScoutbookAdaptiveAwardCompact')
    ? [9, 8, 7]
    : documentXml.includes('ScoutbookAdaptiveAwardStandard')
      ? [12, 11, 10, 9, 8]
      : undefined;

  return {
    bytes: normalized.bytes,
    layout,
    hasItemListSection,
    memberTagNames,
    itemTagNames,
    unmatchedPlaceholders,
    placeholderCounts: {
      mergeField: normalized.mergeFieldCount,
      textToken: Math.max(0, countPlaceholders(names) - normalized.mergeFieldCount),
    },
    ...(adaptiveAwardFontSizesPt === undefined ? {} : { adaptiveAwardFontSizesPt }),
  };
}

function countPlaceholders(names: string[]): number {
  return names.filter((name) => !isRecordBlockTag(name) && !isItemListTag(name)).length;
}

/** easy-template-x accepts a Blob, Buffer, or ArrayBuffer. */
export function toBlobLike(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export { normalizePlaceholder };
