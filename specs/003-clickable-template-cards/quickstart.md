# Quickstart: Validate Clickable Template Cards

## Automated validation

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npx playwright test tests/e2e/template-gallery.spec.ts
npm run build
npm run lint
```

Expected outcome: all commands pass, including existing Axe accessibility checks.

## Manual validation

1. Start the app and load the de-identified sample report.
2. Click the description text and padding of an unselected template card; confirm it becomes selected.
3. Click Preview on another unselected card; confirm the preview opens and selection does not move.
4. Close the preview, click Download Word on an unselected card, and confirm selection does not move.
5. Use Tab and arrow keys on the radio group; confirm keyboard selection still works.
