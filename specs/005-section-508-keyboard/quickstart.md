# Quickstart: Validate Section 508 Keyboard Accessibility

```powershell
$env:Path = 'C:\Program Files\nodejs;' + $env:Path
npx playwright test tests/e2e/accessibility.spec.ts tests/e2e/template-gallery.spec.ts
npm run build
npm run lint
```

Begin with Compact ten-up selected. Manually Tab from the Templates heading through its card and
onto Simple four-up's Select button, press Enter, and verify Simple four-up becomes selected. Repeat
with Space on another template and verify focus is visible. Open a preview, use Tab and Shift+Tab,
then Escape. Review
`section-508-review.md` for remaining NVDA, Narrator, zoom/reflow, forced-colors, and generated
document validation.
