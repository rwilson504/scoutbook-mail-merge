# Tasks: Clickable Template Cards

**Input**: Design documents from `/specs/003-clickable-template-cards/`

## Phase 1: Setup

- [X] T001 Review current template-card selection, preview, download, and accessibility coverage in `src/ui/steps/ChooseTemplate.tsx` and `tests/e2e/template-gallery.spec.ts`

## Phase 2: Foundational

- [X] T002 [P] Add failing card-click and nested-control exclusion scenarios in `tests/e2e/template-gallery.spec.ts` (FR-001 through FR-005, FR-008)

## Phase 3: User Story 1 - Select a Template from Its Card (Priority: P1)

**Goal**: Select a built-in template from non-interactive card content without changing nested
control or keyboard behavior.

**Independent Test**: Click card descriptions and padding, Preview, Download Word, and radio controls;
confirm only eligible card targets change selection and existing accessibility checks pass.

- [X] T003 [US1] Extract one built-in template selection callback and add guarded card-click handling in `src/ui/steps/ChooseTemplate.tsx` (FR-001 through FR-005, FR-007, FR-008)
- [X] T004 [P] [US1] Add the selectable-card pointer affordance while preserving nested control cursors in `src/styles.css` (FR-006)
- [X] T005 [US1] Complete browser assertions for all template cards, keyboard selection, preview, download, status, and Axe checks in `tests/e2e/template-gallery.spec.ts` (SC-001 through SC-004)

## Phase 4: Polish & Cross-Cutting Concerns

- [X] T006 [P] Document template card click behavior in `README.md`
- [X] T007 Run the targeted browser suite, build, lint, and diff checks from `specs/003-clickable-template-cards/quickstart.md`

## Dependencies & Execution Order

- T002 follows T001 and precedes implementation.
- T003 and T004 can proceed in parallel after T002 because they touch different files.
- T005 depends on T003 and T004.
- T006 can proceed after the interaction behavior is settled.
- T007 depends on all prior tasks.

## Parallel Opportunities

```text
Task: "Implement guarded card-click handling in src/ui/steps/ChooseTemplate.tsx"
Task: "Add selectable-card cursor styling in src/styles.css"
```

## Implementation Strategy

Complete the single P1 story as the MVP: first capture the interaction contract in browser tests,
then implement selection and styling, then run all gallery accessibility and regression coverage.

## Traceability

- FR-001 through FR-005, FR-007, FR-008: T002, T003, T005
- FR-006: T004, T005
- SC-001 through SC-004: T005, T007
