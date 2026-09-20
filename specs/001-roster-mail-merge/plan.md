# Implementation Plan: Scouting Report Mail Merge

**Branch**: `001-roster-mail-merge` | **Date**: 2026-08-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-roster-mail-merge/spec.md`

## Summary

Turn a Scouting America report — the Advancement Item Purchase Order first — into a mail-merge-ready
spreadsheet, merged Word documents, and PDF award cards, entirely in the leader's browser.

The approach is a static site with a pure, I/O-free transformation core and every document library
behind a thin adapter. Rows are grouped into one `MemberRecord` per member carrying an `EarnedItem`
list; the three output writers read that one model and nothing else. Word merge fields are
normalized into text tags in a pre-compilation pass, so the rest of the pipeline sees a single
placeholder syntax. Report types are shipped data, not code, which is what keeps adding a new export
free of changes to the model or the writers.

Each run selects a built-in Word template directly or uploads a custom template, then chooses
Word output, PDF output, or both. Built-ins can optionally be downloaded for editing. There is one
merge path for all templates. PDF is produced by walking the merged document's OOXML into a small
layout model and drawing it with pdf-lib, covering the documented formatting subset and warning on
anything outside it. That is the single largest piece of new work in this feature; see
[research.md](./research.md) R8 and R13.

The PDF renderer also honours table row height the way Word does — a row set to grow to at least a
height grows, a row held to an exact height keeps its geometry and clips — because the award-card
starter is cut from a shared sheet and a card that grows to fit its content stops lining up with the
other cards on the page (FR-016c, FR-016d, FR-014c-i).

The 2026-09-18 diagnostic correction keeps content-fit detection unchanged. `findUnfitMembers`
returns source-row indexes for each affected member instead of identity keys, and the UI formats
them as one-based data-row references (excluding the header), consistent with existing diagnostics.
An end-to-end regression in `tests/e2e/privacy.spec.ts` exercises both alerts with invented members
and asserts that names, keys, and item content never appear (FR-016d, FR-016f, FR-024, SC-006).

## Technical Context

Compact rotation correction (FR-014i): set `w:textDirection=btLr` on the compact member cell, retained
by two-column packing. Parse this direction for fixed-height rows; warn for unsupported directions
or unconstrained rotated rows. Lay out rotated cell content in swapped inner dimensions, transform
text baselines/underlines/shading counterclockwise, and draw PDF text with a 90-degree PDF rotation
(PDF coordinates run upward). Keep border geometry and all horizontal-layout paths unchanged.
Regenerate the actual compact preview and verify orientation, content fit, pagination and other
templates through existing layout/fixture/browser checks. No dependencies or data model changes.

Single-page UX refinement (FR-035/a, SC-019): preserve existing step components and conditional
rendering. Add in-page navigation with heading focus, stable section IDs and a skip link in App;
add IDs in FilterMembers/ChooseTemplate. Use existing React state for output summary and busy
status; no new persisted state, packages or external assets. Refine existing CSS with light/dark
tokens, five desktop gallery columns/two tablet columns, native radio-based segmented format
controls, clearly secondary spreadsheet/template downloads and a primary output button. Keep
navigation non-sticky to prevent focus occlusion at browser zoom. Extend existing gallery browser
tests for keyboard navigation, retained selections, screenshots and axe in both color schemes.

Design review: the original nine equally weighted sections lacked a navigation path; filter
labels were tightly packed; spreadsheet/template downloads competed with the final action; the
four-column gallery wrapped the fifth template into a tall second row. The refinement adds stage
shortcuts, 44px choice targets, clear primary/secondary action styling, an output summary, and five
compact desktop previews. Non-sticky navigation avoids covering headings or focused controls.
All warnings and the storage notice stay expanded; progressive disclosure of diagnostics is not
part of this change. Review screenshots in both color schemes at 1440px and 768px.

Compact ten-up amendment (FR-014i, SC-018): retain the canonical member data and existing row-loop
merge. Mark the compact template table with the nonvisual Word table caption
`scoutbook-compact-two-column-v1`. After merging, the DOCX adapter stacks each member row's cell
paragraphs into one card, then pairs cards into fixed-height rows, padding an odd pair with an
empty cell. Apply the same operation to combined and per-member output, independent of registry
identity, so downloaded/re-uploaded templates behave identically. Use portrait Letter, 0.5-inch
margins, two 3.75-inch columns and five 1.95-inch rows (leaving room for Word's trailing paragraph).
Use compact Arial text and existing clipping detection; add no new renderer or dependency.
Validate grid structure, order, page counts, determinism, all-sample fit, explicit overflow,
re-upload, previews, and gallery accessibility. This adapter step is necessary because the current
member loop repeats rows, not independent cells across a row.

Spreadsheet guidance (FR-012a): add concise static text beside the existing step 6 download button
in `src/ui/App.tsx`, associated with the button using `aria-describedby`. No export behavior changes.
Verify the explanation and optional nature in `tests/e2e/produce.spec.ts`, including a successful
document download without first downloading the workbook.

### Template gallery amendment (2026-09-19)

FR-014a/b/g/h and SC-017 extend the existing registry and ChooseTemplate step, not the renderer.
FR-014j supersedes the original simple four-up default: place `purchase-order-compact` first in
the registry, followed by simple four-up, colorful four-up, roomy two-up, and recognition letter.
Keep ID-based saved-choice restoration unchanged. Reuse the tested inline item-loop construction and exact row heights
of 3600 twips (four-up) and 7200 twips (two-up) on US Letter with half-inch margins. Letters have
no member loop; `mergeCombined` merges each member with `mergeOne`, joins parsed body nodes with
page breaks, and retains the original package and final section properties. This FR-013d branch
was missing and was exposed by the failing gallery fixture. Automatic item spacing allows long
lists to continue. All styles use supported OOXML and identical canonical fields; the letter
uses standard Arial after rendered-preview inspection showed Calibri prose spacing defects.

Registry metadata adds people-per-page and preview asset paths. Generate PNG previews from the
actual merged DOCX -> PDF using fictional sample members and the existing test-only PDF.js rasterizer;
ship only images under `public/template-previews/`. A reproducible Playwright generation command
regenerates these assets. No runtime viewer dependency, third-party assets, or loaded report data.
Gallery cards use labelled radios, download buttons, and an enlarged image in a native dialog.
Missing images expose an accessible fallback without disabling selection or download.

App state distinguishes a built-in identifier from session-only uploaded bytes. Resolve remembered
IDs against the current report, falling back to its first suitable starter; never reuse an
incompatible built-in after report changes. Reuse inspection/merge for both sources and clear stale
inspection while switching. Persist only an explicitly changed built-in identifier; report loading
and preference hydration must not write storage. Custom uploads never replace the remembered ID.

Verify all four templates with five-member pagination/content/determinism fixtures, browser
selection/download/upload/reload/storage-blocked tests, same-origin preview loading, keyboard/dialog
and axe checks, and desktop/tablet screenshots. Preserve phone guidance. Constitution I-V remain
satisfied: no new dependencies, no canonical-model changes, synthetic-only previews. Existing
dependency pinning drift and font-subsetting tasks remain outside this amendment.

**Language/Version**: TypeScript 6.0.3, ES2022, targeting evergreen desktop and tablet browsers

**Primary Dependencies**: React 19.2.8 + Vite 8.2.1 (app shell); PapaParse 5.6.0 (CSV);
write-excel-file 4.1.1 (XLSX); easy-template-x 7.2.6 (DOCX merge); pdf-lib ^1.17.1 +
@pdf-lib/fontkit ^1.1.1 (PDF rendering); fflate 0.8.3 (archives); self-hosted Carlito in four styles
— the only font family shipped, because Arial, Times New Roman, and Courier New map to pdf-lib's
standard-14 fonts at zero bytes (research.md R13)

**Storage**: Browser `localStorage`, one namespaced key, allowlisted interface preferences only. On
by default, written only when the leader changes a remembered choice, and announced up front. No
database, no server-side storage, no report data persisted.

**Testing**: Vitest 4.1.10 (unit and fixture, including determinism); Playwright ^1.62.1 (browser:
privacy, network, storage-blocked, viewport, produce)

**Target Platform**: Static site on GitHub Pages, served from `/scoutbook-mail-merge/` under an
existing custom domain

**Project Type**: Single-project static web application — no backend of any kind

**Performance Goals**: 500 members, all formats, under 60 seconds on a typical laptop (SC-003);
several thousand rows shows progress rather than appearing frozen

**Constraints**: No backend and no third-party runtime service; every asset loads from the app's own origin
(FR-025); must work when storage is blocked (FR-031); byte-identical output across runs (FR-011);
no report field values in any message or in storage (FR-024, FR-029); font subsetting stays off,
which trades roughly 1 MB per PDF for output that actually renders (research.md R13)

**Scale/Scope**: Single-user, single-file-at-a-time. Five user stories, 76 functional requirement
clauses across FR-001–FR-034, 14 success criteria, one report type in v1 with four more anticipated.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Initial | Post-design |
|---|---|---|---|
| I. Privacy & PII Protection | No real roster data anywhere; no report values in messages, logs, or storage; generated output git-ignored | PASS | **PASS** — `RecordFlag` carries `fieldId` + row index and no value, so FR-024 holds by construction; preferences allowlist plus a Playwright fixture-value scan enforces FR-029 |
| II. Spec-Driven Development | spec, plan, tasks precede code | PASS | **PASS** — no implementation code written by this command |
| III. Deterministic, Testable Transformations | Pure core, separable from I/O; fixture-backed rules; identical output per run | PASS | **PASS** — `core/` is I/O-free with libraries behind adapters; determinism is an explicit test, and R7/R9 name the timestamp traps that would otherwise fail it silently |
| IV. One Canonical Record Model | All formats derive from one model; writers never re-parse | PASS | **PASS** — writers consume `MemberRecord[]` only; the PDF renderer consumes the merged DOCX produced from that model rather than re-deriving anything from the source report |
| V. Local-First Processing | No roster data transmitted; every asset loads from the app's own origin | PASS | **PASS** — no runtime call ever leaves the origin, proven by a Playwright interceptor that aborts and records any outbound request during a full merge. The 2026-08-25 clarification confirmed offline operation was never a goal, so the earlier "named risk" about fetching fonts at PDF time no longer applies |

**Additional constitution constraints checked**

- *Dependencies pinned* — exact versions in `package.json`, lockfile committed.
- *No dependency reaching the network during a merge* — verified by the interception test, not by
  reading documentation.
- *Fail loudly* — rejected rows carry reason codes; partial output is reported as partial.
- *`.gitignore` excludes generated output* — already present and MUST NOT be weakened.

**Gate result**: PASS. No unresolved conflicts — the earlier PDF scope conflict is closed by the
always-upload clarification and the subset renderer. Principle V carries no open risk: the
2026-08-25 clarification established that offline operation was never a goal, so same-origin font
loading is compliant and T127 was reverted rather than kept.

**Re-checked 2026-08-26** after the per-member PDF clarifications. All five principles still PASS.
The verification harness of R16 adds a rasterizing dependency used only by tests, never shipped to
the browser, so Principle V is untouched — but the "dependencies pinned" constraint above applies to
it, exact-pinned like `@axe-core/playwright`.

## Project Structure

### Documentation (this feature)

```text
specs/001-roster-mail-merge/
├── plan.md                          # This file
├── research.md                      # Phase 0 output
├── data-model.md                    # Phase 1 output
├── quickstart.md                    # Phase 1 output
├── contracts/                       # Phase 1 output
│   ├── report-type-definition.md
│   ├── template-authoring.md
│   └── preferences-storage.md
├── checklists/requirements.md
└── tasks.md                         # /speckit-tasks — not created here
```

### Source Code (repository root)

```text
src/
├── core/                     # pure, I/O-free — no imports from adapters/ or ui/
│   ├── model/                # MemberRecord, EarnedItem, RunSummary, FieldId
│   ├── reports/              # shipped ReportType definitions + identification
│   ├── mapping/              # field mapping, manual override, capability gating
│   ├── normalize/            # names, phones, dates, address block
│   ├── group/                # row -> member grouping, conflict + duplicate flags
│   ├── filter/               # member type, subgroup, column selection
│   ├── ooxml/                # merge-field normalization; OOXML -> layout model
│   └── summary/              # RunSummary assembly
├── adapters/                 # the only place a document library is imported
│   ├── csv/                  # PapaParse
│   ├── workbook/             # write-excel-file
│   ├── docx/                 # easy-template-x
│   ├── pdf/                  # pdf-lib drawing pass + font embedding
│   ├── archive/              # fflate, fixed timestamps
│   └── preferences/          # localStorage, trial-write detection
├── templates/                # starter templates, immediate use and optional download
├── fonts/                    # self-hosted metric-compatible TTFs
└── ui/                       # React wizard; imports core/ and adapters/ only

