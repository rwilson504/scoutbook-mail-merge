export interface MergeFieldRewrite {
  xml: string;
  /** How many Word merge fields were converted, for the per-kind counts in FR-017b. */
  count: number;
}

/** `<w:fldSimple w:instr=" MERGEFIELD FirstName \* MERGEFORMAT ">...</w:fldSimple>` */
const SIMPLE_FIELD = /<w:fldSimple\b[^>]*w:instr="([^"]*)"[^>]*(?:\/>|>[\s\S]*?<\/w:fldSimple>)/g;

/** A begin/separate/end run sequence carrying the instruction in `<w:instrText>`. */
const COMPLEX_FIELD =
  /<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*?fldCharType="begin"[\s\S]*?fldCharType="end"[\s\S]*?<\/w:r>/g;

const INSTR_TEXT = /<w:instrText\b[^>]*>([\s\S]*?)<\/w:instrText>/g;
const RUN_PROPERTIES = /<w:rPr\b[\s\S]*?<\/w:rPr>/;
const MERGEFIELD_NAME = /\bMERGEFIELD\s+"?([^"\\\s]+)"?/i;

/**
 * Word stores merge fields as field codes, not text, so no browser templating library can see
 * them. Rewriting both encodings into plain `{Name}` runs up front means the rest of the pipeline
 * only ever deals with one placeholder syntax (FR-017a).
 *
 * Anything that is not a MERGEFIELD — page numbers, a table of contents — is left untouched.
 */
export function rewriteMergeFields(xml: string): MergeFieldRewrite {
  let count = 0;

  const afterComplex = xml.replace(COMPLEX_FIELD, (field) => {
    const instruction = collectInstructionText(field);
    const name = MERGEFIELD_NAME.exec(instruction)?.[1];
    if (!name) return field;

    count += 1;
    return textRun(name, RUN_PROPERTIES.exec(field)?.[0]);
  });

  const afterSimple = afterComplex.replace(SIMPLE_FIELD, (field, instruction: string) => {
    const name = MERGEFIELD_NAME.exec(instruction)?.[1];
    if (!name) return field;

    count += 1;
    return textRun(name, RUN_PROPERTIES.exec(field)?.[0]);
  });

  return { xml: afterSimple, count };
}

/** Word may split one instruction across several `<w:instrText>` runs. */
function collectInstructionText(field: string): string {
  let instruction = '';
  for (const match of field.matchAll(INSTR_TEXT)) instruction += match[1] ?? '';
  return decodeEntities(instruction);
}

/** Formatting lives on the run, so it is carried over or the placeholder loses its styling. */
function textRun(name: string, runProperties: string | undefined): string {
  return `<w:r>${runProperties ?? ''}<w:t xml:space="preserve">{${name}}</w:t></w:r>`;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}
