import { describe, expect, it } from 'vitest';
import { parseLayout } from '../../src/core/ooxml/layout/index.js';
import { paginate, type FontLookup } from '../../src/core/ooxml/layout/measure.js';
import type { Paragraph, Table } from '../../src/core/ooxml/layout/types.js';

/** Every glyph is half its point size wide, so expected widths are arithmetic. */
const fonts: FontLookup = () => ({
  widthOfText: (text, sizePt) => text.length * sizePt * 0.5,
  lineHeight: (sizePt) => sizePt * 1.2,
  ascent: (sizePt) => sizePt * 0.95,
});

function doc(body: string, numberingXml?: string) {
  return parseLayout({
    documentXml: `<w:document><w:body>${body}</w:body></w:document>`,
    ...(numberingXml === undefined ? {} : { numberingXml }),
  });
}

function para(runs: string, properties = ''): string {
  return `<w:p>${properties}${runs}</w:p>`;
}

function run(text: string, properties = ''): string {
  return `<w:r>${properties}<w:t xml:space="preserve">${text}</w:t></w:r>`;
}

const paragraphs = (result: ReturnType<typeof doc>): Paragraph[] =>
  result.blocks.filter((b): b is Paragraph => b.kind === 'paragraph');

describe('counterclockwise cell text (T165, FR-014i)', () => {
  it.each(['tbRl', 'btLr'])('warns rather than silently ignoring unsupported direction or row sizing: %s', (direction) => {
    const layout = doc(`<w:tbl><w:tr><w:tc><w:tcPr><w:textDirection w:val="${direction}"/></w:tcPr>${para(run('Name'))}</w:tc></w:tr></w:tbl>`);
    expect(layout.warnings.map((warning) => warning.feature)).toContain('cell text direction');
  });

  it('wraps against the short card edge and rotates underline strokes with text', () => {
    const layout = doc(`<w:tbl><w:tblGrid><w:gridCol w:w="5400"/></w:tblGrid>
      <w:tr><w:trPr><w:trHeight w:val="2808" w:hRule="exact"/></w:trPr>
      <w:tc><w:tcPr><w:tcW w:w="5400" w:type="dxa"/><w:textDirection w:val="btLr"/></w:tcPr>
      ${para(run('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', '<w:rPr><w:u/></w:rPr>'))}</w:tc></w:tr></w:tbl>`);
    const output = paginate(layout, fonts);
    const { texts, lines } = output.pages[0]!;
    expect(texts).toHaveLength(2);
    expect(texts[1]!.xPt).toBeGreaterThan(texts[0]!.xPt);
    expect(texts[1]!.baselinePt).toBe(texts[0]!.baselinePt);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(line.x1).toBe(line.x2);
      expect(line.y2).toBeLessThan(line.y1);
    }
    expect(output.clipped).toBe(false);
  });

  it('rotates the whole block bottom-to-top and advances paragraphs toward the right', () => {
    const layout = doc(`<w:tbl><w:tblGrid><w:gridCol w:w="5400"/></w:tblGrid>
      <w:tr><w:trPr><w:trHeight w:val="2808" w:hRule="exact"/></w:trPr>
      <w:tc><w:tcPr><w:tcW w:w="5400" w:type="dxa"/><w:textDirection w:val="btLr"/></w:tcPr>
      ${para(run('Name'))}${para(run('Den'))}${para(run('Awards'))}</w:tc></w:tr></w:tbl>`);
    const table = layout.blocks[0] as Table;
    expect(table.rows[0]!.cells[0]).toMatchObject({ textDirection: 'btLr' });
    const output = paginate(layout, fonts);
    const texts = output.pages[0]!.texts;
    expect(texts.map((text) => text.text)).toEqual(['Name', 'Den', 'Awards']);
    for (const text of texts) expect(text).toMatchObject({ rotationDegrees: 90 });
    expect(texts[1]!.xPt).toBeGreaterThan(texts[0]!.xPt);
    expect(texts[2]!.xPt).toBeGreaterThan(texts[1]!.xPt);
    expect(texts[0]!.baselinePt).toBeCloseTo(72 + 140.4 - 5.4);
    expect(output.clipped).toBe(false);
  });
});

