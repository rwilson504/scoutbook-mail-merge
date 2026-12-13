import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { describe, it } from 'vitest';
import { inspectTemplate } from '../../src/adapters/docx/inspect-template.js';
import { mergeCombined } from '../../src/adapters/docx/merge-docx.js';
import { resolveAdaptiveAwardFontSizes } from '../../src/adapters/docx/adaptive-award-fonts.js';
import { docxToPdf } from '../../src/adapters/pdf/docx-to-pdf.js';
import { fontFileName } from '../../src/adapters/pdf/load-fonts.js';
import { STARTER_TEMPLATES } from '../../src/templates/index.js';
import { runSample } from '../helpers.js';

describe('desktop Word validation artifacts', () => {
  const output = process.env['WORD_VALIDATION_OUTPUT'] ?? '';
  const exportArtifacts = output ? it : it.skip;

  exportArtifacts('exports de-identified adaptive DOCX and browser PDF pairs', async () => {
    await mkdir(output, { recursive: true });
    const members = runSample().members.slice(0, 5);
    const fontOptions = {
      carlito: async (style: Parameters<typeof fontFileName>[0]) =>
        new Uint8Array(await readFile(new URL(`../../src/fonts/${fontFileName(style)}`, import.meta.url))),
    };
    const manifest = [];

    for (const starter of STARTER_TEMPLATES) {
      const inspection = await inspectTemplate(starter.build());
      const sizes = await resolveAdaptiveAwardFontSizes(inspection, members, fontOptions);
      const docx = await mergeCombined(inspection, members, { awardFontSizesPt: sizes });
      const pdf = await docxToPdf(docx, fontOptions);
      await writeFile(`${output}/${starter.id}.docx`, docx);
      await writeFile(`${output}/${starter.id}-browser.pdf`, pdf.bytes);
      manifest.push({
        id: starter.id,
        name: starter.displayName,
        expectedPages: Math.ceil(members.length / starter.peoplePerPage),
        browserPages: pdf.pageCount,
        allowedSizes: inspection.adaptiveAwardFontSizesPt,
        checks: members.map((member, index) => ({
          text: member.items[0]?.name,
          expectedSize: sizes?.[index],
        })).filter((check) => check.text),
      });
    }

    await writeFile(`${output}/manifest.json`, JSON.stringify(manifest, null, 2));
  });
});
