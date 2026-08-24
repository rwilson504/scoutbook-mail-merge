import { packageDocx } from '../adapters/docx/package-docx.js';
import { AWARD_CARD_BODY } from './purchase-order-award-card.js';

export interface StarterTemplate {
  id: string;
  displayName: string;
  description: string;
  reportTypeIds: string[];
  build: () => Uint8Array;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'purchase-order-award-card',
    displayName: 'Award cards',
    description: "One card per scout listing what they earned — several cards to a sheet.",
    reportTypeIds: ['advancement-item-purchase-order'],
    build: () => packageDocx(AWARD_CARD_BODY),
  },
];

/** Only starters that suit the identified report are offered (FR-014b, FR-014f). */
export function startersForReportType(reportTypeId: string | null): StarterTemplate[] {
  if (!reportTypeId) return [];
  return STARTER_TEMPLATES.filter((t) => t.reportTypeIds.includes(reportTypeId));
}

export function findStarter(id: string): StarterTemplate | undefined {
  return STARTER_TEMPLATES.find((t) => t.id === id);
}

/**
 * A remembered starter id may name a template a later build no longer ships, so it is dropped in
 * favour of the first one that suits the report rather than leaving nothing selected (FR-030).
 */
export function resolveStarter(
  id: string | null,
  reportTypeId: string | null,
): StarterTemplate | undefined {
  const suitable = startersForReportType(reportTypeId);
  const remembered = id === null ? undefined : suitable.find((t) => t.id === id);

  return remembered ?? suitable[0];
}
