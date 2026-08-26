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

Every run uploads a Word template — either a starter template downloaded from the app, optionally
edited, or the leader's own file — and then chooses Word output, PDF output, or both. There is one
merge path for all templates. PDF is produced by walking the merged document's OOXML into a small
layout model and drawing it with pdf-lib, covering the documented formatting subset and warning on
anything outside it. That is the single largest piece of new work in this feature; see
[research.md](./research.md) R8 and R13.

The PDF renderer also honours table row height the way Word does — a row set to grow to at least a
height grows, a row held to an exact height keeps its geometry and clips — because the award-card
starter is cut from a shared sheet and a card that grows to fit its content stops lining up with the
other cards on the page (FR-016c, FR-016d, FR-014c-i).

## Technical Context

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
├── templates/                # starter .docx templates, offered for download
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

The always-upload clarification closed the PDF scope conflict rather than requiring the requirement
to be narrowed. `spec.md` has been updated accordingly.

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
