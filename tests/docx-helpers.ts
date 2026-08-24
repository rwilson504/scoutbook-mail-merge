import { strToU8, zipSync } from 'fflate';

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

export function documentXml(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`;
}

/** A minimal but real .docx — enough for a templating library to open. */
export function makeDocx(body: string): Uint8Array {
  return zipSync(
    {
      '[Content_Types].xml': strToU8(CONTENT_TYPES),
      '_rels/.rels': strToU8(RELS),
      'word/document.xml': strToU8(documentXml(body)),
    },
    { mtime: new Date(1980, 0, 1, 0, 0, 0, 0) },
  );
}

export function paragraph(...runs: string[]): string {
  return `<w:p>${runs.join('')}</w:p>`;
}

export function textRun(text: string, properties = ''): string {
  return `<w:r>${properties}<w:t xml:space="preserve">${text}</w:t></w:r>`;
}

/** The `<w:fldSimple>` encoding Word uses for a straightforward merge field. */
export function simpleMergeField(name: string, display = `«${name}»`): string {
  return `<w:fldSimple w:instr=" MERGEFIELD ${name} \\* MERGEFORMAT ">${textRun(display)}</w:fldSimple>`;
}

/** The begin/separate/end run sequence Word uses once a field has been edited. */
export function complexMergeField(name: string, display = `«${name}»`, properties = ''): string {
  return [
    `<w:r>${properties}<w:fldChar w:fldCharType="begin"/></w:r>`,
    `<w:r>${properties}<w:instrText xml:space="preserve"> MERGEFIELD ${name} \\* MERGEFORMAT </w:instrText></w:r>`,
    `<w:r>${properties}<w:fldChar w:fldCharType="separate"/></w:r>`,
    textRun(display, properties),
    `<w:r>${properties}<w:fldChar w:fldCharType="end"/></w:r>`,
  ].join('');
}

/** An instruction split across several runs, which is what Word actually produces. */
export function splitInstructionMergeField(name: string): string {
  const halves = [` MERGEFIELD ${name.slice(0, 2)}`, `${name.slice(2)} \\* MERGEFORMAT `];
  return [
    '<w:r><w:fldChar w:fldCharType="begin"/></w:r>',
    ...halves.map((part) => `<w:r><w:instrText xml:space="preserve">${part}</w:instrText></w:r>`),
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>',
    textRun(`«${name}»`),
    '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
  ].join('');
}

export const BOLD = '<w:rPr><w:b/></w:rPr>';
