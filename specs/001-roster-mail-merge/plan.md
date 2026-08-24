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

## Technical Context

**Language/Version**: TypeScript 5.x, ES2022, targeting evergreen desktop and tablet browsers

**Primary Dependencies**: React 19 + Vite 6 (app shell); PapaParse (CSV); write-excel-file (XLSX);
easy-template-x (DOCX merge); pdf-lib + @pdf-lib/fontkit (PDF rendering); fflate (archives);
self-hosted Carlito and Liberation font families (metric-compatible substitutes)

**Storage**: Browser `localStorage`, one namespaced key, allowlisted interface preferences only. No
database, no server-side storage, no report data persisted.

**Testing**: Vitest (unit and fixture, including determinism); Playwright (browser: offline,
storage-blocked, viewport)

**Target Platform**: Static site on GitHub Pages, served from `/scoutbook-mail-merge/` under an
existing custom domain

**Project Type**: Single-project static web application — no backend of any kind

**Performance Goals**: 500 members, all formats, under 60 seconds on a typical laptop (SC-003);
several thousand rows shows progress rather than appearing frozen

**Constraints**: No backend and no third-party runtime service; must work offline after load
(FR-025); must work when storage is blocked (FR-031); byte-identical output across runs (FR-011);
no report field values in any message or in storage (FR-024, FR-029)

**Scale/Scope**: Single-user, single-file-at-a-time. Four user stories, 34 functional requirements,
one report type in v1 with four more anticipated.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Gate | Initial | Post-design |
|---|---|---|---|
| I. Privacy & PII Protection | No real roster data anywhere; no report values in messages, logs, or storage; generated output git-ignored | PASS | **PASS** — `RecordFlag` carries `fieldId` + row index and no value, so FR-024 holds by construction; preferences allowlist plus a Playwright fixture-value scan enforces FR-029 |
| II. Spec-Driven Development | spec, plan, tasks precede code | PASS | **PASS** — no implementation code written by this command |
| III. Deterministic, Testable Transformations | Pure core, separable from I/O; fixture-backed rules; identical output per run | PASS | **PASS** — `core/` is I/O-free with libraries behind adapters; determinism is an explicit test, and R7/R9 name the timestamp traps that would otherwise fail it silently |
| IV. One Canonical Record Model | All formats derive from one model; writers never re-parse | PASS | **PASS** — writers consume `MemberRecord[]` only; the PDF renderer consumes the merged DOCX produced from that model rather than re-deriving anything from the source report |
| V. Local-First and Offline by Default | No roster data transmitted; core path works offline | PASS | **PASS** — no runtime network calls; fonts and assets self-hosted; a Playwright interceptor fails the build on any outbound request during a run |

**Additional constitution constraints checked**

- *Dependencies pinned* — exact versions in `package.json`, lockfile committed.
- *No dependency reaching the network during a merge* — verified by the interception test, not by
  reading documentation.
- *Fail loudly* — rejected rows carry reason codes; partial output is reported as partial.
- *`.gitignore` excludes generated output* — already present and MUST NOT be weakened.

**Gate result**: PASS. No unresolved conflicts — the earlier PDF scope conflict is closed by the
always-upload clarification and the subset renderer.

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
└── e2e/                      # Playwright: privacy, offline, storage-blocked, viewport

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

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Custom OOXML → PDF subset renderer | PDF must work for any uploaded template, and no browser library converts DOCX to PDF. Scoped to the already-agreed formatting subset, with warnings outside it | Browser Save-as-PDF cannot produce a file, so per-member PDF archives are impossible; rasterizing produces unsearchable output; every conversion service is a third party |
| Custom Word merge-field normalization pass | FR-017a requires accepting merge fields, and no browser library reads them | Supporting only typed tokens was offered during clarification and declined; the leader chose both syntaxes |
| Four self-hosted font families | Metric compatibility keeps PDF line breaks identical to Word's | Visually similar fonts with different metrics reflow every line, defeating the point of the renderer; a font CDN is a third-party network call |

