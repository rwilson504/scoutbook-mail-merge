# Quickstart: Validate Adaptive Award Font Sizes

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npm test -- tests/fixtures/starter-template.test.ts
npx playwright test tests/e2e/template-gallery.spec.ts
npm run build
npm run lint
git diff --check
pwsh scripts/test-word-desktop.ps1
```

Verify a short-list member uses 12 pt awards in Simple, Colorful, Roomy, and Recognition letter and
9 pt in Compact. Verify long and mixed-density fixtures step down independently, choose the largest
fitting candidate, preserve warnings when the minimum cannot fit, and produce matching Word/PDF
sizing without changing card dimensions or page counts.

The desktop Word check requires Microsoft Word on Windows. It creates de-identified DOCX files,
app-rendered PDFs, Word-rendered PDFs, and `word-validation-results.json` under
`test-results/word-pdf-validation/`.
