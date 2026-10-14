# Feature Specification: Dialog Dismissal

**Feature Branch**: `main`

**Created**: 2026-10-13

**Status**: Draft

**Input**: User description: "Dialogs such as template previews should close when the user presses Escape or clicks outside the dialog."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dismiss a Dialog Naturally (Priority: P1)

A unit leader can close an open modal dialog with the Escape key or by clicking the dimmed area
outside it, in addition to using its visible Close control.

**Why this priority**: These are established dialog behaviors that let pointer and keyboard users
leave transient content quickly without finding a specific button.

**Independent Test**: Open a template preview, close it with Escape, reopen it and close it by
clicking the backdrop, then confirm focus returns to the Preview control after both actions.

**Acceptance Scenarios**:

1. **Given** a template preview dialog is open, **When** the leader presses Escape, **Then** the dialog closes and focus returns to the control that opened it.
2. **Given** a template preview dialog is open, **When** the leader clicks the dimmed backdrop outside the dialog, **Then** the dialog closes and focus returns to the control that opened it.
3. **Given** a template preview dialog is open, **When** the leader clicks content inside the dialog, **Then** the dialog remains open.
4. **Given** a template preview dialog is open, **When** the leader activates Close preview, **Then** the dialog continues to close and return focus as before.

### Edge Cases

- Clicking the dialog's image, heading, or internal spacing does not count as an outside click.
- Escape has no application effect when no modal dialog is open.
- Repeatedly opening and dismissing previews does not leave stale overlays or trap focus.
- Dismissal does not change the selected template.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every current modal dialog MUST close when the user presses Escape.
- **FR-002**: Every current modal dialog MUST close when the user clicks its backdrop outside the dialog content.
- **FR-003**: Clicking content inside a modal dialog MUST NOT dismiss it unless the clicked control explicitly performs dismissal.
- **FR-004**: Dialog dismissal MUST return focus to the control that opened the dialog.
- **FR-005**: Existing visible Close controls MUST continue to dismiss their dialog.
- **FR-006**: Dismissing a dialog MUST NOT change the selected template or other unrelated workflow state.
- **FR-007**: Dialogs MUST retain their existing accessible name, modal semantics, and keyboard focus containment while open.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Escape, backdrop click, and visible Close control each dismiss the template preview in 100% of browser tests.
- **SC-002**: Focus returns to the originating Preview control after each dismissal method in 100% of browser tests.
- **SC-003**: Clicking internal preview content leaves the dialog open in 100% of browser tests.
- **SC-004**: Dialog interaction passes automated accessibility checks with no new violations.

## Assumptions

- "Clicking somewhere off the dialog" means clicking the modal backdrop, not arbitrary content elsewhere in the page while the modal is open.
- The browser's native modal-dialog Escape and focus-return behavior remains the primary keyboard mechanism.
- The template preview is the only current modal dialog; the same interaction contract applies to future modal dialogs.
