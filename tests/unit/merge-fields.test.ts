import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { rewriteMergeFields } from '../../src/core/ooxml/merge-fields.js';
import { normalizeTemplate } from '../../src/adapters/docx/normalize-template.js';
import {
  BOLD,
  complexMergeField,
  documentXml,
  makeDocx,
  paragraph,
  simpleMergeField,
  splitInstructionMergeField,
  textRun,
} from '../docx-helpers.js';

/** FR-017a: Word merge fields and typed tokens must both work, in the same template. */
describe('merge field normalization', () => {
  it('rewrites a simple field to a text token', () => {
    const xml = documentXml(paragraph(simpleMergeField('FirstName')));
    const result = rewriteMergeFields(xml);

    expect(result.count).toBe(1);
    expect(result.xml).toContain('{FirstName}');
    expect(result.xml).not.toContain('fldSimple');
    expect(result.xml).not.toContain('«FirstName»');
  });

  it('rewrites a complex begin/separate/end field', () => {
    const xml = documentXml(paragraph(complexMergeField('LastName')));
    const result = rewriteMergeFields(xml);

    expect(result.count).toBe(1);
    expect(result.xml).toContain('{LastName}');
    expect(result.xml).not.toContain('fldChar');
    expect(result.xml).not.toContain('instrText');
  });

  it('handles an instruction split across several runs', () => {
    const result = rewriteMergeFields(documentXml(paragraph(splitInstructionMergeField('FirstName'))));

    expect(result.count).toBe(1);
    expect(result.xml).toContain('{FirstName}');
  });

  it('keeps the run formatting so the placeholder does not lose its styling', () => {
    const result = rewriteMergeFields(documentXml(paragraph(complexMergeField('Den', '«Den»', BOLD))));

    expect(result.xml).toContain('<w:b/>');
    expect(result.xml).toContain('{Den}');
  });

  it('leaves typed tokens untouched', () => {
    const xml = documentXml(paragraph(textRun('{FirstName} earned:')));
    const result = rewriteMergeFields(xml);

    expect(result.count).toBe(0);
    expect(result.xml).toBe(xml);
  });

  it('converts both kinds in one template and leaves the typed token alone', () => {
    const xml = documentXml(
      paragraph(simpleMergeField('FirstName'), textRun(' '), complexMergeField('LastName')) +
        paragraph(textRun('{Den}')),
    );
    const result = rewriteMergeFields(xml);

    expect(result.count).toBe(2);
    for (const token of ['{FirstName}', '{LastName}', '{Den}']) expect(result.xml).toContain(token);
  });

  it('rewrites several fields in one paragraph without swallowing the text between them', () => {
    const xml = documentXml(
      paragraph(complexMergeField('FirstName'), textRun(' and '), complexMergeField('LastName')),
    );
    const result = rewriteMergeFields(xml);

    expect(result.count).toBe(2);
    expect(result.xml).toContain(' and ');
  });

  it('leaves a field that is not a MERGEFIELD alone', () => {
    const pageField = [
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>',
      '<w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>',
      '<w:r><w:fldChar w:fldCharType="separate"/></w:r>',
      textRun('1'),
      '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
    ].join('');
    const result = rewriteMergeFields(documentXml(paragraph(pageField)));

    expect(result.count).toBe(0);
    expect(result.xml).toContain('PAGE');
  });

  it('decodes an escaped instruction', () => {
    const xml = documentXml(
      paragraph(
        '<w:r><w:fldChar w:fldCharType="begin"/></w:r>' +
          '<w:r><w:instrText xml:space="preserve"> MERGEFIELD &quot;Den&quot; </w:instrText></w:r>' +
          '<w:r><w:fldChar w:fldCharType="end"/></w:r>',
      ),
    );
    expect(rewriteMergeFields(xml).xml).toContain('{Den}');
  });
});

describe('template normalization through the zip', () => {
  it('rewrites merge fields inside a real docx package', () => {
    const docx = makeDocx(paragraph(simpleMergeField('FirstName'), complexMergeField('LastName')));
    const result = normalizeTemplate(docx);

    expect(result.mergeFieldCount).toBe(2);

    const document = strFromU8(unzipSync(result.bytes)['word/document.xml']!);
    expect(document).toContain('{FirstName}');
    expect(document).toContain('{LastName}');
  });

  it('returns the original bytes untouched when there is nothing to rewrite', () => {
    const docx = makeDocx(paragraph(textRun('{FirstName}')));
    const result = normalizeTemplate(docx);

    expect(result.mergeFieldCount).toBe(0);
    expect(result.bytes).toBe(docx);
  });

  it('keeps the package openable', () => {
    const result = normalizeTemplate(makeDocx(paragraph(simpleMergeField('Den'))));
    const entries = unzipSync(result.bytes);

    expect(Object.keys(entries).sort()).toEqual(['[Content_Types].xml', '_rels/.rels', 'word/document.xml']);
  });
});
