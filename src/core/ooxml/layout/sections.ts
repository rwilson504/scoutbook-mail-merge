import { at, attr, type XmlElement } from '../xml.js';
import { type LayoutWarning, type PageGeometry, twipsToPoints } from './types.js';

/** US Letter portrait with one-inch margins, which is what Word starts from. */
export const DEFAULT_PAGE: PageGeometry = {
  widthPt: 612,
  heightPt: 792,
  marginTopPt: 72,
  marginRightPt: 72,
  marginBottomPt: 72,
  marginLeftPt: 72,
};

function points(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  const twips = Number.parseInt(value, 10);
  return Number.isFinite(twips) ? twipsToPoints(Math.abs(twips)) : fallback;
}

/**
 * Reads the section properties that set page geometry. Only the final `w:sectPr` is used —
 * multiple sections would change geometry mid-document, which the renderer does not reproduce.
 */
export function parseSection(body: XmlElement): {
  page: PageGeometry;
  warnings: LayoutWarning[];
} {
  const warnings: LayoutWarning[] = [];
  const sections = [...body.children].filter(
    (node): node is XmlElement => 'name' in node && node.name === 'w:sectPr',
  );

  const sectPr = sections.at(-1);
  if (!sectPr) return { page: DEFAULT_PAGE, warnings };

  if (sections.length > 1) {
    warnings.push({
      feature: 'multiple sections',
      detail: 'page size and margins from the last section are used throughout',
    });
  }

  const size = at(sectPr, 'w:pgSz');
  const margins = at(sectPr, 'w:pgMar');

  let widthPt = points(attr(size, 'w:w'), DEFAULT_PAGE.widthPt);
  let heightPt = points(attr(size, 'w:h'), DEFAULT_PAGE.heightPt);

  // Word records landscape as an orientation flag; some writers omit it and just swap w and h.
  if (attr(size, 'w:orient') === 'landscape' && widthPt < heightPt) {
    [widthPt, heightPt] = [heightPt, widthPt];
  }

  if (at(sectPr, 'w:cols') && Number.parseInt(attr(at(sectPr, 'w:cols'), 'w:num') ?? '1', 10) > 1) {
    warnings.push({ feature: 'multiple columns', detail: 'text is laid out in a single column' });
  }

  for (const [name, feature] of [
    ['w:headerReference', 'headers'],
    ['w:footerReference', 'footers'],
  ] as const) {
    if (at(sectPr, name)) warnings.push({ feature, detail: 'omitted from the PDF' });
  }

  return {
    page: {
      widthPt,
      heightPt,
      marginTopPt: points(attr(margins, 'w:top'), DEFAULT_PAGE.marginTopPt),
      marginRightPt: points(attr(margins, 'w:right'), DEFAULT_PAGE.marginRightPt),
      marginBottomPt: points(attr(margins, 'w:bottom'), DEFAULT_PAGE.marginBottomPt),
      marginLeftPt: points(attr(margins, 'w:left'), DEFAULT_PAGE.marginLeftPt),
    },
    warnings,
  };
}

export function contentWidth(page: PageGeometry): number {
  return page.widthPt - page.marginLeftPt - page.marginRightPt;
}

export function contentHeight(page: PageGeometry): number {
  return page.heightPt - page.marginTopPt - page.marginBottomPt;
}
