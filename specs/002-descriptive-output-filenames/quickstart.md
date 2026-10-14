# Quickstart: Validate Descriptive Output Filenames

## Prerequisites

- Node.js available at `C:\Program Files\nodejs`
- Project dependencies installed with `npm install`

## Automated validation

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm test -- tests/unit/filenames.test.ts
npx playwright test tests/e2e/produce.spec.ts tests/e2e/template-gallery.spec.ts tests/e2e/network.spec.ts tests/e2e/size-warning.spec.ts
npm run build
npm run lint
```

Expected outcome: all commands pass. End-to-end assertions use the names defined by the
[download filename contract](./contracts/download-filename.md).

## Manual validation

1. Start the app with `npm run dev`.
2. Load the de-identified sample report.
3. Select `Simple four-up`.
4. Download combined Word output and confirm the suggested name is
   `advancement-item-purchase-order-simple-four-up.docx`.
5. Select PDF and confirm the base is unchanged and the extension is `.pdf`.
6. Upload a template with spaces and punctuation in its filename and confirm the suggested output
   remains readable and filesystem-safe.
7. Select per-member delivery and confirm the archive is descriptively named while extracted
   per-member files retain their existing names.
