import { unzipSync, zipSync, strFromU8, strToU8 } from 'fflate';
import { rewriteMergeFields } from '../../core/ooxml/merge-fields.js';

const DOCUMENT_PARTS = /^word\/(document|header\d*|footer\d*)\.xml$/;

export interface NormalizedTemplate {
  bytes: Uint8Array;
  mergeFieldCount: number;
}

/**
 * Converts Word merge fields to text tokens across every document part, so the templating
 * library sees a single placeholder syntax (FR-017a). The zip is rebuilt at a fixed date for
 * the same reason the outputs are — see adapters/archive/deterministic.
 */
export function normalizeTemplate(bytes: Uint8Array): NormalizedTemplate {
  const entries = unzipSync(bytes);
  let mergeFieldCount = 0;

  for (const [name, content] of Object.entries(entries)) {
    if (!DOCUMENT_PARTS.test(name)) continue;

    const result = rewriteMergeFields(strFromU8(content));
    if (result.count === 0) continue;

    mergeFieldCount += result.count;
    entries[name] = strToU8(result.xml);
  }

  if (mergeFieldCount === 0) return { bytes, mergeFieldCount: 0 };

  return { bytes: zipSync(entries, { mtime: new Date(1980, 0, 1, 0, 0, 0, 0), level: 6 }), mergeFieldCount };
}
