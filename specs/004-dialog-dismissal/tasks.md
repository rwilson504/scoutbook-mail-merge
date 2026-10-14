# Tasks: Dialog Dismissal

## Phase 1: Setup

- [X] T001 Review current dialog markup and gallery dismissal coverage in `src/ui/steps/ChooseTemplate.tsx` and `tests/e2e/template-gallery.spec.ts`

## Phase 2: Foundational

- [X] T002 [P] Add failing Escape, backdrop, internal-click, focus-return, state-preservation, and accessibility scenarios in `tests/e2e/template-gallery.spec.ts` (FR-001 through FR-007)

## Phase 3: User Story 1 - Dismiss a Dialog Naturally (Priority: P1)

**Independent Test**: Open the preview and exercise Escape, backdrop, internal content, and Close
preview while checking focus and selected-template state.

- [X] T003 [US1] Add guarded backdrop-click dismissal while preserving native Escape handling in `src/ui/steps/ChooseTemplate.tsx` (FR-001 through FR-007)
- [X] T004 [US1] Complete dialog interaction and Axe assertions in `tests/e2e/template-gallery.spec.ts` (SC-001 through SC-004)

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T005 [P] Document Escape and backdrop dismissal in `README.md`
- [X] T006 Run the gallery browser suite, build, lint, and diff checks from `specs/004-dialog-dismissal/quickstart.md`

## Dependencies & Execution Order

- T002 follows T001 and precedes implementation.
- T003 follows the failing test in T002.
- T004 follows T003.
- T005 can proceed after behavior is settled; T006 depends on all prior tasks.

## Implementation Strategy

Implement the single P1 story as the MVP, retaining native dialog semantics and adding only the
missing backdrop interaction.

## Traceability

- FR-001 through FR-007: T002 through T004
- SC-001 through SC-004: T004 and T006
