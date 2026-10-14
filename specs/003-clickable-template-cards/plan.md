# Implementation Plan: Clickable Template Cards

**Branch**: `003-clickable-template-cards` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-clickable-template-cards/spec.md`

## Summary

Make non-interactive areas of each built-in template card select that template while preserving the
radio input as the semantic keyboard control. Centralize the existing selection side effects in one
callback, use guarded event delegation on the card so nested interactive controls retain their own
behavior, add a pointer affordance, and cover selection/exclusion behavior in browser tests.

## Technical Context

**Language/Version**: TypeScript 6, React 19

**Primary Dependencies**: Existing React UI and Playwright accessibility/browser tests

**Storage**: Existing browser preference storage; no schema change

**Testing**: Playwright end-to-end tests and Axe accessibility checks

**Target Platform**: Modern desktop browsers with pointer, keyboard, and assistive technology input

**Project Type**: Client-side web application

**Performance Goals**: Selection responds within the same interaction frame

**Constraints**: Nested Preview and Download Word controls must not trigger card selection; radio
semantics and focus behavior must remain unchanged; no new dependency

**Scale/Scope**: Five current built-in template cards and future cards rendered by the same component

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Privacy & PII Protection - PASS**: the change handles only template identifiers and UI events.
- **II. Spec-Driven Development - PASS**: feature artifacts precede implementation.
- **III. Deterministic, Testable Transformations - PASS**: no transformation-core change.
- **IV. One Canonical Record Model - PASS**: output data is unaffected.
- **V. Local-First Processing - PASS**: no network or dependency change.
- **Workflow & Quality Gates - PASS**: behavior, exclusion, keyboard, and accessibility tests are planned.

Post-design re-check: **PASS**. The contract preserves semantic radio controls and excludes nested
interactive elements from delegated selection.

## Project Structure

### Documentation (this feature)

```text
specs/003-clickable-template-cards/
|-- plan.md
|-- research.md
|-- data-model.md
|-- quickstart.md
|-- contracts/
|   `-- template-card-interaction.md
`-- tasks.md
```

### Source Code (repository root)

```text
src/
|-- styles.css
`-- ui/steps/ChooseTemplate.tsx

tests/e2e/template-gallery.spec.ts
```

**Structure Decision**: Keep the interaction in the existing card-rendering component and its
existing stylesheet; extend the gallery browser suite that already covers selection and accessibility.

## Complexity Tracking

No constitution violations.