tests/
├── unit/                     # normalization, grouping, identification, mapping
├── fixtures/                 # determinism, merge-field variants, end-to-end core
└── e2e/                      # Playwright: privacy, network, storage-blocked, viewport

samples/                      # de-identified sample exports and fixture templates
```

**Structure Decision**: Single project. The `core/` ↔ `adapters/` split is the load-bearing
decision — it is what makes constitution Principles III and IV mechanically enforceable rather than
aspirational, and it is why swapping a document library later is cheap. A lint rule MUST forbid
`core/` from importing `adapters/`, `ui/`, or any third-party document library; without it the
boundary erodes silently.

## Spec amendments applied

The initial always-upload clarification closed the PDF scope conflict. Its upload-only workflow
was superseded on 2026-09-19 by direct built-in selection; the historical changes below retain context.

| Spec item | Change |
|---|---|
| FR-014a–f | Built-in templates became **starter templates** — downloaded, optionally edited, then uploaded. A Word template is now required for every run, and output format is chosen per run |
| FR-016 | Now explicitly covers **any uploaded template**, not only ones we author. Achievable because the renderer targets the documented subset that was already agreed |
| Key Entities | Added `Starter Template`; `Merge Template` is always leader-uploaded |
| FR-016a | Satisfied by [contracts/template-authoring.md](./contracts/template-authoring.md), which carries the supported-formatting list |

The 2026-08-25 clarification session amended the spec again, after manual testing of the PDF output.

| Spec item | Change |
|---|---|
| FR-016c, FR-016d | PDF MUST reproduce template row height following Word's own rule — `atLeast` grows, `exact` holds and clips — and MUST name the members whose content was clipped before producing output |
| FR-014c-i | The award card starter MUST set an exact card height, so every card on a sheet is identical and the sheet cuts on a straight line |
| FR-028, FR-028a, FR-032 | Preferences are on by default rather than opt-in, written only when a remembered choice changes, and announced in a notice at the top of the page |
| FR-015c | Per-member PDF above a threshold warns first with size and time, offers the combined PDF, and still lets the leader continue |
| SC-015, SC-016 | A single-member PDF stays under 150 KB, and any change to how the app carries text is proved by comparing rendered pages rather than by structural validation (R16) |

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Custom OOXML → PDF subset renderer | PDF must work for any uploaded template, and no browser library converts DOCX to PDF. Scoped to the already-agreed formatting subset, with warnings outside it | Browser Save-as-PDF cannot produce a file, so per-member PDF archives are impossible; rasterizing produces unsearchable output; every conversion service is a third party |
| Custom Word merge-field normalization pass | FR-017a requires accepting merge fields, and no browser library reads them | Supporting only typed tokens was offered during clarification and declined; the leader chose both syntaxes |
| One self-hosted font family (Carlito, four styles) | Calibri is the default in every Scouting export and has no standard-14 equivalent, and metric compatibility keeps PDF line breaks identical to Word's | Visually similar fonts with different metrics reflow every line, defeating the point of the renderer; a font CDN is a third-party network call. Liberation was dropped once Arial, Times New Roman, and Courier New proved mappable to standard-14 at zero bytes |
| Font subsetting through pdf-lib disabled | pdf-lib's subsetter drops nearly every glyph while leaving the PDF structurally valid and text-extractable, so the damage is invisible to every check except rasterizing | Subsetting would cut a PDF from ~1 MB to ~107 KB, but no amount of structural validation catches the failure — only looking at the rendered page does |
| Subsetting the font ourselves before pdf-lib sees it, plus a rendered-page comparison harness (R16) | Whole-font embedding was weighed for one document, never against the per-member path: measured at 0.9 MB and 347 ms each, 500 members is ~448 MB and ~173 s, breaking SC-003 and very likely the browser tab | Leaving it alone caps per-member PDF behind a permanent warning (FR-015c); pdf-lib's own subsetter is settled as unusable by R8; no structural or text-extraction check can substitute for comparing the rendered page |
