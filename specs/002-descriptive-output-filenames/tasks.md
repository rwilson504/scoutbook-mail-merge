# Tasks: Descriptive Output Filenames

**Input**: Design documents from `/specs/002-descriptive-output-filenames/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/download-filename.md`, `quickstart.md`

## Phase 1: Setup

**Purpose**: Confirm the existing filename and output surfaces before behavior changes.

- [X] T001 Review existing combined and per-member naming behavior in `src/core/summary/filenames.ts`, `src/ui/produce.ts`, and `src/ui/App.tsx`

---

## Phase 2: Foundational

**Purpose**: Establish the pure naming contract used by every output path.

- [X] T002 [P] Add unit coverage for safe report/template filename composition and fallbacks in `tests/unit/filenames.test.ts` (FR-001 through FR-009)
- [X] T003 Implement the pure output filename helper alongside existing per-member naming in `src/core/summary/filenames.ts` (FR-001 through FR-009)

**Checkpoint**: Filename composition is deterministic, safe, and independently tested.

---

## Phase 3: User Story 1 - Recognize Downloaded Merge Files (Priority: P1) - MVP

**Goal**: Make every downloaded merged-output container recognizable by report type and template
without changing per-member archive entry names.

**Independent Test**: Merge the de-identified Purchase Order report with built-in and uploaded
templates; verify combined Word/PDF filenames, archive names and entries, correct extensions,
sanitization, and unchanged per-member names.

- [X] T004 [US1] Accept output naming context and apply the descriptive base to combined documents and archives in `src/ui/produce.ts` (FR-001, FR-004, FR-005, FR-008, FR-010, FR-011)
- [X] T005 [US1] Pass the recognized report display name and selected template name into output production from `src/ui/App.tsx` (FR-002, FR-003, FR-009)
- [X] T006 [P] [US1] Update built-in and uploaded template download assertions in `tests/e2e/produce.spec.ts` and `tests/e2e/template-gallery.spec.ts` (FR-001 through FR-005)
- [X] T007 [P] [US1] Update archive and local-network regression assertions in `tests/e2e/size-warning.spec.ts` and `tests/e2e/network.spec.ts` (FR-004, FR-005, FR-009, FR-010, FR-011)

**Checkpoint**: The complete user story works independently for Word, PDF, both-format archives,
and per-member archives.

---

## Phase 4: Polish & Cross-Cutting Concerns

**Purpose**: Keep user guidance and repository quality gates aligned with the behavior.

- [X] T008 [P] Document descriptive merged-output filenames in `README.md`
- [X] T009 Run the unit, targeted end-to-end, build, and lint commands from `specs/002-descriptive-output-filenames/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1**: No dependencies.
- **Phase 2**: Starts after T001; T003 depends on the failing coverage in T002.
- **Phase 3**: T004 depends on T003; T005 depends on T004. T006 and T007 may be edited in parallel
  after the expected contract is established, then run after T005.
- **Phase 4**: Documentation can proceed after the behavior is settled; final validation depends on
  all implementation, tests, and documentation tasks.

### User Story Dependencies

- **User Story 1 (P1)**: Depends only on the foundational naming helper and is the complete MVP.

### Parallel Opportunities

- T002 can be prepared independently from production-code changes.
- T006 and T007 touch separate end-to-end files and can proceed in parallel after the final expected
  filenames are known.
- T008 is independent of test-file edits once behavior is implemented.

## Parallel Example: User Story 1

```text
Task: "Update built-in and uploaded template assertions in tests/e2e/produce.spec.ts and tests/e2e/template-gallery.spec.ts"
Task: "Update archive and network assertions in tests/e2e/size-warning.spec.ts and tests/e2e/network.spec.ts"
Task: "Document descriptive merged-output filenames in README.md"
```

## Implementation Strategy

### MVP First

1. Complete T001-T003 to establish and test deterministic filename composition.
2. Complete T004-T005 to wire naming metadata through all download paths.
3. Complete T006-T007 to prove User Story 1 end to end.
4. Complete T008-T009 to align documentation and pass quality gates.

### Traceability

- FR-001 through FR-009: T002-T007
- FR-010 and FR-011: T004 and T007
- SC-001 through SC-006: T002, T006, T007, and T009

## Notes

- All fixture data remains de-identified.
- Do not derive filenames from source report filenames or member records.
- Keep output bytes and existing per-member entry names unchanged.
