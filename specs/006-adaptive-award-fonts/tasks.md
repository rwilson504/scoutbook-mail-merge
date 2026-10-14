# Tasks: Adaptive Award Font Sizes

## Phase 1: Setup

- [X] T001 Confirm built-in award run structure, merge ordering, and fixed-height fit signals in `src/templates/purchase-order-award-card.ts`, `src/adapters/docx/merge-docx.ts`, and `src/adapters/pdf/docx-to-pdf.ts`

## Phase 2: Foundational

- [X] T002 [P] Add failing inspection and OOXML mutation tests for standard and Compact size profiles in `tests/fixtures/starter-template.test.ts`
- [X] T003 [P] Add failing browser tests for preferred sizes, adaptive down-sizing, mixed member densities, and Word/PDF agreement in `tests/e2e/template-gallery.spec.ts`

## Phase 3: User Story 1 - Read Awards More Easily

- [X] T004 [US1] Mark built-in award-label runs and raise preferred sizes in `src/templates/purchase-order-award-card.ts` (FR-001, FR-002, FR-009, FR-010)
- [X] T005 [US1] Detect built-in adaptive award profiles while leaving uploaded templates unmarked in `src/adapters/docx/inspect-template.ts` (FR-001, FR-002, FR-009)
- [X] T006 [US1] Apply one or more member award font sizes to marked OOXML runs in `src/adapters/docx/merge-docx.ts` (FR-005, FR-006)

## Phase 4: User Story 2 - Keep Long Lists Inside Their Layout

- [X] T007 [US2] Select the largest fitting candidate per member using existing layout fit results in `src/adapters/docx/adaptive-award-fonts.ts` (FR-003 through FR-008, FR-011)
- [X] T008 [US2] Integrate shared size decisions into content-fit warnings and all combined/per-member Word/PDF paths in `src/ui/produce.ts` (FR-005 through FR-009)
- [X] T009 [US2] Complete fixture and browser assertions for boundary sizes, minimum-size warnings, unchanged custom templates, page counts, and card geometry in `tests/fixtures/starter-template.test.ts` and `tests/e2e/template-gallery.spec.ts` (SC-001 through SC-006)

## Phase 5: Polish and Validation

- [X] T010 [P] Update built-in template guidance in `README.md`
- [X] T011 Regenerate fictional built-in preview assets under `public/template-previews/`
- [X] T012 Run focused fixture/browser tests, build, lint, and diff checks from `specs/006-adaptive-award-fonts/quickstart.md`
- [X] T013 Add and execute desktop Word pagination, font-size, and PDF-export validation in `scripts/test-word-desktop.ps1` and `tests/fixtures/word-desktop-validation.test.ts`

## Dependencies

- T002-T003 follow T001 and precede implementation.
- T004-T006 follow T002.
- T007 follows T004-T006.
- T008 follows T007.
- T009 follows T008.
- T010 can proceed after T008; T011 follows T009; T012 depends on all implementation tasks.

## Traceability

- FR-001 through FR-002: T002, T004-T005
- FR-003 through FR-008 and FR-011: T003, T006-T009
- FR-009 through FR-010: T003-T005, T008-T009
- SC-001 through SC-006: T003, T009, T012
