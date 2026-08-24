import { zipSync } from 'fflate';

export const ZIP_MIME = 'application/zip';

/** The same fixed date the other writers use — see ./deterministic. */
const FIXED_MTIME = new Date(1980, 0, 1, 0, 0, 0, 0);

export interface ArchiveEntry {
  name: string;
  bytes: Uint8Array;
}

/** One download rather than a burst of them (FR-015a). */
export function buildArchive(entries: ArchiveEntry[]): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  for (const entry of entries) files[entry.name] = entry.bytes;

  return zipSync(files, { mtime: FIXED_MTIME, level: 6 });
}
