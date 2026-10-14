# Feature Specification: Section 508 Keyboard Accessibility

**Feature Branch**: `main`

**Created**: 2026-10-13

**Status**: Draft

**Input**: User description: "Review the app for Section 508 compliance, clarify dialog keyboard behavior, and make template selection discoverable and operable from the keyboard."

## Clarifications

### Session 2026-10-13

- Q: When you say the Tab key should close the preview, did you mean the Escape key? -> A: Yes. Keep Tab for focus navigation within the dialog and use Escape to close it.
- Q: Should each template card have its own keyboard-focusable Select control so Tab can reach every template and Enter or Space selects it? -> A: Use a Select control on every card.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Select a Template by Keyboard (Priority: P1)

A keyboard-only unit leader can Tab to every built-in template, perceive which template has focus
and which is selected, and select a different template with Enter or Space.

**Why this priority**: Template selection is required to produce output. It must be discoverable and
operable without a mouse under Section 508 and WCAG keyboard requirements.

**Independent Test**: Begin with a template selected, move focus to the template section, Tab through
the card controls to a different template's Select control, press Enter or Space, and verify a visible
focus indicator, selected state, and status update.

**Acceptance Scenarios**:

1. **Given** a template is already selected, **When** the leader tabs into and through the built-in template gallery, **Then** every card's Select control is reached in document order before that card's Preview and Download Word controls.
2. **Given** focus is on a different template's Select control, **When** the leader presses Enter or Space, **Then** that template becomes selected and its selected state is announced.
3. **Given** a template Select control has keyboard focus, **When** the leader observes the card, **Then** a visible high-contrast focus indicator identifies the focused control.
4. **Given** a template has been selected by keyboard, **When** the leader continues tabbing, **Then** every remaining template Select, Preview, and Download Word control remains keyboard-operable.

### User Story 2 - Understand Dialog Keyboard Behavior (Priority: P2)

A keyboard-only leader can move focus within a template preview with Tab or Shift+Tab and close it
with Escape, with focus returning to the Preview control.

**Why this priority**: Dialog focus containment and Escape dismissal are established accessible
interaction conventions; Tab must not unexpectedly dismiss a modal.

**Independent Test**: Open a preview with the keyboard, press Tab and Shift+Tab to confirm focus
remains in the dialog, then press Escape and confirm dismissal and focus return.

**Acceptance Scenarios**:

1. **Given** the preview dialog is open, **When** the leader presses Tab or Shift+Tab, **Then** focus remains within the dialog and it stays open.
2. **Given** the preview dialog is open, **When** the leader presses Escape, **Then** it closes and focus returns to the Preview control.

### User Story 3 - Review Section 508 Readiness (Priority: P3)

A maintainer receives an evidence-based Section 508 review that distinguishes automated passes,
verified keyboard behavior, identified gaps, remediations, and remaining manual testing.

**Why this priority**: Automated checks alone cannot establish legal conformance; a durable review
prevents a passing scan from being mistaken for complete compliance.

**Independent Test**: Review the report and confirm every claim cites code, a test result, or an
authoritative requirement, with untested assistive-technology checks clearly identified.

**Acceptance Scenarios**:

1. **Given** the review is complete, **When** a maintainer reads it, **Then** automated and manual evidence, fixed findings, and residual testing needs are clearly separated.

### Edge Cases

- A previously selected template does not remove any other template's Select control from the Tab
  sequence.
- If no template is selected, every template Select control remains keyboard reachable.
- Tab does not close a dialog, even when only one element inside it can receive focus.
- Keyboard selection preserves uploaded-template cancellation, saved preference, and status behavior.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every built-in template MUST expose a native Select button in the Tab sequence, ordered before that card's Preview and Download Word controls.
- **FR-002**: Enter or Space on any template's Select button MUST select that template, including when a different template is already selected.
- **FR-003**: A keyboard-focused template Select button MUST have a visible focus indicator meeting non-text contrast expectations and MUST expose its selected state programmatically.
- **FR-004**: Every template's Select, Preview, and Download Word controls MUST remain keyboard reachable in document order.
- **FR-005**: Tab and Shift+Tab MUST keep focus inside an open modal dialog and MUST NOT dismiss it.
- **FR-006**: Escape MUST dismiss an open modal dialog and return focus to its invoking control.
- **FR-007**: Keyboard template selection MUST perform the same state changes as pointer selection.
- **FR-008**: The repository MUST include a Section 508 review identifying evidence, remediated findings, passed checks, and remaining manual validation.
- **FR-009**: Automated accessibility coverage MUST begin with a template already selected and verify Tab reaches a different template's Select button, Enter and Space selection, visible focus, dialog focus containment, and Escape dismissal.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A keyboard user can select any built-in template without a pointer in 100% of browser tests.
- **SC-002**: With a template already selected, every other template's Select button is reachable by Tab and selects with Enter or Space in 100% of tested gallery entries.
- **SC-003**: Dialog Tab, Shift+Tab, and Escape behaviors match the documented interaction in 100% of browser tests.
- **SC-004**: Automated WCAG A and AA scans report zero violations on the initial, loaded-workflow, phone-guidance, and open-dialog states.
- **SC-005**: The Section 508 review labels all unverified screen-reader, zoom/reflow, high-contrast, and manual contrast checks as remaining validation rather than claiming full compliance.

## Assumptions

- Section 508's incorporated WCAG 2.0 Level A and AA requirements are the legal baseline; WCAG 2.2
  guidance is used where it provides a stronger current practice without contradicting that baseline.
- Native buttons are used for template selection because the required interaction gives every
  template an independent Tab stop and Enter/Space activation; native radio-group behavior does not.
- Automated tools can identify many markup issues but cannot certify full Section 508 conformance.