describe('page geometry (T069)', () => {
  it('defaults to Letter portrait with one-inch margins', () => {
    expect(doc(para(run('hi'))).page).toEqual({
      widthPt: 612,
      heightPt: 792,
      marginTopPt: 72,
      marginRightPt: 72,
      marginBottomPt: 72,
      marginLeftPt: 72,
    });
  });

  it('reads page size and margins in twips', () => {
    const page = doc(
      '<w:sectPr><w:pgSz w:w="15840" w:h="12240"/><w:pgMar w:top="720" w:right="360" w:bottom="720" w:left="360"/></w:sectPr>',
    ).page;

    expect(page.widthPt).toBe(792);
    expect(page.heightPt).toBe(612);
    expect(page.marginLeftPt).toBe(18);
    expect(page.marginTopPt).toBe(36);
  });

  it('swaps dimensions when landscape is flagged but not applied', () => {
    const page = doc('<w:sectPr><w:pgSz w:w="12240" w:h="15840" w:orient="landscape"/></w:sectPr>').page;

    expect(page.widthPt).toBe(792);
    expect(page.heightPt).toBe(612);
  });

  it('warns about headers, footers, and columns rather than drawing them (FR-016b)', () => {
    const result = doc(
      '<w:sectPr><w:headerReference r:id="h"/><w:footerReference r:id="f"/><w:cols w:num="2"/></w:sectPr>',
    );

    expect(result.warnings.map((w) => w.feature)).toEqual([
      'footers',
      'headers',
      'multiple columns',
    ]);
  });
});

describe('paragraphs and runs (T070)', () => {
  it('reads bold, italic, underline, size, colour, and family', () => {
    const properties =
      '<w:rPr><w:rFonts w:ascii="Arial"/><w:b/><w:i/><w:u w:val="single"/><w:sz w:val="28"/><w:color w:val="ff0000"/></w:rPr>';
    const [paragraph] = paragraphs(doc(para(run('styled', properties))));

    expect(paragraph!.runs[0]).toMatchObject({
      text: 'styled',
      fontFamily: 'Arial',
      sizePt: 14,
      bold: true,
      italic: true,
      underline: true,
      color: 'FF0000',
    });
  });

  it('treats an explicitly disabled toggle as off', () => {
    const [paragraph] = paragraphs(doc(para(run('x', '<w:rPr><w:b w:val="0"/></w:rPr>'))));

    expect(paragraph!.runs[0]?.bold).toBe(false);
  });

  it('reads alignment, spacing, and indent', () => {
    const properties =
      '<w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="240" w:line="360"/><w:ind w:left="720" w:firstLine="360"/></w:pPr>';
    const [paragraph] = paragraphs(doc(para(run('x'), properties)));

    expect(paragraph).toMatchObject({
      alignment: 'center',
      spaceBeforePt: 6,
      spaceAfterPt: 12,
      lineSpacing: 1.5,
      indentLeftPt: 36,
      indentFirstLinePt: 18,
    });
  });

  it('leaves automatic colour as the default rather than inventing one', () => {
    const [paragraph] = paragraphs(doc(para(run('x', '<w:rPr><w:color w:val="auto"/></w:rPr>'))));

    expect(paragraph!.runs[0]?.color).toBe('000000');
  });

  it('pulls text out of hyperlinks', () => {
    const [paragraph] = paragraphs(doc(para(`<w:hyperlink r:id="x">${run('link')}</w:hyperlink>`)));

    expect(paragraph!.runs.map((r) => r.text).join('')).toBe('link');
  });

  it('names unsupported run content instead of dropping it silently (FR-016b)', () => {
    const result = doc(para('<w:r><w:drawing/></w:r>' + run('after')));

    expect(result.warnings.map((w) => w.feature)).toContain('floating images');
    expect(paragraphs(result)[0]!.runs.map((r) => r.text).join('')).toBe('after');
  });

  it('reports tracked changes but still renders the insertion', () => {
    const result = doc(para(`<w:ins>${run('added')}</w:ins>`));

    expect(result.warnings.map((w) => w.feature)).toContain('tracked changes');
    expect(paragraphs(result)[0]!.runs.map((r) => r.text).join('')).toBe('added');
  });

  it('reports each unsupported feature once', () => {
    const result = doc(para('<w:r><w:drawing/></w:r>') + para('<w:r><w:drawing/></w:r>'));

    expect(result.warnings.filter((w) => w.feature === 'floating images')).toHaveLength(1);
  });
});

