import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined, mergeOne } from '../../src/adapters/docx/merge-docx.js';
import { buildArchive } from '../../src/adapters/archive/zip.js';
import { memberFilenames } from '../../src/core/summary/filenames.js';
import { runSample } from '../helpers.js';
import { complexMergeField, makeDocx, paragraph, simpleMergeField, textRun } from '../docx-helpers.js';

function docText(bytes: Uint8Array): string {
  const xml = strFromU8(unzipSync(bytes)['word/document.xml']!);
  return xml
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

const cardTemplate = makeDocx(
  paragraph(textRun('{#members}')) +
    paragraph(textRun('{FirstName} {LastName} — {Den}')) +
    paragraph(textRun('{#items}'), textRun('{label}'), textRun('{/items}')) +
    paragraph(textRun('{/members}')),
);

describe('template inspection', () => {
  it('detects a record block and an item list section (FR-013f)', async () => {
    const inspection = await inspectTemplate(cardTemplate);

    expect(inspection.layout).toBe('record-block');
    expect(inspection.hasItemListSection).toBe(true);
  });

  it('reports one member per page when there is no record block (FR-013d)', async () => {
    const inspection = await inspectTemplate(makeDocx(paragraph(textRun('{FirstName}'))));
    expect(inspection.layout).toBe('one-per-page');
  });

  it('names placeholders it cannot match, before merging (FR-017)', async () => {
    const inspection = await inspectTemplate(makeDocx(paragraph(textRun('{FirstName} {PackNumber}'))));

    expect(inspection.unmatchedPlaceholders).toEqual(['PackNumber']);
    expect(inspection.memberTagNames).toEqual(['FirstName']);
  });

  it('counts merge fields and typed tokens separately (FR-017b)', async () => {
    const inspection = await inspectTemplate(
      makeDocx(paragraph(simpleMergeField('FirstName'), complexMergeField('LastName'), textRun('{Den}'))),
    );

    expect(inspection.placeholderCounts).toEqual({ mergeField: 2, textToken: 1 });
  });

  it('matches placeholders regardless of casing and spacing', async () => {
    const inspection = await inspectTemplate(makeDocx(paragraph(textRun('{first name} {LAST_NAME}'))));
    expect(inspection.unmatchedPlaceholders).toEqual([]);
  });
});

describe('merging', () => {
  it('fills one block per member and lists their items (FR-013a, FR-013c)', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(cardTemplate);
    const text = docText(await mergeCombined(inspection, members.slice(0, 3)));

    for (const member of members.slice(0, 3)) {
      expect(text).toContain(`${member.firstName} ${member.lastName}`);
      for (const item of member.items) expect(text).toContain(item.name);
    }
  });

  it('renders a member with many items and one with few, without stray entries (FR-013b)', async () => {
    const { members } = runSample();
    const most = [...members].sort((a, b) => b.items.length - a.items.length)[0]!;
    const fewest = [...members].sort((a, b) => a.items.length - b.items.length)[0]!;

    const inspection = await inspectTemplate(cardTemplate);
    const text = docText(await mergeCombined(inspection, [most, fewest]));

    expect(text).not.toContain('{');
    expect(text).not.toContain('undefined');
  });

  it('leaves the uploaded template untouched (FR-014)', async () => {
    const { members } = runSample();
    const original = Uint8Array.from(cardTemplate);

    const inspection = await inspectTemplate(cardTemplate);
    await mergeCombined(inspection, members.slice(0, 2));

    expect(Buffer.from(cardTemplate).equals(Buffer.from(original))).toBe(true);
  });

  it('produces byte-identical output on repeat runs (FR-011)', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(cardTemplate);

    const first = await mergeCombined(inspection, members.slice(0, 5));
    const second = await mergeCombined(await inspectTemplate(cardTemplate), members.slice(0, 5));

    expect(Buffer.from(first).equals(Buffer.from(second))).toBe(true);
  });

  it('fills a merge-field template just like a typed-token one (FR-017a)', async () => {
    const { members } = runSample();
    const template = makeDocx(
      paragraph(textRun('{#members}')) +
        paragraph(simpleMergeField('FirstName'), textRun(' '), complexMergeField('LastName')) +
        paragraph(textRun('{/members}')),
    );

    const text = docText(await mergeCombined(await inspectTemplate(template), [members[0]!]));
    expect(text).toContain(`${members[0]!.firstName} ${members[0]!.lastName}`);
    expect(text).not.toContain('«');
  });

  it('produces one document per member for per-member delivery', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(cardTemplate);
    const doc = await mergeOne(inspection, members[0]!);

    expect(docText(doc)).toContain(members[0]!.firstName);
    expect(docText(doc)).not.toContain(members[1]!.lastName);
  });
});

describe('archive and filenames', () => {
  it('names files from the member record (FR-015b)', () => {
    const { members } = runSample();
    const names = memberFilenames(members.slice(0, 3), 'docx');

    expect(names.every((n) => n.endsWith('.docx'))).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it('keeps colliding names distinct rather than overwriting', () => {
    const twins = [
      { firstName: 'Jane', lastName: 'Doe' },
      { firstName: 'Jane', lastName: 'Doe' },
      { firstName: 'Jane', lastName: 'Doe' },
    ] as never[];

    expect(memberFilenames(twins, 'docx')).toEqual(['doe-jane.docx', 'doe-jane-2.docx', 'doe-jane-3.docx']);
  });

  it('bundles per-member documents into a single archive (FR-015a)', async () => {
    const { members } = runSample();
    const inspection = await inspectTemplate(cardTemplate);
    const chosen = members.slice(0, 3);

    const names = memberFilenames(chosen, 'docx');
    const entries = await Promise.all(
      chosen.map(async (member, i) => ({ name: names[i]!, bytes: await mergeOne(inspection, member) })),
    );

    const archive = buildArchive(entries);
    expect(Object.keys(unzipSync(archive)).sort()).toEqual([...names].sort());
  });

  it('produces a byte-identical archive on repeat runs (FR-011)', () => {
    const entries = [{ name: 'a.txt', bytes: new TextEncoder().encode('hello') }];
    expect(Buffer.from(buildArchive(entries)).equals(Buffer.from(buildArchive(entries)))).toBe(true);
  });
});
