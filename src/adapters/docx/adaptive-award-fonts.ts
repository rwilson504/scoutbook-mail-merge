import type { MemberRecord } from '../../core/model/member-record.js';
import { findUnfitDocuments } from '../pdf/docx-to-pdf.js';
import type { RenderOptions } from '../pdf/render-pdf.js';
import type { TemplateInspection } from './inspect-template.js';
import { mergeOne } from './merge-docx.js';

const decisionCache = new WeakMap<TemplateInspection, WeakMap<MemberRecord, number>>();

export async function resolveAdaptiveAwardFontSizes(
  inspection: TemplateInspection,
  members: readonly MemberRecord[],
  options: RenderOptions = {},
): Promise<readonly number[] | undefined> {
  const candidates = inspection.adaptiveAwardFontSizesPt;
  if (!candidates) return undefined;

  let cached = decisionCache.get(inspection);
  if (!cached) {
    cached = new WeakMap<MemberRecord, number>();
    decisionCache.set(inspection, cached);
  }

  return Promise.all(members.map(async (member) => {
    const prior = cached.get(member);
    if (prior !== undefined) return prior;

    let selected = candidates[candidates.length - 1]!;
    for (const candidate of candidates) {
      const document = await mergeOne(inspection, member, { awardFontSizePt: candidate });
      const [fit] = await findUnfitDocuments([document], options);
      if (fit && !fit.clipped && !fit.overlapped) {
        selected = candidate;
        break;
      }
    }
    cached.set(member, selected);
    return selected;
  }));
}
