import { packageDocx } from '../adapters/docx/package-docx.js';
import { AWARD_CARD_BODY, CELEBRATION_CARD_BODY, ROOMY_CARD_BODY, RECOGNITION_LETTER_BODY, COMPACT_CARD_BODY } from './purchase-order-award-card.js';

export interface StarterTemplate {
  id: string;
  displayName: string;
  description: string;
  reportTypeIds: string[];
  peoplePerPage: number;
  previewPath: string;
  build: () => Uint8Array;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    id: 'purchase-order-compact',
    displayName: 'Compact ten-up',
    description: 'Small landscape cards, two across and five down.',
    reportTypeIds: ['advancement-item-purchase-order'],
    peoplePerPage: 10,
    previewPath: 'template-previews/purchase-order-compact.png',
    build: () => packageDocx(COMPACT_CARD_BODY),
  },
  {
    id: 'purchase-order-award-card',
    displayName: 'Simple four-up',
    description: 'Black-and-white award cards.',
    reportTypeIds: ['advancement-item-purchase-order'],
    peoplePerPage: 4,
    previewPath: 'template-previews/purchase-order-award-card.png',
    build: () => packageDocx(AWARD_CARD_BODY),
  },
  {
    id: 'purchase-order-celebration',
    displayName: 'Colorful four-up',
    description: 'Green accents and a softly shaded name panel.',
    reportTypeIds: ['advancement-item-purchase-order'],
    peoplePerPage: 4,
    previewPath: 'template-previews/purchase-order-celebration.png',
    build: () => packageDocx(CELEBRATION_CARD_BODY),
  },
  {
    id: 'purchase-order-roomy',
    displayName: 'Roomy two-up',
    description: 'Half-page cards with more room for awards.',
    reportTypeIds: ['advancement-item-purchase-order'],
    peoplePerPage: 2,
    previewPath: 'template-previews/purchase-order-roomy.png',
    build: () => packageDocx(ROOMY_CARD_BODY),
  },
  {
    id: 'purchase-order-letter',
    displayName: 'Recognition letter',
    description: 'A personal letter with a full list of achievements.',
    reportTypeIds: ['advancement-item-purchase-order'],
    peoplePerPage: 1,
    previewPath: 'template-previews/purchase-order-letter.png',
    build: () => packageDocx(RECOGNITION_LETTER_BODY),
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
