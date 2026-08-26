const BORDER = `<w:tblBorders>
<w:top w:val="single" w:sz="8" w:color="777777"/>
<w:left w:val="single" w:sz="8" w:color="777777"/>
<w:bottom w:val="single" w:sz="8" w:color="777777"/>
<w:right w:val="single" w:sz="8" w:color="777777"/>
<w:insideH w:val="single" w:sz="8" w:color="777777"/>
<w:insideV w:val="single" w:sz="8" w:color="777777"/>
</w:tblBorders>`;

function run(text: string, properties = ''): string {
  return `<w:r>${properties}<w:t xml:space="preserve">${text}</w:t></w:r>`;
}

/** Starts a new line inside the current paragraph rather than starting a new one. */
function lineRun(text: string, properties = ''): string {
  return `<w:r>${properties}<w:br/><w:t xml:space="preserve">${text}</w:t></w:r>`;
}

function para(content: string, properties = ''): string {
  return `<w:p>${properties}${content}</w:p>`;
}

const NAME_STYLE = '<w:rPr><w:b/><w:sz w:val="32"/></w:rPr>';
const DEN_STYLE = '<w:rPr><w:i/><w:sz w:val="22"/><w:color w:val="555555"/></w:rPr>';
const ITEM_STYLE = '<w:rPr><w:sz w:val="22"/></w:rPr>';
const HEADING_STYLE = '<w:rPr><w:b/><w:sz w:val="20"/><w:color w:val="555555"/></w:rPr>';

/** Cards are cut from a shared sheet, so item lines run tight against each other. */
const TIGHT = '<w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>';

/**
 * `{/members}` has to sit in the second cell for the row to repeat, so one paragraph always
 * survives the merge holding nothing but the closing tag. Kept at 1pt with no spacing so the
 * card pays almost nothing for it.
 *
 * Nothing that repeats may share this paragraph. The merge engine gives every repetition after the
 * first the *closing* paragraph's properties, so an item loop closing here would put every award
 * after the first on a 1pt line, stacked on the one before it (FR-013b).
 */
const CLOSER =
  '<w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>' +
  '<w:rPr><w:sz w:val="2"/></w:rPr></w:pPr>';


/**
 * Every card is the same height so a printed sheet cuts on a straight line (FR-014c-i). 3600
 * twips is 2.5in, which divides the printable height into four cards and clears the busiest scout
 * in samples/purchase-order.sample.csv (12 items) with room to spare, so clipping stays well away
 * from the counts a real report produces.
 */
const CARD_HEIGHT = '<w:trPr><w:trHeight w:val="3600" w:hRule="exact"/></w:trPr>';

function cell(width: number, content: string): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${content}</w:tc>`;
}

/**
 * One card per table row, so several fit on a sheet. The record block tags sit in different
 * cells of the row because that is what makes the loop repeat the row rather than the cell
 * contents — see contracts/template-authoring.md.
 */
export const AWARD_CARD_BODY = `<w:tbl>
<w:tblPr><w:tblW w:w="0" w:type="auto"/>${BORDER}</w:tblPr>
<w:tblGrid><w:gridCol w:w="4320"/><w:gridCol w:w="5040"/></w:tblGrid>
<w:tr>
${CARD_HEIGHT}
${cell(
  4320,
  para(run('{#members}') + run('{FirstName} {LastName}', NAME_STYLE)) + para(run('{Den}', DEN_STYLE)),
)}
${cell(
  5040,
  para(
    run('Earned', HEADING_STYLE) +
      run('{#items}') +
      lineRun('{label}', ITEM_STYLE) +
      run('{/items}'),
    TIGHT,
  ) + para(run('{/members}'), CLOSER),
)}
</w:tr>
</w:tbl>
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>`;
