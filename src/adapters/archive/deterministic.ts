import { unzipSync, zipSync } from 'fflate';

/**
 * ZIP stores a DOS timestamp and cannot encode anything before 1980, so epoch 0 throws.
 * fflate writes it with local-time getters (getFullYear, getMonth, ...), so this is built from
 * local components on purpose: read back through those same getters it yields identical bytes
 * in every timezone. A UTC-constructed date would land in 1979 west of Greenwich and would make
 * output differ between a laptop and CI.
 */
const FIXED_MTIME = new Date(1980, 0, 1, 0, 0, 0, 0);

/**
 * XLSX, DOCX, and ZIP are all ZIP containers whose entry headers embed a modification time.
 * Left at library defaults every run stamps "now", so no two runs are ever byte-identical and
 * FR-011 fails silently while the output still looks correct. Everything is re-zipped at a
 * fixed date instead.
 */
export function makeDeterministic(bytes: Uint8Array): Uint8Array {
  const entries = unzipSync(bytes);
  return zipSync(entries, { mtime: FIXED_MTIME, level: 6 });
}

export async function deterministicBlob(blob: Blob, type: string): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const normalized = makeDeterministic(bytes);
  return new Blob([normalized as unknown as BlobPart], { type });
}
