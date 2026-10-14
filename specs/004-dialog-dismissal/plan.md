# Implementation Plan: Dialog Dismissal

**Branch**: `004-dialog-dismissal` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/004-dialog-dismissal/spec.md`

## Summary

Preserve native modal-dialog Escape handling and add guarded backdrop-click dismissal to the current
template preview. Distinguish the dialog backdrop from internal content by closing only when the
dialog itself is the click target, then verify Escape, backdrop, internal clicks, visible Close,
focus return, state preservation, and accessibility in the existing gallery browser suite.

## Technical Context

**Language/Version**: TypeScript 6, React 19

**Primary Dependencies**: Native HTML modal dialog, existing React UI and Playwright tests

**Storage**: N/A

**Testing**: Playwright browser tests with Axe accessibility checks

**Target Platform**: Modern desktop browsers

**Project Type**: Client-side web application

**Performance Goals**: Dismissal occurs in the initiating interaction

**Constraints**: Preserve native Escape/focus behavior; internal content clicks cannot dismiss;
template selection remains unchanged; no dependency

**Scale/Scope**: One current modal dialog with a reusable interaction convention for future dialogs

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Privacy & PII Protection - PASS**: no roster data is read or exposed.
- **II. Spec-Driven Development - PASS**: artifacts precede implementation.
- **III/IV. Transformation and Canonical Model - PASS**: no core or output change.
- **V. Local-First Processing - PASS**: no network behavior.
- **Workflow & Quality Gates - PASS**: focused interaction and accessibility tests are planned.

Post-design re-check: **PASS**. The design relies on native semantics and adds only a guarded
backdrop interaction.

## Project Structure

```text
src/ui/steps/ChooseTemplate.tsx
tests/e2e/template-gallery.spec.ts
README.md
specs/004-dialog-dismissal/
```

**Structure Decision**: Keep dismissal behavior with the current dialog and validate it through the
existing browser suite.

## Complexity Tracking

No constitution violations.
