import type { MemberRecord } from '../core/model/member-record.js';
import type { LayoutWarning } from '../core/ooxml/layout/types.js';
import type { TemplateInspection } from '../adapters/docx/inspect-template.js';
import { memberFilenames, mergedOutputBase } from '../core/summary/filenames.js';

export const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const PDF_MIME = 'application/pdf';
export const ZIP_MIME = 'application/zip';

export type OutputFormat = 'word' | 'pdf' | 'both';
export type Granularity = 'combined' | 'per-member';

export interface OutputFile {
  readonly name: string;
  readonly bytes: Uint8Array;
  readonly mime: string;
}

export interface OutputNamingContext {
  readonly reportTypeName: string;
  readonly templateName: string;
}

/**
 * Measured 2026-08-26 against the award-card starter: one per-member PDF is about 0.9 MB and takes
 * about 350 ms, because the font is embedded whole in each file (R8, R16). Both scale linearly with
 * member count, which is what makes a large per-member PDF run impractical rather than merely slow.
 */
const PDF_BYTES_EACH = 0.9 * 1024 * 1024;
const PDF_MS_EACH = 350;

/**
 * Above roughly this many members the archive passes ~45 MB and the run passes ~20 seconds, which
 * is the point where a leader deserves to be told before it starts rather than after (FR-015c).
 */
export const PER_MEMBER_PDF_WARNING_THRESHOLD = 50;

export interface ProductionEstimate {
  readonly megabytes: number;
  readonly seconds: number;
}

export function estimatePerMemberPdf(members: number): ProductionEstimate {
  return {
    megabytes: Math.round((members * PDF_BYTES_EACH) / 1024 / 1024),
    seconds: Math.round((members * PDF_MS_EACH) / 1000),
  };
}

/** Whether the leader should be warned before this combination is produced (FR-015c). */
export function needsSizeWarning(
  format: OutputFormat,
  granularity: Granularity,
  members: number,
): boolean {
  const wantsPdf = format === 'pdf' || format === 'both';
  return wantsPdf && granularity === 'per-member' && members > PER_MEMBER_PDF_WARNING_THRESHOLD;
}

/**
 * The document libraries are imported here rather than at module scope so a leader who only wants
 * a spreadsheet never downloads them — pdf-lib alone is most of the application's weight.
 */
export async function inspectTemplateLazily(bytes: Uint8Array): Promise<TemplateInspection> {
  const { inspectTemplate } = await import('../adapters/docx/inspect-template.js');
  return inspectTemplate(bytes);
}

export async function inspectForPdfLazily(bytes: Uint8Array): Promise<readonly LayoutWarning[]> {
  const { inspectForPdf } = await import('../adapters/pdf/docx-to-pdf.js');
  return inspectForPdf(bytes);
}

/** Members whose card a template's fixed heights will spoil, split by how (FR-016d, FR-016f). */
export interface UnfitMembers {
  readonly clipped: readonly (readonly number[])[];
  readonly overlapped: readonly (readonly number[])[];
}

/**
 * Identifies members by source rows before any PDF is produced (FR-016d, FR-016f, FR-024).
 * Each member is measured on its own: a fixed height is judged against that
 * member's own content, so one that overflows does so whichever granularity the leader picked.
 */
export async function findUnfitMembers(
  inspection: TemplateInspection,
  members: readonly MemberRecord[],
): Promise<UnfitMembers> {
  const { mergeOne } = await import('../adapters/docx/merge-docx.js');
  const { resolveAdaptiveAwardFontSizes } =
    await import('../adapters/docx/adaptive-award-fonts.js');
  const { findUnfitDocuments } = await import('../adapters/pdf/docx-to-pdf.js');

  const awardFontSizesPt = await resolveAdaptiveAwardFontSizes(inspection, members);
  const documents = await Promise.all(members.map((member, index) =>
    mergeOne(inspection, member, { awardFontSizePt: awardFontSizesPt?.[index] }),
  ));
  const fit = await findUnfitDocuments(documents);

  return {
    clipped: members.filter((_, index) => fit[index]?.clipped).map((member) => member.sourceRowIndexes),
    overlapped: members.filter((_, index) => fit[index]?.overlapped).map((member) => member.sourceRowIndexes),
  };
}

export async function produceOutput(
  inspection: TemplateInspection,
  members: readonly MemberRecord[],
  format: OutputFormat,
  granularity: Granularity,
  naming: OutputNamingContext,
): Promise<OutputFile> {
  const wantsWord = format === 'word' || format === 'both';
  const wantsPdf = format === 'pdf' || format === 'both';
  const baseName = mergedOutputBase(naming.reportTypeName, naming.templateName);

  const { mergeCombined, mergeOne } = await import('../adapters/docx/merge-docx.js');
  const { resolveAdaptiveAwardFontSizes } =
    await import('../adapters/docx/adaptive-award-fonts.js');
  const toPdf = wantsPdf ? (await import('../adapters/pdf/docx-to-pdf.js')).docxToPdf : undefined;
  const awardFontSizesPt = await resolveAdaptiveAwardFontSizes(inspection, members);

  if (granularity === 'combined' && format !== 'both') {
    const docx = await mergeCombined(inspection, members, { awardFontSizesPt });

    return wantsPdf
      ? { name: `${baseName}.pdf`, bytes: (await toPdf!(docx)).bytes, mime: PDF_MIME }
      : { name: `${baseName}.docx`, bytes: docx, mime: DOCX_MIME };
  }

  const files: OutputFile[] = [];

  if (granularity === 'combined') {
    const docx = await mergeCombined(inspection, members, { awardFontSizesPt });
    files.push({ name: `${baseName}.docx`, bytes: docx, mime: DOCX_MIME });
    files.push({ name: `${baseName}.pdf`, bytes: (await toPdf!(docx)).bytes, mime: PDF_MIME });
  } else {
    const docxNames = memberFilenames(members, 'docx');
    const pdfNames = memberFilenames(members, 'pdf');

    for (const [index, member] of members.entries()) {
      const docx = await mergeOne(inspection, member, { awardFontSizePt: awardFontSizesPt?.[index] });
      if (wantsWord) files.push({ name: docxNames[index]!, bytes: docx, mime: DOCX_MIME });
      if (wantsPdf) {
        files.push({ name: pdfNames[index]!, bytes: (await toPdf!(docx)).bytes, mime: PDF_MIME });
      }
    }
  }

  const { buildArchive } = await import('../adapters/archive/zip.js');

  return {
    name: `${baseName}.zip`,
    bytes: buildArchive(files.map(({ name, bytes }) => ({ name, bytes }))),
    mime: ZIP_MIME,
  };
}