describe('page breaks (T073)', () => {
  it('splits on an explicit break', () => {
    const result = doc(para(run('a')) + para('<w:r><w:br w:type="page"/></w:r>' + run('b')));

    expect(result.blocks.map((b) => b.kind)).toEqual(['paragraph', 'page-break', 'paragraph']);
  });

  it('splits on pageBreakBefore', () => {
    const result = doc(para(run('a')) + para(run('b'), '<w:pPr><w:pageBreakBefore/></w:pPr>'));

    expect(result.blocks.map((b) => b.kind)).toEqual(['paragraph', 'page-break', 'paragraph']);
  });

  it('ignores a break before any content, which would leave a blank first page', () => {
    const result = doc(para(run('a'), '<w:pPr><w:pageBreakBefore/></w:pPr>'));

    expect(result.blocks.map((b) => b.kind)).toEqual(['paragraph']);
  });
});

describe('tables (T071)', () => {
  const table = doc(
    `<w:tbl><w:tblGrid><w:gridCol w:w="2880"/><w:gridCol w:w="2880"/></w:tblGrid>
     <w:tr>
       <w:tc><w:tcPr><w:shd w:fill="EEEEEE"/><w:tcBorders><w:top w:val="single" w:sz="8"/></w:tcBorders></w:tcPr>${para(run('one'))}</w:tc>
       <w:tc><w:tcPr><w:gridSpan w:val="1"/></w:tcPr>${para(run('two'))}</w:tc>
     </w:tr></w:tbl>`,
  ).blocks[0] as Table;

  it('reads the column grid in points', () => {
    expect(table.columnWidthsPt).toEqual([144, 144]);
  });

  it('reads cell shading and border thickness in eighths of a point', () => {
    expect(table.rows[0]!.cells[0]!.shading).toBe('EEEEEE');
    expect(table.rows[0]!.cells[0]!.borders.top).toBe(1);
    expect(table.rows[0]!.cells[0]!.borders.bottom).toBe(0);
  });

  it('keeps cell content as blocks', () => {
    const cell = table.rows[0]!.cells[1]!;
    const [paragraph] = cell.blocks.filter((b): b is Paragraph => b.kind === 'paragraph');

    expect(paragraph!.runs[0]?.text).toBe('two');
    expect(cell.widthPt).toBe(144);
  });

  it('sums the grid across a spanned cell', () => {
    const spanned = doc(
      `<w:tbl><w:tblGrid><w:gridCol w:w="1440"/><w:gridCol w:w="1440"/></w:tblGrid>
       <w:tr><w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr>${para(run('wide'))}</w:tc></w:tr></w:tbl>`,
    ).blocks[0] as Table;

    expect(spanned.rows[0]!.cells[0]!.widthPt).toBe(144);
  });
});

describe('lists (T072)', () => {
  const numbering = `<w:numbering>
    <w:abstractNum w:abstractNumId="0">
      <w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val=""/><w:pPr><w:ind w:left="360"/></w:pPr></w:lvl>
    </w:abstractNum>
    <w:abstractNum w:abstractNumId="1">
      <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="360"/></w:pPr></w:lvl>
      <w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%1.%2"/><w:pPr><w:ind w:left="720"/></w:pPr></w:lvl>
    </w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
    <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
  </w:numbering>`;

  const listItem = (numId: string, level = 0): string =>
    para(run('item'), `<w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr></w:pPr>`);

  it('marks a bulleted item with a bullet at the level indent', () => {
    const [paragraph] = paragraphs(doc(listItem('1'), numbering));

    expect(paragraph!.marker).toEqual({ text: '\u2022', indentPt: 18 });
  });

  it('numbers a decimal list in order', () => {
    const items = paragraphs(doc(listItem('2') + listItem('2') + listItem('2'), numbering));

    expect(items.map((p) => p.marker?.text)).toEqual(['1.', '2.', '3.']);
  });

  it('renders a nested level against its parent counter', () => {
    const items = paragraphs(doc(listItem('2') + listItem('2', 1) + listItem('2', 1), numbering));

    expect(items.map((p) => p.marker?.text)).toEqual(['1.', '1.a', '1.b']);
  });

  it('restarts the nested level when the parent advances', () => {
    const items = paragraphs(
      doc(listItem('2') + listItem('2', 1) + listItem('2') + listItem('2', 1), numbering),
    );

    expect(items.map((p) => p.marker?.text)).toEqual(['1.', '1.a', '2.', '2.a']);
  });

  it('still marks a list when numbering.xml is missing', () => {
    const [paragraph] = paragraphs(doc(listItem('1')));

    expect(paragraph!.marker?.text).toBe('\u2022');
  });
});

