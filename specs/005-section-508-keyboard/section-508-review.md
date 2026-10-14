# Section 508 Review

**Review date**: 2026-10-13

**Scope**: Browser application UI. Generated DOCX, PDF, and XLSX artifact accessibility requires a
separate document-accessibility review.

## Standards basis

The refreshed Section 508 standards harmonize web requirements with WCAG 2.0 Level A and AA. This
review also uses current WCAG 2.2 and WAI-ARIA guidance where it strengthens implementation practice.

- <https://www.section508.gov/manage/laws-and-policies/>
- <https://www.access-board.gov/ict/>
- <https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html>
- <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>

## Evidence reviewed

- Semantic source review of headings, landmarks, labels, status/alert regions, radio groups, file
  inputs, modal dialog naming, and visible focus CSS.
- Axe Core scans tagged for WCAG 2.0/2.1 A and AA on initial, loaded-workflow, phone-guidance, and
  open-dialog states.
- Playwright keyboard tests for skip navigation, per-card template selection, dialog focus containment,
  Escape dismissal, focus return, and pointer-independent actions.

## Findings

| ID | Severity | Status | Finding | Evidence / remediation |
|---|---|---|---|---|
| 508-01 | Medium | Remediated and verified | The original radio-group interaction exposed only the selected template as a Tab stop, so a user expecting to Tab to another template and press Enter could not complete that task. | Every card now begins with a native Select button exposing `aria-pressed`. Playwright begins with Compact ten-up selected, Tabs through its controls to other templates, and verifies Enter and Space selection. |
| 508-02 | Informational | Verified | Tab highlighting Close preview rather than closing the dialog is expected. Tab moves within a modal; Escape closes it. With one tabbable descendant, focus remains on Close preview. | An explicit focus loop preserves Tab and Shift+Tab containment; Escape dismissal and focus return are browser-tested. |
| 508-03 | Pass | Verified | Modal Escape, backdrop, and visible Close dismissal return focus to the invoking Preview control without changing selection. | `tests/e2e/template-gallery.spec.ts`. |
| 508-04 | Pass | Verified | Automated WCAG A/AA scans currently report zero violations in four representative application states. | `tests/e2e/accessibility.spec.ts`; automated coverage is not certification. |
| 508-05 | Pass | Verified | Primary workflow entry provides a keyboard skip link and labeled file inputs. | Source review and accessibility browser tests. |

## Automated verification results

- `npx playwright test tests/e2e/template-gallery.spec.ts tests/e2e/accessibility.spec.ts`:
  21 passed, including four representative Axe scan states and keyboard interaction regressions.
- `npm run build`: passed TypeScript compilation and the production Vite build.
- `npm run lint`: passed ESLint with no reported violations.
- `git diff --check`: passed.

## Remaining manual validation

These checks are required before making a full conformance claim:

- NVDA with Firefox or Chrome and Narrator with Edge, including template Select button names,
  pressed-state announcements, and dialog return.
- Keyboard-only completion of the entire merge workflow using representative error and warning states.
- 200% and 400% zoom/reflow, text spacing overrides, and small viewport review.
- Windows forced-colors/high-contrast mode and focus-indicator visibility.
- Manual contrast sampling for all states not reached by automated scanning.
- Generated DOCX, PDF, and XLSX document accessibility, including reading order, headings, tables,
  document language/title, tagging, and alternative text as applicable.

## Conclusion

The audited browser states pass current automated checks, and the identified template focus-order
issue has been remediated with regression coverage. No known automated or source-review blocker
remains in the reviewed browser states. Full Section 508 conformance is not claimed until the
remaining manual, assistive-technology, and generated-document checks are completed.
