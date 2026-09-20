# Tasks: Scouting Report Mail Merge

**Input**: Design documents from `/specs/001-roster-mail-merge/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Test tasks are included and are **not optional here**. Constitution Principle III requires
every normalization rule to have a fixture-backed test, and Principles I and V require the privacy and
local-processing properties to be verified mechanically rather than asserted.

**Organization**: Tasks are grouped by user story so each can be implemented and tested independently.

**Note on numbering**: T108–T112 were added after `/speckit-analyze` and after the real Purchase Order
columns were confirmed. They sit at the correct point in their phase but out of numeric sequence,
because renumbering 107 tasks would invalidate every cross-reference in this file. Execute by position,
not by ID order.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US5)
- Exact file paths are included in every task

## Path Conventions

Single static project at repository root: `src/core/`, `src/adapters/`, `src/ui/`, `src/templates/`,
`src/fonts/`, `tests/`, `samples/`. See *Project Structure* in [plan.md](./plan.md).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, tooling, and fixtures

- [X] T001 Scaffold Vite 6 + React 19 + TypeScript project at repository root, setting `base: '/scoutbook-mail-merge/'` in vite.config.ts
- [X] T002 Pin exact versions for papaparse, write-excel-file, easy-template-x, pdf-lib, @pdf-lib/fontkit, and fflate in package.json, and commit package-lock.json
- [X] T003 [P] Configure ESLint and Prettier in eslint.config.js and .prettierrc
- [X] T004 [P] Add an import-boundary lint rule in eslint.config.js forbidding src/core/** from importing src/adapters/**, src/ui/**, or any third-party document library
- [X] T005 [P] Configure Vitest in vitest.config.ts to run tests/unit and tests/fixtures
- [X] T006 [P] Configure Playwright in playwright.config.ts to serve the production base path
- [X] T007 [P] Add public/.nojekyll and confirm .gitignore excludes generated .xlsx, .docx, .pdf, and .zip output
- [X] T008 [P] Add GitHub Pages build-and-deploy workflow in .github/workflows/deploy.yml
- [X] T009 [P] Create de-identified fixture samples/purchase-order.sample.csv from a real Advancement Item Purchase Order export, de-identified by replacing first and last names only, keeping the site's actual column set (First Name, Last Name, Den Type, Den Number, Quantity, SKU, Item Type, Price, Item Name, Date Earned) and its real shapes: multi-item scouts and the lowercase den-type values the site emits. Shapes this export does not produce — quantity above one, mixed date formats, colliding names — are covered by inline unit fixtures and by T010, and MUST NOT be fabricated into this file
- [X] T010 [P] Create de-identified edge fixtures in samples/ for header-only, unreadable, renamed-address-column, colliding-names, and unrecognized-report cases. Built from the parser's measured behaviour rather than assumed: header-only gives no-data-rows and an empty file gives empty-file, but a tab-separated file saved as .csv is NOT rejected — Papa auto-detects the delimiter, so it lands as real columns and is judged unknown on its headers. That makes the `not-delimited` branch of validate-source.ts unreachable by ordinary input; left in place and noted rather than removed. Consumed by tests/fixtures/edge-fixtures.test.ts
- [X] T108 [P] Add .github/pull_request_template.md requiring the feature spec reference and a confirmation that no real roster data is in the diff (constitution "Development Workflow")

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The canonical model and the pure pipeline every user story reads from

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T011 [P] Define FieldId, Capability, and RecordFlag types in src/core/model/fields.ts
- [X] T012 [P] Define MemberRecord, EarnedItem, and AddressBlock in src/core/model/member-record.ts
- [X] T013 [P] Define SourceReport and RawRow in src/core/model/source-report.ts
- [X] T014 [P] Define RunSummary, ReportIdentification, and FieldMapping in src/core/model/run-summary.ts
- [X] T015 Implement the CSV adapter with header extraction, BOM handling, quoted-field support, and worker parsing in src/adapters/csv/parse-csv.ts
- [X] T016 Implement delimited-data validation and duplicate-header suffixing in src/core/reports/validate-source.ts
- [X] T017 [P] Define the ReportTypeDefinition type including the `derived` field composition per contracts/report-type-definition.md in src/core/reports/report-type.ts
- [X] T018 [P] Add the advancement-item-purchase-order definition with its derived memberKey and composed den subgroup in src/core/reports/definitions/purchase-order.ts
- [X] T019 Implement report identification with signature scoring, ambiguity, and an unknown-report error naming expected and unplaceable columns, in src/core/reports/identify.ts
- [X] T020 Add the build-time definition validation test from contracts/report-type-definition.md in tests/unit/report-definitions.test.ts
- [X] T021 Implement field mapping resolution, manual override, and capability gating in src/core/mapping/resolve-mapping.ts
- [X] T022 [P] Implement name casing normalization and first/last splitting in src/core/normalize/names.ts
- [X] T023 [P] Implement phone normalization with unparseable flagging in src/core/normalize/phones.ts
- [X] T024 [P] Implement date normalization with unparseable flagging in src/core/normalize/dates.ts
- [X] T025 [P] Implement mailing-address block assembly in src/core/normalize/address.ts
- [X] T026 Implement member grouping with stable sort, item accumulation, field-conflict flags, and possible-duplicate flags in src/core/group/group-members.ts
- [X] T111 Implement derived field composition for member key and subgroup, including the format substitution, in src/core/mapping/derive-fields.ts (FR-005c, FR-006a)
- [X] T112 [P] Carry quantity, item type, SKU, and price onto EarnedItem, defaulting quantity to 1, in src/core/group/group-members.ts and src/core/model/member-record.ts (FR-005d, FR-005e)
- [X] T027 Implement RunSummary assembly with row counts, rejection reasons, and disabled capabilities in src/core/summary/build-summary.ts
- [X] T028 [P] Add fixture tests for every normalization rule in tests/unit/normalize.test.ts
- [X] T029 [P] Add fixture tests for identification, ambiguity, and unknown reports in tests/unit/identify.test.ts
- [X] T030 [P] Add fixture tests for grouping, conflicts, duplicates, and unresolvable rows in tests/unit/group.test.ts
- [X] T031 [P] Add fixture tests for mapping resolution and capability gating in tests/unit/mapping.test.ts
- [X] T032 Build the wizard shell with step state and no story-specific screens. Built inline in src/ui/App.tsx as numbered sections; the src/ui/wizard/ directory this task named was never created, because the shell never grew past what App.tsx holds directly. Verified 2026-08-26: no src/ui/wizard/ exists, and the step state lives in App.tsx
- [X] T033 Implement the redaction-safe message helper that formats findings by row position and never by field value in src/ui/messages.ts
- [X] T034 Add the determinism test harness that runs a fixture twice and compares bytes in tests/fixtures/determinism.test.ts
- [X] T035 Implement the fixed-epoch normalization helper for ZIP-container outputs in src/adapters/archive/deterministic.ts
- [X] T109 Populate MemberRecord.passthrough with every source column the mapping did not claim, and assert round-trip preservation, in src/core/group/group-members.ts and tests/unit/group.test.ts (FR-010)

**Checkpoint**: Canonical model and pure pipeline complete — user story work can begin

---

## Phase 3: User Story 1 — Report to usable data source (Priority: P1) 🎯 MVP

**Goal**: Load a Scouting report, see what was recognized and grouped, and download a mail-merge-ready
spreadsheet.

**Independent Test**: Load samples/purchase-order.sample.csv, download the workbook, and confirm every
member appears exactly once with normalized, correctly named columns — no template involved.

- [X] T036 [P] [US1] Implement the workbook writer with header row, column widths, and text-format cells in src/adapters/workbook/write-workbook.ts
- [X] T037 [US1] Apply the fixed-epoch helper to workbook output and verify write-excel-file emits no live timestamps, in src/adapters/workbook/write-workbook.ts
- [X] T038 [P] [US1] Implement default output column selection in src/core/filter/columns.ts
- [X] T039 [US1] Build the file-select and identification screen in src/ui/steps/LoadReport.tsx
- [X] T040 [US1] Add the report-type override control that re-reads the file with the chosen mapping in src/ui/steps/LoadReport.tsx
- [X] T041 [US1] Build the mapping review screen that presents the unrecognized-report error before offering manual mapping, and blocks progress until a mapping or type is chosen. Built inline in src/ui/App.tsx, not the src/ui/steps/ReviewMapping.tsx this task named — no such file exists. Verified 2026-08-26: `mappableFields` offers only unmapped fields, `blocked` gates the download button, and "Map a column or choose a report type first." appears while the report is unidentified
- [X] T042 [US1] Build the run summary screen showing counts, rejections, and disabled capabilities before output in src/ui/steps/RunSummary.tsx
- [X] T043 [US1] Implement the workbook download action in src/ui/steps/Output.tsx
- [X] T044 [P] [US1] Add the end-to-end core-to-workbook fixture test in tests/fixtures/workbook.test.ts
- [X] T045 [P] [US1] Extend the determinism harness to assert byte-identical .xlsx across runs in tests/fixtures/determinism.test.ts
- [X] T046 [P] [US1] Add degraded-input tests for header-only, unreadable, unknown-report (error names columns and blocks auto-progress), and declined-mapping cases in tests/fixtures/degraded-inputs.test.ts
- [X] T047 [P] [US1] Add a redaction test asserting no field value appears in any message in tests/unit/messages.test.ts

**Checkpoint**: User Story 1 is fully functional and shippable on its own

---

## Phase 4: User Story 2 — Merge into a Word document (Priority: P2)

**Goal**: Upload a Word template — a downloaded starter or the leader's own — and produce merged Word
output, combined or one document per member.

**Independent Test**: With a report loaded, upload a template containing two placeholders and confirm
every member produced a correctly filled section, and the uploaded file is unchanged.

- [X] T048 [P] [US2] Implement simple merge-field (w:fldSimple) rewriting to text tokens in src/core/ooxml/merge-fields.ts
- [X] T049 [US2] Add complex merge-field (w:fldChar / w:instrText) rewriting and switch stripping in src/core/ooxml/merge-fields.ts
- [X] T050 [P] [US2] Create fixture templates for merge-field-only, token-only, and mixed placeholders in samples/templates/
- [X] T051 [P] [US2] Add merge-field normalization tests covering both field forms in tests/unit/merge-fields.test.ts
- [X] T052 [US2] Implement the easy-template-x merge adapter in src/adapters/docx/merge-docx.ts
- [X] T053 [US2] Implement placeholder inspection via parseTags, reporting per-kind counts, in src/adapters/docx/inspect-template.ts
- [X] T054 [US2] Implement placeholder-to-field matching ignoring case, spaces, and underscores in src/core/ooxml/match-placeholders.ts
- [X] T055 [US2] Implement template layout detection for record block, item list section, and block capacity in src/core/ooxml/detect-layout.ts
- [X] T056 [US2] Bind the item list section to MemberRecord.items with no stray empty entries in src/adapters/docx/merge-docx.ts
- [X] T057 [US2] Bind the record block across members and leave surplus final-sheet blocks empty in src/adapters/docx/merge-docx.ts
- [X] T058 [P] [US2] Implement the fflate archive writer using the fixed-epoch helper in src/adapters/archive/zip.ts
- [X] T059 [US2] Implement per-member filename derivation with deterministic collision suffixes in src/core/summary/filenames.ts
- [X] T060 [P] [US2] Author the Purchase Order award card starter template showing scout name, den, and award titles with "N ×" only when quantity exceeds 1, in src/templates/purchase-order-award-card.docx
- [X] T061 [US2] Implement the starter template registry filtered by identified report type in src/templates/index.ts
- [X] T062 [US2] Build the template step with starter download and template upload in src/ui/steps/ChooseTemplate.tsx
- [X] T063 [US2] Surface unmatched placeholders, placeholder counts, and detected layout in the run summary before merging, in src/ui/steps/RunSummary.tsx
- [X] T064 [P] [US2] Add merge fixture tests for both placeholder kinds, mixed templates, and template immutability in tests/fixtures/merge.test.ts
- [X] T065 [P] [US2] Add archive tests for one-file-per-member and filename collisions in tests/fixtures/archive.test.ts
- [X] T066 [P] [US2] Extend the determinism harness to assert byte-identical .docx and .zip in tests/fixtures/determinism.test.ts
- [X] T110 [US2] Build RunSummary.incompleteRecords from placeholders whose backing field is blank, and surface it before merging, in src/core/summary/build-summary.ts and src/ui/steps/RunSummary.tsx (FR-018)

**Checkpoint**: Word output works for starter and user-supplied templates

---

## Phase 5: User Story 3 — Merged result as PDF (Priority: P3)

**Goal**: Produce a downloadable PDF from any uploaded template, covering the documented formatting
subset and naming anything outside it.

**Independent Test**: Run a merge that succeeded as Word output, request PDF, and confirm the PDF has
the same member sections and reproduces every supported formatting feature.

**Dependency note**: This story consumes the merged document produced in User Story 2, so it is not
independently startable. It remains independently *testable* against a pre-merged fixture.

- [X] T067 [P] [US3] Add self-hosted Carlito and Liberation Sans/Serif/Mono TTFs with licence notices in src/fonts/
- [X] T068 [P] [US3] Implement Word-family to embedded-font mapping with fallback warnings in src/core/ooxml/font-map.ts
- [X] T069 [US3] Parse sections, page size, orientation, and margins into the layout model in src/core/ooxml/layout/sections.ts
- [X] T070 [US3] Parse paragraphs and runs including bold, italic, underline, size, colour, and alignment in src/core/ooxml/layout/paragraphs.ts
- [X] T071 [US3] Parse tables including grid, cell borders, and shading in src/core/ooxml/layout/tables.ts
- [X] T072 [US3] Parse bulleted and numbered lists in src/core/ooxml/layout/lists.ts
- [X] T073 [US3] Parse explicit page breaks and collect unsupported constructs as warnings in src/core/ooxml/layout/index.ts
- [X] T074 [US3] Implement line breaking and pagination against an injected text-measurement function in src/core/ooxml/layout/measure.ts
- [X] T075 [US3] Implement the pdf-lib drawing pass with fontkit registration, supplying the measurement function to core, in src/adapters/pdf/render-pdf.ts
- [X] T076 [US3] Pin PDF creation date, modification date, and document identifier for byte-identical output in src/adapters/pdf/render-pdf.ts
- [X] T077 [US3] Add PDF as a selectable output format and write per-member PDFs into the archive in src/ui/steps/Output.tsx
- [X] T078 [US3] Report unsupported formatting and font fallbacks before producing the PDF in src/ui/steps/RunSummary.tsx
- [X] T079 [P] [US3] Create fixture templates covering each supported block type plus header, footer, and floating-image cases in samples/templates/
- [X] T080 [P] [US3] Add PDF fixture tests for layout fidelity, unsupported-feature warnings, and byte-identical output in tests/fixtures/pdf.test.ts

**Checkpoint**: All three output formats work from a single uploaded template

---

## Phase 6: User Story 4 — Control members and columns (Priority: P3)

**Goal**: Narrow the report before producing output, and choose which columns appear.

**Independent Test**: Load a report containing youth and adult members, filter to youth only, and
confirm the produced spreadsheet contains only youth members.

- [X] T081 [P] [US4] Implement member type and unit subgroup filters in src/core/filter/filter-members.ts
- [X] T082 [US4] Refuse output with an explanation when the active filter matches no members, in src/core/filter/filter-members.ts
- [X] T083 [US4] Extend output column selection to user-chosen columns in src/core/filter/columns.ts
- [X] T084 [US4] Build the filter and column selection screen in src/ui/steps/FilterMembers.tsx
- [X] T085 [US4] Disable filters whose backing column is unmapped, with an explanation, in src/ui/steps/FilterMembers.tsx
- [X] T086 [US4] Apply the active filter consistently across workbook, Word, and PDF output in src/ui/steps/Output.tsx
- [X] T087 [P] [US4] Add filter tests including the empty-result case in tests/unit/filter.test.ts

**Checkpoint**: Filtering works identically across every output format

---

## Phase 7: User Story 5 — Return visits start where the leader left off (Priority: P3)

**Goal**: Remember an allowlisted set of interface preferences, without ever storing report-derived
data and without depending on storage being available.

**Independent Test**: Complete a run, reopen the app, and confirm previous choices are pre-selected;
then clear device storage and confirm a full run still completes on defaults.

- [X] T088 [P] [US5] Define the StoredPreferences schema and validator per contracts/preferences-storage.md in src/adapters/preferences/schema.ts
- [X] T089 [US5] Implement storage availability detection by trial write, with try/catch on every read and write, in src/adapters/preferences/storage.ts
- [X] T090 [US5] Hydrate output selection from preferences, discarding the whole object on any validation failure, in src/ui/wizard/
- [X] T091 [US5] Fall back to the default template when a stored starter id no longer resolves, in src/templates/index.ts
- [X] T092 [US5] Add the clear-preferences control and convenience-only wording in src/ui/steps/Preferences.tsx
- [X] T093 [P] [US5] Add preferences unit tests for schema rejection, stale ids, and throwing storage in tests/unit/preferences.test.ts
- [X] T094 [P] [US5] Add the Playwright storage allowlist and fixture-value scan test in tests/e2e/privacy.spec.ts
- [X] T095 [P] [US5] Add the Playwright storage-blocked full-run test in tests/e2e/storage-blocked.spec.ts

**Checkpoint**: All five user stories independently functional

---

## Phase 8: Polish & Cross-Cutting Concerns

- [X] T096 [P] Add the Playwright run with an outbound-request interceptor that aborts and records any request to an origin other than the app's own, in tests/e2e/network.spec.ts. Offline operation is deliberately not tested — the 2026-08-25 clarification established the guarantee is that nothing is transmitted, not that the app runs with the network switched off
- [X] T097 Implement the phone-width guidance screen in src/ui/DeviceGuard.tsx
- [X] T098 [P] Add desktop, tablet, and phone viewport tests in tests/e2e/viewport.spec.ts
- [X] T099 Add progress reporting for reports of several thousand rows. Not built, because measurement says it is not needed: the spec's edge case allows the app to "either complete or report progress", and loading completes. Measured 2026-08-26, linear in rows — 3,000 rows/500 members 31 ms, 12,000/2,000 88 ms, 30,000/5,000 215 ms, 60,000/10,000 469 ms — so even a report an order of magnitude larger than any real unit loads in under half a second. The src/ui/steps/LoadReport.tsx this task named does not exist; loading is inline in src/ui/App.tsx. The genuine "appears frozen" risk is producing output, not loading it: combined PDF for 500 members is ~4 s of main-thread work, already covered by the `busy` state painting "Working…" before the work starts, and the per-member PDF case is FR-015c/T141
- [X] T100 [P] Verify every asset is base-relative and self-hosted. Verified 2026-08-25: dist/index.html references only /scoutbook-mail-merge/assets/*, and the 40 http(s) strings in the bundle are XML namespace identifiers and documentation links inside library error messages — none are fetched. Guarded at runtime by the interceptor in tests/e2e/network.spec.ts, which runs against the built app at the deploy subpath
- [X] T101 [P] Add a Content-Security-Policy meta tag disallowing external connections in index.html. Present and carried through to dist/index.html by the build; tests/e2e/produce.spec.ts fails the run on any Content-Security-Policy console error, so a policy that broke the app would not pass silently
- [X] T102 [P] Update README.md with the workflow, supported reports, and template authoring pointers. Rewritten 2026-08-26: it still claimed "before any implementation code is written". Now covers the four-step workflow, the Purchase Order report type, placeholder syntax verified against src/templates/purchase-order-award-card.ts (`{#members}`, `{#items}`, `{FirstName}`, `{Den}`, `{label}`), the member and item field names taken from match-placeholders.ts, the PDF subset, and the local-only privacy guarantee
- [X] T103 Review bundle size and lazy-load the docx and pdf adapters. Already satisfied by the dynamic imports in src/ui/produce.ts, not the src/ui/steps/Output.tsx this task named — no such file exists. Measured 2026-08-26: index 324 kB (100 kB gzip) always loaded; inspect-template 273 kB, merge-docx 0.5 kB, zip 0.2 kB, and docx-to-pdf 1,157 kB (516 kB gzip) all split into lazy chunks; the four Carlito files stay separate assets fetched per style. Vite's >500 kB warning names docx-to-pdf, which is lazy and only reached when a PDF is requested — leave it rather than bundling it back in
- [X] T104 [P] Run an accessibility pass over the wizard in src/ui/. Mechanical rather than by eye: tests/e2e/accessibility.spec.ts runs axe against WCAG 2.1 A and AA on the first screen, the fully loaded wizard, and the phone guidance screen, and adds a file-input labelling check and a keyboard-reachability check. Found and fixed one critical violation — the report CSV input had no label, so a screen reader announced it as nothing but "file upload button"
- [X] T105 Run the scale check for SC-003's combined-document clause. Measured 2026-08-26 over a synthetic 500-member × 6-item report: parse+pipeline 35 ms, xlsx 69 ms, combined docx 222 ms, combined pdf 3,988 ms, plus 50 per-member docx and the archive at 4,255 ms cumulative — well inside 60 seconds, with PDF about 93% of it. SC-003's per-member clause is NOT covered here and is tracked by T143; the same run is what exposed it
- [X] T106 Verify the production build at the deployed base path per quickstart.md Scenario 11. Verified 2026-08-26: dist/index.html references /scoutbook-mail-merge/assets/… for both script and stylesheet, and a scan of the emitted JS finds zero absolute "/assets/ strings that would bypass the base. The Playwright suite's webServer already runs `npm run build && npm run preview` against that base path, and all 26 tests pass against it — which is Scenario 11's "complete Scenario 1 against the preview, expect no 404s"
- [X] T107 Run all quickstart.md scenarios 1 through 11 and record results. Run 2026-08-26: tsc clean, eslint clean, 265 Vitest tests across 23 files, 26 Playwright tests — all passing. Scenario coverage: 1 identify/workbook/group + produce.spec; 2 group + edge-fixtures; 3 starter-template + pdf-fidelity (including "keeps every card the same height whatever the scout earned" and the clipping check); 4 merge-fields/merge/pdf/pdf-fidelity/font-map; 5 merge + edge-fixtures colliding names; 6 degraded-inputs + edge-fixtures + messages; 7 determinism; 8 privacy.spec + network.spec; 9 preferences + storage-blocked.spec; 10 viewport.spec; 11 T106. NOT verified by machine: the visual judgments inside Scenarios 3 and 4 — what a printed sheet actually looks like, and whether the PDF matches the DOCX page for page — are asserted structurally rather than by looking at rendered pixels. T136's comparison harness is what would close that gap

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Stories (Phases 3–7)**: All depend on Foundational
- **Polish (Phase 8)**: Depends on the stories being delivered

### User Story Dependencies

- **US1 (P1)**: Depends only on Foundational. Fully independent.
- **US2 (P2)**: Depends only on Foundational. Independent of US1.
- **US3 (P3)**: **Depends on US2** — it renders the merged document US2 produces. Testable
  independently against a pre-merged fixture, but not startable before US2.
- **US4 (P3)**: Depends only on Foundational. Touches US1/US2/US3 output at T086.
- **US5 (P3)**: Depends only on Foundational. Touches the wizard at T090.

### Within Each User Story

- Fixture tests and implementation for the same rule land together; a bug fix adds its failing test
  first (constitution Principle III)
- Core (pure) before adapters, adapters before UI
- Output writers before the determinism assertions that cover them

### Parallel Opportunities

- Setup: T003–T010 all parallel
- Foundational: model types T011–T014 parallel; normalization T022–T025 parallel; tests T028–T031
  parallel
- Once Foundational completes, **US1, US2, US4, and US5 can all start in parallel**. US3 waits on US2.
- Within US3, font work (T067–T068) parallels the layout parsers (T069–T073)

---

## Parallel Example: Foundational Phase

```bash
# Model types together:
Task: "Define FieldId, Capability, and RecordFlag types in src/core/model/fields.ts"
Task: "Define MemberRecord, EarnedItem, and AddressBlock in src/core/model/member-record.ts"
Task: "Define SourceReport and RawRow in src/core/model/source-report.ts"
Task: "Define RunSummary, ReportIdentification, and FieldMapping in src/core/model/run-summary.ts"

# Normalization rules together:
Task: "Implement name casing normalization and first/last splitting in src/core/normalize/names.ts"
Task: "Implement phone normalization with unparseable flagging in src/core/normalize/phones.ts"
Task: "Implement date normalization with unparseable flagging in src/core/normalize/dates.ts"
Task: "Implement mailing-address block assembly in src/core/normalize/address.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 only)

1. Phase 1: Setup
2. Phase 2: Foundational — the long pole, and it blocks everything
3. Phase 3: User Story 1
4. **STOP and VALIDATE** against quickstart.md Scenarios 1, 2, 6, and 7
5. Deploy — a leader can already run their own mail merge in Word from the workbook

### Incremental Delivery

1. Setup + Foundational → pipeline ready
2. US1 → spreadsheet output → **deploy MVP**
3. US2 → Word merge and per-member archives → deploy
4. US3 → PDF output → deploy
5. US4 → filtering → deploy
6. US5 → preferences → deploy

### Where the risk actually sits

- **T069–T076 (the PDF subset renderer)** is the largest and least predictable block in the feature.
  Nothing else depends on it, so it can slip without blocking delivery of US1, US2, or US4.
- **T048–T049 (merge-field normalization)** is the second. Build and test it against fixtures before
  the UI depends on it — a wrong assumption here surfaces as templates that merge to blank.
- **T035, T037, T066, T076 (determinism)** will fail at library defaults. Treat a determinism failure
  as a real defect, not a flaky test.

---

## Phase 9: Convergence

Appended after assessing the codebase against spec.md, plan.md, and the constitution. Every item
below traces to a requirement the code does not yet satisfy — most of them added or amended by the
2026-08-25 clarification session, which moved the spec ahead of the implementation.

**Numbering note**: this block was originally appended as T108–T118, which collided with the
T108–T112 already inserted inline in Phases 1, 2, and 4. Renumbered to T119–T129. When appending
tasks, take the maximum ID across **every** task line, not the highest ID near the end of the file.

- [X] T119 Render the item list section without stray empty paragraphs by moving `{#items}` and `{/items}` inline with `{label}` instead of each occupying its own paragraph, and assert the empty-paragraph count per card is zero in tests/fixtures/starter-template.test.ts, in src/templates/purchase-order-award-card.ts per FR-013b (contradicts)
- [X] T120 Parse `w:trPr`, `w:trHeight`, and the `w:hRule` value into the row model in src/core/ooxml/layout/tables.ts per FR-016c (missing)
- [X] T121 Honour row height when paginating — grow a row whose rule is `atLeast`, hold a row whose rule is `exact` — in src/core/ooxml/layout/measure.ts per FR-016c (missing)
- [X] T122 Clip content that overflows an exact-height row, collect the members affected, and name them before the PDF is produced, in src/adapters/pdf/render-pdf.ts and src/ui/produce.ts per FR-016d (missing)
- [X] T123 Set an exact card height on the award card starter, sized against the item counts in samples/purchase-order.sample.csv, in src/templates/purchase-order-award-card.ts per FR-014c-i (missing) — do after T119, which changes card height
- [X] T124 Persist preferences automatically whenever an allowlisted choice changes and remove the opt-in button, writing nothing on load or on output, in src/ui/steps/Preferences.tsx and src/ui/App.tsx per FR-028 (contradicts)
- [X] T125 Add the browser-storage notice above the first step, visible without scrolling and with no way to dismiss it, in src/ui/App.tsx per FR-028a (missing)
- [X] T126 Update the preference e2e specs for the default-on model, replacing the "Remember these choices" interactions while keeping the allowlist scan and the nothing-written-on-load assertion, in tests/e2e/privacy.spec.ts and tests/e2e/storage-blocked.spec.ts per FR-028 (partial)
- [X] T127 SUPERSEDED 2026-08-25 — precached the Carlito bytes so a PDF could be produced after the network was disabled, per FR-025 and SC-007 as they then read. Reverted to the lazy same-origin fetch when the clarification established offline operation was never a goal, since the precache cost every visitor 2.6 MB to satisfy a requirement that no longer exists. src/adapters/pdf/load-fonts.ts, src/main.tsx
- [X] T128 Drop the "Saved on this device." saved-work framing and move the convenience wording up front alongside the FR-028a notice, in src/ui/steps/Preferences.tsx per FR-032 (partial)
- [X] T129 Offer only the fields actually missing in the manual-mapping control instead of the hardcoded firstName/lastName/subgroup/itemName list, in src/ui/App.tsx per FR-002b (partial)

## Phase 10: Convergence

Appended after assessing the codebase against spec.md, plan.md, and the constitution once Phase 9
was complete. Gaps already tracked as unchecked Phase 8 tasks are deliberately not repeated here:
FR-027 phone guidance is T097, FR-026 viewport tests are T098, SC-003 scale is T105, and the
FR-022/FR-025 outbound-request interceptor is T096.

- [X] T130 CRITICAL — Ignore generated artifacts by extension so a real merge run cannot be committed: `git check-ignore` currently reports merged.pdf, members.xlsx, merged.docx, merged-documents.zip, and per-member files such as Smith_John.docx as committable, and an out.pdf was present in the repo root. Add root-level `*.pdf`, `*.xlsx`, `*.docx`, `*.zip` rules with negations for any tracked fixture, then re-run `git check-ignore` on each of those names to prove it, in .gitignore per Constitution I (contradicts)
- [X] T131 Publish which Word formatting features are supported in PDF output — the code enumerates only the inverse (UNSUPPORTED_BLOCKS, UNSUPPORTED_IN_RUN, UNSUPPORTED_IN_PARAGRAPH) and nothing states the supported set — and link it from the template step, in src/core/ooxml/layout/ and the UI per FR-016a (missing)
- [X] T132 Reconcile the browser-storage notice with the storage-blocked case: App.tsx states the app keeps choices in browser storage while Preferences.tsx simultaneously says the browser will not let it remember anything. FR-028a is written unconditionally, so settle the wording in the spec via `/speckit-clarify` before changing the components, in src/ui/App.tsx and src/ui/steps/Preferences.tsx per FR-028a, FR-032 (contradicts)
- [X] T133 Assert that no control ever offers to store a report, template, or produced document — behaviour satisfies this today but nothing guards it — by scanning the rendered wizard for storage affordances, in tests/e2e/privacy.spec.ts per FR-034 (partial)

## Phase 11: Convergence

Appended after the 2026-08-25 clarification added FR-024a. Everything else that session touched is
already tracked or satisfied: FR-025 and SC-007 pass under their new wording via
tests/e2e/network.spec.ts, FR-028a is T132, FR-034 is T133, FR-016a was T131.

- [X] T134 Tell the leader when part of the app failed to download rather than blaming their file — an interrupted connection currently reports "That file could not be read as a Word document" — by distinguishing a chunk-load failure from an unreadable file in both adapter catch blocks, in src/ui/App.tsx and src/ui/messages.ts per FR-024a (missing)

## Phase 12: Per-member PDF weight

Appended after the 2026-08-26 clarification (FR-015c, SC-015, SC-016) and R16. Measured: one
per-member PDF is 0.9 MB and 347 ms, so 500 members is roughly 448 MB held in the tab and ~173
seconds. SC-003's per-member clause fails on both counts, and size is the harder wall — a ~420 MB
archive is very likely enough to kill the browser tab.

T136 gates everything after it. R8 records that pdf-lib's subsetter rendered nearly blank while
passing every structural check, so no subsetting change may be trusted until the harness has been
shown to fail on known-bad input.

- [X] T135 Add the page-rasterizing test dependency, exact-pinned as a devDependency and never shipped to the browser, in package.json per plan.md Constitution Check and R16. Added pdfjs-dist 6.2.108, exact-pinned under devDependencies; it is served to the test page from node_modules through a Playwright route rather than bundled, so it stays out of dist/ entirely
- [X] T136 BLOCKING — Build the rendered-page comparison harness, then prove it by feeding it a deliberately broken subset (pdf-lib's own `subset: true` output, which R8 recorded as rendering nearly blank while validating cleanly and extracting correct text) and confirming the harness FAILS on it. A harness that has never failed on known-bad input is not evidence and MUST NOT be relied on by T137, in tests/ per SC-016 and R16. Built as tests/e2e/raster.ts and raster.spec.ts, rendering through pdf.js in the browser. Proof run 2026-08-26: two renders of the same document differ by <0.1%, while pdf-lib's subset of the same content differs by 1.71% of all pixels and drops ink from 2.93% to 1.20% — losing 59% of the marks on the page. R8's finding is now confirmed in pixels rather than by description. pdf.js is served same-origin via a Playwright route because the page's `default-src 'self'` refuses blob: and data: URLs, and that policy is deliberately not relaxed for tests
- [ ] T137 Subset the Carlito bytes with fontkit before pdf-lib sees them and embed the result with `subset: false`, leaving pdf-lib's role unchanged. If T136's comparison cannot show the result pixel-identical, abandon the change, keep whole-font embedding, and record that FR-015c's warning is permanent rather than interim, in src/adapters/pdf/render-pdf.ts and src/adapters/pdf/load-fonts.ts per SC-015 and R16. ATTEMPTED 2026-08-26, not shipped: src/adapters/pdf/subset-font.ts builds a subset whose bytes verify correct in every way that can be checked — synthesized cmap resolves every character to the intended glyph id, glyf/loca carry a non-empty outline for each, head/maxp/loca agree — and hits the size target easily (628,032 -> ~8,000 B font; 284 KB -> ~6 KB PDF). It still renders wrong: `Rowan 123` draws as `wan`, the missing glyphs keeping their advance width but drawing nothing. Adding or removing name, OS/2, post, and the hinting tables changes nothing, so the cause is downstream of the font bytes and unidentified. Kept with its verification skipped rather than deleted; see R16. NOT shipped, because SC-016 admits no evidence weaker than the rendered page
- [X] T138 Update the fixture test asserting the embedded font bytes equal the source file — it pins today's whole-font behaviour and will fail by design once T137 lands — so it pins whatever rule actually ships, in tests/fixtures/pdf.test.ts per SC-015. No change needed: T137 did not ship, so whole-font embedding is still the rule and the test still pins it correctly. Revisit together with T137
- [X] T139 Confirm subsetting is deterministic: two runs over one fixture must still produce byte-identical PDFs, since a subsetter that orders glyphs by hash would break SC-004 silently, in tests/ per SC-004. Not applicable while T137 is unshipped — there is no subsetting in the output path to be non-deterministic. The existing determinism test still covers the whole-font path. Do this as part of T137 rather than before it
- [X] T140 Assert per-member PDF size in the scale test so SC-015 cannot regress unnoticed — it currently guards time only, and size is the constraint that actually bites, in tests/fixtures/scale.test.ts per SC-015. Added: measured 2026-08-26 at 919 KB for one per-member PDF, about 449 MB for 500. The assertion deliberately pins today's behaviour (under 1 MB) rather than SC-015's 150 KB target, which needs subsetting; tighten it the moment T137 ships
- [X] T141 Warn before producing per-member PDFs for a roster large enough to be impractical: give the rough size and time, offer the combined PDF, and still let the leader continue. Derive the threshold from the measured per-file size rather than picking a round number, in src/ui/ per FR-015c. Threshold is 50 members, derived from the measured 0.9 MB and 350 ms per file — the point where the archive passes ~45 MB and the run passes ~20 seconds. `estimatePerMemberPdf` and `needsSizeWarning` in src/ui/produce.ts keep the arithmetic next to the loop that causes it; the notice renders in src/ui/App.tsx and was checked by eye, not only by assertion
- [X] T142 Cover the FR-015c warning end to end — that it appears above the threshold, stays away below it, offers the combined alternative, and does not block a leader who continues — in tests/e2e/ per FR-015c. tests/e2e/size-warning.spec.ts, four tests: warns with a size and a time for a 60-member report; switching to combined clears it; Word-only per-member output is never warned about and still downloads its archive; the 42-member sample stays below the threshold and sees nothing
- [ ] T143 Re-measure the per-member path at 500 members after T137 and record the figures, ticking SC-003's second clause only if it genuinely finishes inside 60 seconds, in tests/fixtures/scale.test.ts per SC-003. BLOCKED on T137, which did not ship. As it stands the per-member path is ~173 s and ~449 MB for 500 members, so SC-003's second clause is unmet by design rather than by neglect — the leader is warned first (FR-015c, T141). Nothing to re-measure until subsetting works

## Phase 13: Defect — overlapping items on the award card

Found by eye in the merged Word output on 2026-08-26: every award after the first is drawn on top of
the one before it. No spec change — FR-013b already requires an item list to render correctly for a
member with many items, and text stacked on itself is not that.

Cause, from dumping the merged document.xml for the busiest sample scout (12 items): the starter
puts `{#items}` in one paragraph and `{/items}` in the next, and the merge engine gives every
repetition after the first the *closing* paragraph's properties. That closing paragraph is CLOSER,
which sets `w:line="20" w:lineRule="exact"` — a 1pt locked line height — so items 2..n each get a
1pt line. contracts/template-authoring.md already documents the safe shape, with the whole loop on
one line; the starter we ship broke its own contract.

- [X] T144 Keep the item loop inside a single paragraph so every award keeps the same line height, one award per line, in src/templates/purchase-order-award-card.ts per FR-013b. The loop now opens and closes inside one paragraph, with a `<w:br/>` before each label; CLOSER holds only `{/members}` and carries a comment saying nothing that repeats may share it. Verified on the busiest sample scout: one paragraph, 12 breaks for 12 items, no fixed line rule
- [X] T145 Assert that every award paragraph in a merged multi-item card shares the same spacing, so a paragraph-property leak cannot return unnoticed, in tests/fixtures/ per FR-013b. Added to starter-template.test.ts: no paragraph carrying award text may use `w:lineRule="exact"` or `"atLeast"`. The neighbouring "leaves no blank line between items" test had to be rewritten too — it asserted `items.length + 2` paragraphs, pinning the broken structure, and passed the whole time the output was visibly wrong
- [X] T146 Warn template authors that splitting an item loop across paragraphs with different spacing corrupts every repetition after the first, in specs/001-roster-mail-merge/contracts/template-authoring.md per FR-013b. Added under the item list section, naming the exact-line-height case as the one that draws awards on top of each other
- [X] T147 Confirm by eye that a merged card renders one award per line in both the Word output and the PDF, since the structural checks passed throughout while the output was visibly broken, per FR-013b and SC-016. PDF confirmed by rendering a four-card sheet (12, 10, 10, 10 items) and looking at it: every award on its own line, none overlapping, all within the card. The Word output cannot be rendered here, so it is confirmed only structurally — the awards no longer sit on a fixed-line-height paragraph, which is what Word was honouring and the PDF was not. Ask the reporter to re-check in Word

## Phase 14: Defect — the PDF ignores fixed line spacing

Found while fixing T144. src/core/ooxml/layout/paragraphs.ts reduces `w:line` to a multiplier and
comments that "the fixed rules are handled by the renderer", but sets `lineSpacing: 1` for both
`exact` and `atLeast`, and nothing anywhere else reads `w:line`. So Word honoured the 1pt exact line
height and drew the awards on top of each other, while the PDF ignored it and looked fine.

That disagreement is the actual defect: FR-016 requires the PDF reproduce the supported set exactly,
and SUPPORTED_PDF_FEATURES publishes `w:spacing` as "Space before and after, and line spacing"
without qualification (FR-016a). Whether to implement the fixed rules or narrow the published claim
and warn is a requirements question, so it goes to `/speckit-clarify` before any code changes.

- [X] T148 Settle whether the PDF should implement `w:lineRule` exact and atLeast, or publish line spacing as automatic-only and warn on the fixed rules, via `/speckit-clarify` per FR-016, FR-016a, FR-016b. Settled 2026-08-26: implement both, mirroring the row-height rules already in FR-016c (FR-016e). When an exact line is too small for its own text, reproduce Word's overlap rather than quietly spacing it out, and name the affected members first, as FR-016d already does for clipped rows (FR-016f)
- [X] T149 Correct the false comment in src/core/ooxml/layout/paragraphs.ts that says the fixed line rules are handled by the renderer, whichever way T148 goes, per FR-016. It now reads that `auto` states spacing in 240ths of a line while the fixed rules carry twips, which is what the code does
- [X] T150 Carry the line rule and its value into the layout model instead of collapsing both fixed rules to single spacing, in src/core/ooxml/layout/paragraphs.ts and types.ts per FR-016e. Paragraph gained `lineHeightPt` and `lineRule`, mirroring the row's `heightPt`/`heightRule`. `RowHeightRule` became `HeightRule` because it is the same Word concept at both levels
- [X] T151 Apply the rules when measuring: `atLeast` grows a line whose content needs more room, `exact` holds the height whatever the content, in src/core/ooxml/layout/measure.ts per FR-016e. `resolveLineAdvance` sits beside `resolveRowHeight` and reads the same way
- [X] T152 Detect lines whose exact height is smaller than their own text needs and report which members they belong to, alongside the existing clipped-row path rather than as a second mechanism, in src/core/ooxml/layout/ and src/adapters/pdf/ per FR-016f. One mechanism: `findClipping` became `findContentFit` returning `{ clipped, overlapped }`, `findClippedDocuments` became `findUnfitDocuments`, and `findClippedMembers` became `findUnfitMembers`
- [X] T153 Name those members before the PDF is produced, by member and never by the text that overlapped, in src/ui/ per FR-016f, FR-024. A second alert beside the clipped-row one, saying the lines will print on top of each other in Word as well as the PDF, and pointing at the paragraph spacing to change
- [X] T154 Cover the rules with fixture tests and confirm by eye that a template with a deliberately small exact line height renders the same overlap the Word file shows, since this defect survived every structural check, in tests/ per FR-016e, FR-016f, SC-016. Five tests in tests/unit/layout.test.ts covering both rules and both overlap outcomes. Confirmed by eye: a 1pt exact line renders the same unreadable overlap the reporter saw in Word, and the same content with automatic spacing renders three clean lines. The first draft of the test put `<w:br/>` directly under `<w:p>`, which is not valid OOXML and was correctly ignored — the test was wrong, not the parser

## Phase 15: Convergence

The historical upload-only tasks below are superseded for built-ins by Phase 16; custom upload
coverage and the existing inspection/merge path remain required.

Scoped review on 2026-09-18 found that the content-fit alerts display member keys derived from names
and den values. The clarification preserves identification through row positions, not report values.

- [X] T155 CRITICAL - Add a failing invented-data browser regression for clipped-row and overlapping-line diagnostics in tests/e2e/privacy.spec.ts, then return member source-row indexes from src/ui/produce.ts and render one-based data-row references in src/ui/App.tsx; update README.md and verify both warnings remain actionable without names, member keys, or item content per Constitution I, FR-016d, FR-016f, FR-024, SC-006 (contradicts). Verified 2026-09-18: regression failed on an invented name before the fix; both alerts now identify grouped source rows and clear when the template is replaced. Production build and lint pass, 272 unit/fixture tests pass, and 33 browser tests pass; the five pre-existing T137 subsetting tests remain skipped.

## Phase 16: Template gallery (US2, US3, US5)

Scope: approved 2026-09-19 direct use and option B. Independent test: load a sample report,
preview and select any of four templates without uploading Word, produce Word/PDF, then exercise
custom upload and return-visit restoration. No dependency on unfinished T137/T143.

- [X] T156 [US2] Extend tests/fixtures/starter-template.test.ts for four styles, supported formatting, item content, deterministic output and five-member page counts 2/2/3/5; implement builders in src/templates/purchase-order-award-card.ts and registry metadata in src/templates/index.ts; update the Purchase Order template IDs in src/core/reports/ per FR-014c/g, FR-013b/d, SC-017. The failing letter fixture exposed the missing no-record-block branch in src/adapters/docx/merge-docx.ts; combined letters now merge each member and join parsed bodies with page breaks (FR-013d).
- [X] T157 [US2] Build accessible selection, download, enlarged preview and image-failure fallback in src/ui/steps/ChooseTemplate.tsx and src/styles.css; connect built-in/custom selection, stale-inspection clearing and remembered built-in IDs in src/ui/App.tsx per FR-014a/b/d/e/h, FR-028/029/030/031.
- [X] T158 [US3] Generate fictional merged-page PNGs in public/template-previews/ using the existing PDF.js rasterizer with a reproducible generation mode in tests/e2e/template-gallery.spec.ts; cover direct Word/PDF output, optional download, upload switching, preview errors, keyboard/dialog accessibility, restoration, blocked storage and same-origin requests per FR-014h, SC-007/013/014/017. Eight focused browser tests pass; preview inspection prompted using supported Arial for the letter to avoid the existing Calibri prose spacing defect.
- [X] T159 Update README.md with gallery layouts and preview-regeneration command; run focused tests, full unit/browser suites, lint/build, and desktop/tablet/phone checks for src/ui/steps/ChooseTemplate.tsx per FR-026/027 and SC-017. Verified 2026-09-19: 276 unit/fixture tests and 41 browser tests pass; five existing subsetting tests remain skipped. Lint and production build pass. Desktop/tablet gallery screenshots reviewed, phone guidance and keyboard/dialog/axe checks pass, previews match fresh renders. Human Word-print verification of physical pagination and cut lines remains outstanding; no Word application automation was available.

Dependencies: T156 -> T157 -> T158 -> T159. Template fixture testing and browser scenario authoring
can proceed independently after registry metadata settles; no parallel agent execution required.

## Phase 17: Spreadsheet purpose (US1)

- [X] T160 [US1] Add purpose and optional-download guidance beside step 6 in src/ui/App.tsx, link it to the button for assistive technology, update README.md, and verify the guidance plus document production without spreadsheet download in tests/e2e/produce.spec.ts per FR-012a. No transformation or output changes. Focused Playwright regression passed, including production build/typecheck; editor diagnostics clean.

## Phase 18: Compact ten-up cards (US2)

- [X] T161 [US2] Implement compact template and caption-driven two-column packing in the DOCX adapter; extend existing starter fixtures for FR-014i / SC-018 including overflow, odd count, per-member and determinism. All 40 focused template/merge/report-definition checks pass, including all-sample fit and explicit overflow.
- [X] T162 [US2] Register the fifth template, generate its actual sample preview, verify direct output/re-upload and responsive gallery, and update template-authoring/README/quickstart documentation per FR-014i. Preview and desktop/tablet screenshots visually checked; 44 browser tests pass (five existing skips), build/typecheck and lint pass. All 279 unit/fixture tests pass with --maxWorkers=2 --testTimeout=15000; default 5-second PDF fidelity tests timed out on this machine. Word physical printing remains manual.

## Phase 19: Single-page UX refinement (US1/US2/US3)

- [X] T163 [US1] Add stage jump navigation/focus, output summary and busy status in src/ui/App.tsx; stable anchors in existing step components per FR-035/a. Preserve privacy notice, warnings, phone guard and state. Keyboard regression verifies focused headings, unchanged stored preferences, retained subgroup/template choices and successful document download.
- [X] T164 [US2] Refine src/styles.css and existing gallery/filter controls for compact previews, selected/focus/disabled states, tables and light/dark contrast. Extend tests/e2e/template-gallery.spec.ts for navigation, state retention, accessibility and desktop/tablet screenshots per SC-019; update README.md. Verified 2026-09-19: 47 browser tests pass, five existing font-subsetting skips unchanged; lint/build/typecheck pass. Light/dark 1440px and 768px screenshots visually reviewed; axe, keyboard focus, privacy/storage and phone guard checks pass.

## Phase 20: Compact rotation correction (US2)

- [X] T166 [US2] Put Compact ten-up first in src/templates/index.ts per FR-014j; verify gallery order, default/invalid-ID fallback and saved-choice restoration in existing fixture, preferences and browser tests. Verified 2026-09-19: 37 focused unit/fixture tests and the browser order/default/restoration check pass; production build/typecheck pass, editor diagnostics clean.

- [X] T165 [US2] Correct FR-014i compact content to counterclockwise 90-degree rotation in Word/PDF/preview; extend existing layout and starter tests, support fixed-height btLr cells with fit checks, document supported direction, and regenerate/visually inspect preview without changing the grid or other templates. Verified 2026-09-19: failing layout regression first, then 283 unit/fixture tests and 15 gallery/raster browser tests pass; build/typecheck and lint pass. Word cell properties and actual PDF rotation matrices checked; actual preview visually reviewed. Word physical printing remains manual.