describe('line breaking and pagination (T074)', () => {
  it('wraps at the content width', () => {
    // 10pt text, 5pt per character, 468pt of content width => 93 characters per line.
    const words = Array.from({ length: 40 }, () => 'wwwww').join(' ');
    const result = paginate(
      doc(para(run(words, '<w:rPr><w:sz w:val="20"/></w:rPr>'))),
      fonts,
    );

    const baselines = new Set(result.pages[0]!.texts.map((t) => t.baselinePt));
    expect(baselines.size).toBe(3);
  });

  it('starts a new page when content runs past the bottom margin', () => {
    const many = Array.from({ length: 70 }, () => para(run('line'))).join('');
    const result = paginate(doc(many), fonts);

    expect(result.pages.length).toBeGreaterThan(1);
    expect(result.overflowed).toBe(false);
  });

  it('honours an explicit page break even with room left', () => {
    const result = paginate(doc(para(run('a')) + para(run('b'), '<w:pPr><w:pageBreakBefore/></w:pPr>')), fonts);

    expect(result.pages).toHaveLength(2);
    expect(result.pages[1]!.texts[0]?.text).toBe('b');
  });

  it('centres and right-aligns within the content width', () => {
    const centred = paginate(doc(para(run('abcd'), '<w:pPr><w:jc w:val="center"/></w:pPr>')), fonts);
    const right = paginate(doc(para(run('abcd'), '<w:pPr><w:jc w:val="right"/></w:pPr>')), fonts);

    // 4 characters at 11pt => 22pt wide, in 468pt of content width.
    expect(centred.pages[0]!.texts[0]!.xPt).toBeCloseTo(72 + (468 - 22) / 2, 5);
    expect(right.pages[0]!.texts[0]!.xPt).toBeCloseTo(72 + 468 - 22, 5);
  });

  it('breaks a word too long for the line rather than letting it overflow', () => {
    const result = paginate(doc(para(run('w'.repeat(200)))), fonts);
    const widest = Math.max(
      ...result.pages[0]!.texts.map((t) => t.xPt + t.text.length * t.style.sizePt * 0.5),
    );

    expect(widest).toBeLessThanOrEqual(612 - 72 + 0.001);
  });

  it('keeps every character when it breaks a long word', () => {
    const word = 'w'.repeat(200);
    const result = paginate(doc(para(run(word))), fonts);
    const drawn = result.pages.flatMap((p) => p.texts).map((t) => t.text).join('');

    expect(drawn).toBe(word);
  });

  it('keeps every character of a word that only just overflows', () => {
    // 468pt of content width at 5pt per character is 93 characters per line.
    for (const length of [92, 93, 94, 95, 186, 187]) {
      const word = 'w'.repeat(length);
      const result = paginate(doc(para(run(word, '<w:rPr><w:sz w:val="20"/></w:rPr>'))), fonts);
      const drawn = result.pages.flatMap((p) => p.texts).map((t) => t.text).join('');

      expect(drawn, `length ${length}`).toBe(word);
    }
  });

  it('keeps every character of a wrapped two-word line', () => {
    const text = 'Felix Northcott';
    const result = paginate(
      doc(
        `<w:tbl><w:tblGrid><w:gridCol w:w="2660"/></w:tblGrid><w:tr><w:tc>${para(
          run(text, '<w:rPr><w:b/><w:sz w:val="32"/></w:rPr>'),
        )}</w:tc></w:tr></w:tbl>`,
      ),
      fonts,
    );
    const drawn = result.pages.flatMap((p) => p.texts).map((t) => t.text).join('');

    expect(drawn.replace(/\s+/g, '')).toBe(text.replace(/\s+/g, ''));
  });

  it('draws a rule under underlined text', () => {
    const result = paginate(doc(para(run('x', '<w:rPr><w:u w:val="single"/></w:rPr>'))), fonts);

    expect(result.pages[0]!.lines).toHaveLength(1);
  });

  it('draws cell shading and borders, and places cell text inside the padding', () => {
    const result = paginate(
      doc(
        `<w:tbl><w:tblGrid><w:gridCol w:w="2880"/></w:tblGrid><w:tr><w:tc>
         <w:tcPr><w:shd w:fill="DDDDDD"/><w:tcBorders><w:top w:val="single" w:sz="8"/><w:left w:val="single" w:sz="8"/></w:tcBorders></w:tcPr>
         ${para(run('cell'))}</w:tc></w:tr></w:tbl>`,
      ),
      fonts,
    );

    const page = result.pages[0]!;
    expect(page.rects[0]).toMatchObject({ xPt: 72, yPt: 72, widthPt: 144, color: 'DDDDDD' });
    expect(page.lines).toHaveLength(2);
    expect(page.texts[0]!.xPt).toBeCloseTo(77.4, 5);
  });

  it('grows a row to fit the tallest cell', () => {
    const long = Array.from({ length: 12 }, () => 'word').join(' ');
    const result = paginate(
      doc(
        `<w:tbl><w:tblGrid><w:gridCol w:w="1440"/><w:gridCol w:w="1440"/></w:tblGrid><w:tr>
         <w:tc>${para(run('short'))}</w:tc><w:tc>${para(run(long))}</w:tc></w:tr>
         <w:tr><w:tc>${para(run('next'))}</w:tc><w:tc>${para(run('next'))}</w:tc></w:tr></w:tbl>`,
      ),
      fonts,
    );

    const rows = result.pages[0]!.texts.filter((t) => t.text === 'next');
    // The second row starts below a first row that had to wrap onto several lines.
    expect(rows[0]!.baselinePt).toBeGreaterThan(72 + 13.2 * 2);
  });

  it('places the list marker to the left of the text', () => {
    const numbering =
      '<w:numbering><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:pPr><w:ind w:left="360"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
    const result = paginate(
      doc(para(run('item'), '<w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>'), numbering),
      fonts,
    );

    const [marker, text] = result.pages[0]!.texts;
    expect(marker!.text).toBe('1. ');
    expect(marker!.xPt).toBeLessThan(text!.xPt);
    expect(text!.xPt).toBe(90);
  });

  it('lays out the same document identically every time (FR-011)', () => {
    const source = doc(para(run('a')) + para(run('b'.repeat(300))));

    expect(JSON.stringify(paginate(source, fonts))).toBe(JSON.stringify(paginate(source, fonts)));
  });
});

