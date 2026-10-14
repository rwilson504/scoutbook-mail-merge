# Implementation Plan: Descriptive Output Filenames

**Branch**: `002-descriptive-output-filenames` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-descriptive-output-filenames/spec.md`

## Summary

Replace generic combined merged-output download names with a deterministic, filesystem-safe base
composed from the recognized report type and selected template. Pass the naming context from the UI
into the existing output-production boundary, centralize sanitization and extension handling in a
pure helper, retain existing per-member archive entry names, and update end-to-end coverage and
user documentation.

## Technical Context

**Language/Version**: TypeScript 6, React 19

**Primary Dependencies**: Vite 8, React 19, existing DOCX/PDF/archive adapters

**Storage**: N/A; filename context exists only for the current browser session

**Testing**: Vitest 4 unit tests and Playwright end-to-end tests

**Target Platform**: Modern desktop browsers on Windows, macOS, and Linux

**Project Type**: Client-side web application

**Performance Goals**: Filename generation completes synchronously with no perceptible delay

**Constraints**: No PII in filenames; no network access; preserve existing output bytes and
per-member archive naming; valid filenames on common desktop filesystems

**Scale/Scope**: One report type label and one selected template label per output run; Word, PDF,
and combined-format archive delivery

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Privacy & PII Protection - PASS**: only report-definition and template metadata are used;
  no member record fields are accepted by the filename helper.
- **II. Spec-Driven Development - PASS**: spec, plan, and tasks precede implementation.
- **III. Deterministic, Testable Transformations - PASS**: filename composition is pure and covered
  independently; no transformation-core behavior changes.
- **IV. One Canonical Record Model - PASS**: output content and canonical member records are
  untouched.
- **V. Local-First Processing - PASS**: filename creation is entirely local and introduces no
  dependency or network request.
- **Data Handling & Security - PASS**: no generated artifact is committed and no diagnostic output
  gains record values.
- **Workflow & Quality Gates - PASS**: targeted unit/end-to-end tests, build, lint, and README update
  are planned.

Post-design re-check: **PASS**. The data model excludes record data, the contract limits naming to
non-PII metadata, and validation explicitly verifies format extensions and unchanged archive entries.

## Project Structure

### Documentation (this feature)

```text
specs/002-descriptive-output-filenames/
|-- plan.md
|-- research.md
|-- data-model.md
|-- quickstart.md
|-- contracts/
|   `-- download-filename.md
`-- tasks.md
```

### Source Code (repository root)

```text
src/
|-- core/
|   `-- summary/
|       `-- filenames.ts
`-- ui/
    |-- App.tsx
    `-- produce.ts

tests/
|-- unit/
|   `-- filenames.test.ts
`-- e2e/
    |-- network.spec.ts
    |-- produce.spec.ts
    |-- size-warning.spec.ts
    `-- template-gallery.spec.ts
```

**Structure Decision**: Keep filesystem-safe filename composition in the pure `src/core/summary`
area alongside existing per-member filename logic. The UI supplies the existing report and template
display names to `produceOutput`; output adapters remain unchanged.

## Complexity Tracking

No constitution violations.
