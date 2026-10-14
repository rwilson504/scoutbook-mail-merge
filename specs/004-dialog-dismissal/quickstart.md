# Quickstart: Validate Dialog Dismissal

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npx playwright test tests/e2e/template-gallery.spec.ts
npm run build
npm run lint
```

Manually open a template preview, dismiss it with Escape, reopen it and click the backdrop, then
verify the Preview control regains focus. Reopen it once more and confirm clicking the image does not
close it.
