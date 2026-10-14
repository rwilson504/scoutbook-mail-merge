# Tasks: Section 508 Keyboard Accessibility

## Phase 1: Setup

- [X] T001 Review app semantics, focus styles, dialog behavior, and existing Axe coverage in `src/`, `tests/e2e/accessibility.spec.ts`, and `tests/e2e/template-gallery.spec.ts`
- [X] T002 Record authoritative Section 508, WCAG keyboard, and modal-dialog sources in `specs/005-section-508-keyboard/research.md`

## Phase 2: Foundational

- [X] T003 [P] Add failing keyboard-entry, native arrow-selection, visible-focus, and dialog Tab-containment scenarios in `tests/e2e/template-gallery.spec.ts` and `tests/e2e/accessibility.spec.ts` (FR-001 through FR-009)

## Phase 3: User Story 1 - Select a Template by Keyboard (Priority: P1)

- [X] T004 [US1] Reorder the template radio choice before Preview and Download Word in `src/ui/steps/ChooseTemplate.tsx` (FR-001, FR-002, FR-004, FR-007)
- [X] T005 [US1] Preserve or strengthen the high-contrast radio focus indicator in `src/styles.css` (FR-003)
- [X] T006 [US1] Complete keyboard-only gallery assertions in `tests/e2e/template-gallery.spec.ts` (SC-001, SC-002)

## Phase 4: User Story 2 - Understand Dialog Keyboard Behavior (Priority: P2)

- [X] T007 [US2] Add Tab, Shift+Tab, Escape, and focus-return assertions for the open preview in `tests/e2e/template-gallery.spec.ts` (FR-005, FR-006, SC-003)

## Phase 5: User Story 3 - Review Section 508 Readiness (Priority: P3)

- [X] T008 [P] [US3] Complete evidence, findings, remediation status, and remaining-manual-testing sections in `specs/005-section-508-keyboard/section-508-review.md` (FR-008, SC-004, SC-005)
- [X] T009 [P] [US3] Update keyboard and dialog usage guidance in `README.md`

## Phase 6: Reusable Section 508 Skill

- [X] T010 Create reusable skill guidance in `D:\rwilson504\agent-plugins-personal\src\skills\app-section-508-review\SKILL.md`
- [X] T011 Register the private general-app accessibility plugin in `D:\rwilson504\agent-plugins-personal\plugins.yml`
- [X] T012 Build, lint, parser-check, commit, push, and report status for `D:\rwilson504\agent-plugins-personal`

## Phase 7: Validation

- [X] T013 Run browser accessibility/gallery suites, build, lint, and diff checks from `specs/005-section-508-keyboard/quickstart.md`

## Phase 8: User Story 1 Follow-up - Tab to Every Template

- [X] T014 [US1] Add failing tests that begin with Compact ten-up selected, Tab to a different template's Select control, and activate it with Enter and Space in `tests/e2e/template-gallery.spec.ts` (FR-001 through FR-004, FR-009)
- [X] T015 [US1] Replace the template radio group with one native Select button per card and expose selected state with `aria-pressed` in `src/ui/steps/ChooseTemplate.tsx` (FR-001, FR-002, FR-004, FR-007)
- [X] T016 [US1] Preserve visible keyboard focus and distinguish selected Select controls in `src/styles.css` (FR-003)
- [X] T017 [P] [US3] Update the remediated finding and keyboard instructions for per-card Select controls in `specs/005-section-508-keyboard/section-508-review.md` and `README.md` (FR-008)
- [X] T018 Run browser accessibility/gallery suites, build, lint, and diff checks from `specs/005-section-508-keyboard/quickstart.md`

## Dependencies

- T003 follows T001-T002 and precedes app implementation.
- T004-T005 follow T003; T006 follows both.
- T007 can proceed after T003.
- T008-T009 follow verified results.
- T010-T012 are sequential marketplace work and can proceed independently of app code after research.
- T013 depends on all repository implementation and documentation tasks.
- T014 precedes T015-T016; T017 follows verified behavior; T018 depends on T014-T017.

## Traceability

- FR-001 through FR-004 and FR-007: T003-T006, T014-T016
- FR-005 and FR-006: T003 and T007
- FR-008: T008
- FR-009: T003, T006, T007, T014
- SC-001 through SC-005: T006-T008, T013-T018
