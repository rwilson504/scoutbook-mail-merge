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
const ITEM_STYLE =
  '<w:rPr><w:rStyle w:val="ScoutbookAdaptiveAwardStandard"/><w:sz w:val="24"/></w:rPr>';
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

function cell(width: number, content: string, fill?: string, counterclockwise = false): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${fill ? `<w:shd w:fill="${fill}"/>` : ''}${counterclockwise ? '<w:textDirection w:val="btLr"/>' : ''}</w:tcPr>${content}</w:tc>`;
}

/**
 * One card per table row, so several fit on a sheet. The record block tags sit in different
 * cells of the row because that is what makes the loop repeat the row rather than the cell
 * contents — see contracts/template-authoring.md.
 */
function cardBody(height = CARD_HEIGHT, colorful = false): string {
  const nameStyle = colorful
    ? '<w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="155E55"/></w:rPr>'
    : NAME_STYLE;
  return `<w:tbl>
<w:tblPr><w:tblW w:w="0" w:type="auto"/>${BORDER}</w:tblPr>
<w:tblGrid><w:gridCol w:w="4320"/><w:gridCol w:w="5040"/></w:tblGrid>
<w:tr>
${height}
${cell(
  4320,
  para(run('{#members}') + run('{FirstName} {LastName}', nameStyle)) + para(run('{Den}', DEN_STYLE)),
  colorful ? 'E6F2EC' : undefined,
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
}

export const AWARD_CARD_BODY = cardBody();
export const CELEBRATION_CARD_BODY = cardBody(CARD_HEIGHT, true);
export const ROOMY_CARD_BODY = cardBody('<w:trPr><w:trHeight w:val="7080" w:hRule="exact"/></w:trPr>');
export const COMPACT_CARD_BODY = `<w:tbl>
<w:tblPr><w:tblW w:w="10800" w:type="dxa"/><w:tblLayout w:type="fixed"/>${BORDER}<w:tblCaption w:val="scoutbook-compact-two-column-v1"/></w:tblPr>
<w:tblGrid><w:gridCol w:w="5400"/><w:gridCol w:w="5400"/></w:tblGrid>
<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="2808" w:hRule="exact"/></w:trPr>
${cell(5400, para(letterRun('{#members}{FirstName} {LastName}', 22, true), TIGHT) + para(letterRun('{Den}', 16), TIGHT) + para(adaptiveLetterRun('{#items}{label}', 18, 'Compact') + lineRun('{/items}', adaptiveRunProperties(18, 'Compact')), TIGHT), undefined, true)}
${cell(5400, para(letterRun('{/members}', 2), CLOSER))}
</w:tr></w:tbl>
${para(letterRun('', 2), CLOSER)}
<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720"/></w:sectPr>`;
function letterRun(text: string, size = 22, bold = false, color = '222222'): string {
  return run(text, `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="${size}"/>${bold ? '<w:b/>' : ''}<w:color w:val="${color}"/></w:rPr>`);
}
function adaptiveRunProperties(size: number, profile = 'Standard'): string {
  return `<w:rPr><w:rStyle w:val="ScoutbookAdaptiveAward${profile}"/><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="${size}"/></w:rPr>`;
}
function adaptiveLetterRun(text: string, size: number, profile = 'Standard'): string {
  return run(text, adaptiveRunProperties(size, profile));
}
const LETTER_SPACING = '<w:pPr><w:spacing w:before="0" w:after="240"/></w:pPr>';
export const RECOGNITION_LETTER_BODY =
  para(letterRun('Celebrating your achievements', 36, true, '155E55'), LETTER_SPACING) +
  para(letterRun('{FirstName} {LastName}', 28, true)) +
  para(letterRun('{Den}', 22, false, '555555'), LETTER_SPACING) +
  para(letterRun('Congratulations on the awards you have earned. Your effort and commitment deserve recognition.'), LETTER_SPACING) +
  para(letterRun('Your achievements', 22, true)) +
  para(adaptiveLetterRun('{#items}{label}', 24) + `<w:r>${adaptiveRunProperties(24)}<w:br/><w:t>{/items}</w:t></w:r>`, LETTER_SPACING) +
  para(letterRun('Keep exploring, learning, and doing your best.')) +
  '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/></w:sectPr>';
