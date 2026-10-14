# Feature Specification: Clickable Template Cards

**Feature Branch**: `main`

**Created**: 2026-10-13

**Status**: Draft

**Input**: User description: "On Choose a Word template, clicking anywhere within a template card should select that template except for areas with another function, such as Preview and Download Word."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Select a Template from Its Card (Priority: P1)

A unit leader can select a built-in Word template by clicking the card's descriptive area instead
of having to target the small radio control.

**Why this priority**: The card already presents itself as one visual choice. Making its unused area
select the template improves speed, discoverability, and pointer accessibility.

**Independent Test**: Load a recognized report, click the title, description, density text, and
unused padding of different template cards, and confirm each click selects the corresponding
template without opening a preview or starting a download.

**Acceptance Scenarios**:

1. **Given** the built-in template gallery is visible, **When** the leader clicks unused space or descriptive text within an unselected card, **Then** that card's template becomes selected.
2. **Given** a template card is selected, **When** the leader clicks another card's unused space or descriptive text, **Then** selection moves to the other template.
3. **Given** a template card is visible, **When** the leader clicks its preview control, **Then** the preview opens and the template selection does not change.
4. **Given** a template card is visible, **When** the leader clicks its Download Word control, **Then** the template downloads and the template selection does not change.
5. **Given** a keyboard user focuses and activates a template's radio control, **When** they change the selection, **Then** keyboard selection continues to work as before.

### Edge Cases

- Clicking the already-selected card leaves it selected without producing duplicate side effects.
- Clicking the radio control or its label selects the template exactly once.
- Clicking child content inside Preview or Download Word is treated as activating that control, not
  as selecting the card.
- Uploading a custom template and then clicking a built-in card selects the built-in template and
  preserves existing upload cancellation and error-clearing behavior.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST select a built-in template when the leader clicks non-interactive content or unused space within that template's card.
- **FR-002**: The system MUST leave template selection unchanged when the leader activates the card's Preview control.
- **FR-003**: The system MUST leave template selection unchanged when the leader activates the card's Download Word control.
- **FR-004**: The system MUST preserve existing radio-control and keyboard selection behavior.
- **FR-005**: The system MUST use the same selection behavior for card clicks and radio-control changes, including canceling a pending upload and clearing upload errors.
- **FR-006**: The system MUST present a pointer cursor over the card area that selects the template while preserving the existing control-specific cursors.
- **FR-007**: The system MUST preserve the selected-card visual state and status announcement.
- **FR-008**: The system MUST NOT open a preview or start a download when a non-interactive card area is clicked.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of tested non-interactive card regions select the corresponding template with one click.
- **SC-002**: Preview and Download Word controls retain their original action without changing template selection in 100% of tested cards.
- **SC-003**: Radio-control keyboard selection passes existing accessibility checks with no new violations.
- **SC-004**: All five built-in template cards exhibit the same click-to-select behavior.

## Assumptions

- "Other functions" means interactive descendants such as buttons, links, form controls, and their labels.
- The radio control remains visible and remains the semantic input for assistive technology and keyboard users.
- This feature applies to built-in template cards only; the custom-template file picker is unchanged.