describe('table row height (T120, T121, T122)', () => {
  /** One 2-inch column, so a row's height is the only thing under test. */
  function rowDoc(lines: number, rowProperties = '') {
    const cell = Array.from({ length: lines }, (_, index) => para(run(`line ${index}`))).join('');

    return doc(
      `<w:tbl><w:tblGrid><w:gridCol w:w="2880"/></w:tblGrid>` +
        `<w:tr>${rowProperties}<w:tc>${cell}</w:tc></w:tr></w:tbl>` +
        para(run('after')),
    );
  }

  /** The paragraph after the table starts at the row's bottom, so it reports the row height. */
  const afterBaseline = (result: ReturnType<typeof paginate>): number =>
    result.pages[0]!.texts.at(-1)!.baselinePt;

  const height = (val: number, rule: string): string =>
    `<w:trPr><w:trHeight w:val="${val}" w:hRule="${rule}"/></w:trPr>`;

  it('reads the height and its rule off the row (FR-016c)', () => {
    const [table] = rowDoc(1, height(1440, 'exact')).blocks as Table[];

    // 1440 twips is one inch.
    expect(table!.rows[0]).toMatchObject({ heightPt: 72, heightRule: 'exact' });
    expect((rowDoc(1).blocks[0] as Table).rows[0]).toMatchObject({ heightRule: 'auto' });
  });

  it('grows a row set to at least a height when the content needs more room (FR-016c)', () => {
    const short = afterBaseline(paginate(rowDoc(1, height(1440, 'atLeast')), fonts));
    const tall = afterBaseline(paginate(rowDoc(12, height(1440, 'atLeast')), fonts));

    expect(tall).toBeGreaterThan(short);
  });

  it('holds a row set to an exact height whatever the content (FR-016c)', () => {
    const short = afterBaseline(paginate(rowDoc(1, height(1440, 'exact')), fonts));
    const tall = afterBaseline(paginate(rowDoc(12, height(1440, 'exact')), fonts));

    expect(tall).toBe(short);
  });

  it('clips what will not fit an exact row and says so (FR-016d)', () => {
    const held = paginate(rowDoc(12, height(1440, 'exact')), fonts);
    const grown = paginate(rowDoc(12, height(1440, 'atLeast')), fonts);

    expect(held.clipped).toBe(true);
    expect(held.pages[0]!.texts.length).toBeGreaterThan(0);
    expect(held.pages[0]!.texts.length).toBeLessThan(grown.pages[0]!.texts.length);
  });

  it('does not report clipping when the content fits (FR-016d)', () => {
    expect(paginate(rowDoc(1, height(1440, 'exact')), fonts).clipped).toBe(false);
    expect(paginate(rowDoc(12, height(1440, 'atLeast')), fonts).clipped).toBe(false);
  });
});

