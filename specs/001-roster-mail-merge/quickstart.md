# Quickstart: Scouting Report Mail Merge

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md)

Validation scenarios that prove the feature works end to end. Each maps to acceptance criteria in
the spec. Implementation belongs in `tasks.md`, not here.

## Prerequisites

- Node.js 22 LTS and npm
- A de-identified sample export at `samples/purchase-order.sample.csv`
- Fixture templates under `samples/templates/`

> **Never use a real roster.** Constitution Principle I — no real member data in this repository, in
> a test run, or in a chat session.

## Setup

```powershell
npm install
npx playwright install --with-deps chromium
npm run dev            # http://localhost:5173/scoutbook-mail-merge/
```

The dev server serves from the same subpath as production, so base-path mistakes surface locally
rather than after deploy.

## Commands

```powershell
npm run test           # Vitest: unit + fixture
npm run test:e2e       # Playwright: browser
npm run build          # production build into dist/
npm run preview        # serve dist/ at the production base path
npm run lint
```

## Scenario 1 — Report to spreadsheet (US1, P1)

1. Load `samples/purchase-order.sample.csv`.
2. **Expect**: the app names the report as "Advancement Item Purchase Order" (FR-001a), reports the
   source row count *and* the grouped member count as different numbers (FR-005b), and lists the
   columns it recognized with their mapped fields (FR-002d).
3. Download the workbook.
4. **Expect**: one header row, one row per member — not per item — and every member from the source
   present exactly once (SC-002).

## Scenario 2 — Grouping (SC-010)

Using a fixture where one scout appears on four item rows:

1. **Expect**: exactly one record for that scout, with four entries in its item list.
2. **Expect**: repeated identical items are preserved, not collapsed.
3. **Expect**: a row with no resolvable member appears in the rejected list with a reason, and is not
   attached to another member.

## Scenario 3 — Award cards from a starter template (US2, SC-012)

1. With the report loaded, select a starter directly without downloading or uploading a template.
2. **Expect**: five sample-page previews for this report, enlargable without changing selection.
3. Request DOCX and PDF for each style. With five members whose items fit, expect page counts
   2, 2, 3, 5, and 1 for simple four-up, colorful four-up, roomy two-up, letter, and compact ten-up (SC-017).
   For compact, also try eleven members: ten cards on page one and one on page two, in two columns
   and five rows, each with name above den above awards. The odd neighboring cell stays blank.
4. **Expect**: the detected layout is stated before anything is produced (FR-013f).
5. **Expect**: several cards per sheet; each lists that scout's items with no stray empty entries;
   surplus blocks on the final sheet are blank (FR-013e); no editing in Word required (SC-012).
6. **Expect**: no unsupported-formatting warning fires on an unedited starter (FR-014c).
7. **Expect**: every card is the same height in both the DOCX and the PDF, whatever a scout earned,
   so one set of cut lines works for the whole sheet (FR-014c-i, FR-016c). Compare a scout with the
   fewest items against one with the most.
8. Using a fixture scout with more items than the card can hold: **expect** the overflow is cut at
   the card boundary rather than growing the card, and that scout is named before the PDF is
   produced using source data row positions, never names or award values (FR-016d, FR-024).
9. Download a starter, upload it, then switch to another built-in. Expect output from the current
   selection only. Reload and load a report: the last chosen built-in is restored, but no report
   or uploaded file is retained. Repeat with storage blocked and with a missing preview image.

### Single-page navigation and visual checks (FR-035/a, SC-019)

Before loading a report, only the Report shortcut is a link. Use Tab then Enter on Skip to report;
focus must move to the report heading and the next Tab must reach the file input. Load the sample,
select a den and template, then use each Workflow link with Enter: the destination heading gains
visible focus, selections and stored preferences stay unchanged, and Output summarizes the filtered
member count and current template. Download a document. Repeat the accessibility/overflow check
at desktop and tablet widths in both light and dark mode. Confirm warnings remain visible and the
phone still displays device guidance instead of the workflow.

## Scenario 4 — Uploaded templates (FR-017a, FR-016)

Run once per fixture — merge fields only, typed tokens only, and mixed:

1. **Expect**: placeholders of both kinds are found and filled in the same document.
2. **Expect**: per-kind counts are reported (FR-017b) and unmatched placeholders are named **before**
   the merge runs (FR-017, SC-005).
3. **Expect**: the uploaded template file is byte-identical after the run (FR-014).
4. Request PDF for each. **Expect**: a downloadable PDF with selectable text, matching the DOCX page
   for page.
5. Using a fixture containing a header, a footer, and a floating image: **expect** each is named as
   an unsupported feature before the PDF is produced (FR-016b), and the PDF is still produced.
6. Using a fixture set in a font outside the substituted families: **expect** a fallback warning.

## Scenario 5 — Per-member archive (FR-015a, FR-015b)

1. Choose one document per member.
2. **Expect**: exactly one download, an archive — not a burst of downloads.
3. **Expect**: one file per member, named from the record.
4. Using a fixture with two members whose names collide: **expect** both files present under distinct
   names, neither overwritten.

## Scenario 6 — Degraded inputs

| Input | Expected |
|---|---|
| Header-only file | "No members found"; no file produced |
| Unreadable file | Rejected with a reason (FR-002) |
| Unknown report | Says so; offers manual mapping; does not refuse (FR-001c) |
| Address column renamed | Names the unrecognized field, offers mapping (FR-002b) |
| Mapping declined | Only address-dependent output disabled, with reason; run continues (FR-002c) |
| Filter matching nobody | Explains; produces no empty file (FR-021) |

Inspect every message: **none may contain a field value** (FR-024, SC-006). Problem records are
identified by row position.

## Scenario 7 — Determinism (FR-011, SC-004)

```powershell
npm run test -- determinism
```

Runs the same fixture twice and asserts byte-identical `.xlsx`, `.docx`, `.pdf`, and `.zip`.

If this fails, suspect ZIP entry timestamps or PDF creation dates first — see
[research.md](./research.md) R7 and R9. It will fail with default library settings.

## Scenario 8 — Privacy (FR-022, FR-025, SC-007, SC-014)

```powershell
npm run test:e2e -- privacy network
```

1. Complete a full run — report, template, PDF — with an interceptor that aborts and records every
   request to an origin other than the app's own. **Expect**: the run succeeds and nothing was
   recorded.
2. Dump `localStorage`. **Expect**: only the preferences key, only allowlisted fields, and no value
   that appears anywhere in the fixture file — see
   [contracts/preferences-storage.md](./contracts/preferences-storage.md).

Offline operation is deliberately **not** tested: the 2026-08-25 clarification established that the
guarantee is that nothing is transmitted, not that the app runs with the network switched off. See
[research.md](./research.md) R15, which is superseded.

## Scenario 9 — Preferences (US5)

1. Open the app with empty storage. **Expect**: a notice at the top of the page, visible without
   scrolling and with nothing to dismiss, saying choices are kept in browser storage and disappear
   when browser data is cleared (FR-028a, FR-032).
2. Load a report but change nothing. **Expect**: still nothing written to storage — loading a report
   is not a choice (FR-028).
3. Complete a run, close the browser, reopen.
4. **Expect**: previous format, granularity, and template pre-selected, with no opt-in step anywhere
   in the flow (FR-028).
5. Clear them from within the app. **Expect**: immediate return to defaults (FR-033).
6. Repeat in a context where storage throws. **Expect**: the entire workflow still succeeds on
   defaults, with no repeated warnings (FR-031, SC-013).
7. Hand-edit the stored template id to a value that does not exist. **Expect**: falls back to the
   default rather than failing to start.

## Scenario 10 — Devices (FR-026, FR-027)

| Viewport | Expected |
|---|---|
| Desktop | Full workflow |
| Tablet | Full workflow |
| Phone | Clear "use a larger screen" message; no unusable controls |

## Scenario 11 — Deployed build (R1)

```powershell
npm run build; npm run preview
```

Complete Scenario 1 against the preview. **Expect**: no 404s for assets or templates. A pass here
and a failure in production almost always means an absolute asset path bypassed the configured base.

## Scale check (SC-003)

500 members, every format requested, completing in under 60 seconds on a typical laptop. Several
thousand rows must show progress rather than appearing frozen.