/**
 * The rules Word applies to a line rather than a row. Ignoring them let a template that renders
 * unreadably in Word look perfectly fine in the PDF, which is the disagreement FR-016e forbids.
 */
describe('fixed line spacing (T150, T151, T152)', () => {
  const lineSpacing = (val: number, rule: string): string =>
    `<w:pPr><w:spacing w:line="${val}" w:lineRule="${rule}"/></w:pPr>`;

  /** Two lines, so the gap between their baselines is the line advance under test. */
  function twoLines(properties = ''): ReturnType<typeof doc> {
    // The break belongs inside a run; as a direct child of <w:p> it is not valid and is ignored.
    const second = '<w:r><w:br/><w:t xml:space="preserve">second</w:t></w:r>';
    return doc(para(run('first') + second, properties));
  }

  const baselineGap = (source: ReturnType<typeof doc>): number => {
    const texts = paginate(source, fonts).pages[0]!.texts;
    return texts[1]!.baselinePt - texts[0]!.baselinePt;
  };

  it('reads the line height and its rule off the paragraph (FR-016e)', () => {
    // 1440 twips is one inch.
    expect(paragraphs(twoLines(lineSpacing(1440, 'exact')))[0]).toMatchObject({
      lineHeightPt: 72,
      lineRule: 'exact',
    });
    expect(paragraphs(twoLines())[0]).toMatchObject({ lineRule: 'auto' });
  });

  it('holds a line set to an exact height, whether that is larger or smaller (FR-016e)', () => {
    expect(baselineGap(twoLines(lineSpacing(1440, 'exact')))).toBeCloseTo(72, 5);
    expect(baselineGap(twoLines(lineSpacing(20, 'exact')))).toBeCloseTo(1, 5);
  });

  it('grows a line set to at least a height only when its own text is taller (FR-016e)', () => {
    expect(baselineGap(twoLines(lineSpacing(1440, 'atLeast')))).toBeCloseTo(72, 5);
    // 20 twips is 1pt, far under the natural line, so the text wins.
    expect(baselineGap(twoLines(lineSpacing(20, 'atLeast')))).toBeGreaterThan(1);
  });

  it('reports lines that will print on top of each other (FR-016f)', () => {
    expect(paginate(twoLines(lineSpacing(20, 'exact')), fonts).overlapped).toBe(true);
  });

  it('reports no overlap when the stated height clears the text (FR-016f)', () => {
    expect(paginate(twoLines(lineSpacing(1440, 'exact')), fonts).overlapped).toBe(false);
    expect(paginate(twoLines(lineSpacing(20, 'atLeast')), fonts).overlapped).toBe(false);
    expect(paginate(twoLines(), fonts).overlapped).toBe(false);
  });
});
