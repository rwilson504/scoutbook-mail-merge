# Feature Specification: Adaptive Award Font Sizes

**Feature Branch**: `main`

**Created**: 2026-10-13

**Status**: Draft

**Input**: User description: "Increase the award font size in the default templates, but shrink it when a member has many awards so every award still fits."

## Clarifications

### Session 2026-10-13

- Q: What preferred and minimum award font sizes should the built-in templates use? -> A: Standard templates use 12 pt preferred through 8 pt minimum; Compact ten-up uses 9 pt preferred through 7 pt minimum.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read Awards More Easily (Priority: P1)

A unit leader generates a built-in template for a member with a short award list and receives larger,
more readable award text than the current default.

**Why this priority**: Award names are the primary information on the generated cards and letters.
Making common short lists easier to read delivers the requested value directly.

**Independent Test**: Generate every built-in template with a member who has a short award list and
verify that each award uses the template's larger preferred size in both Word and PDF output.

**Acceptance Scenarios**:

1. **Given** a member has a short award list, **When** a built-in template is merged, **Then** every award is rendered at that template's larger preferred font size.
2. **Given** the same report and template are produced as Word and PDF, **When** their award text is inspected, **Then** both formats use equivalent adaptive sizing.

---

### User Story 2 - Keep Long Award Lists Inside Their Layout (Priority: P1)

A unit leader generates output for a member with many awards and receives all award names inside the
template's fixed card or page area, with the award font reduced only as much as needed.

**Why this priority**: Larger defaults are useful only if they do not make long lists disappear,
overlap, or cross fixed cut lines.

**Independent Test**: Generate each built-in template with award counts at, below, and above its
sizing thresholds and verify that all awards fit, the largest fitting size is selected, and any list
that cannot fit at the minimum size still produces the existing actionable content-fit warning.

**Acceptance Scenarios**:

1. **Given** a member's awards do not fit at the preferred size, **When** output is generated, **Then** only that member's award text is reduced to the largest supported size that fits.
2. **Given** several members share a sheet, **When** one has many awards and another has few, **Then** each member's awards are sized independently.
3. **Given** an award list cannot fit at the minimum supported size, **When** output is reviewed, **Then** the app retains its content-fit warning rather than silently hiding or overlapping awards.

### Edge Cases

- A member has no awards.
- A member has one unusually long award label.
- A member has many short awards versus fewer multi-line awards.
- Different members on the same page require different font sizes.
- A user uploads a custom Word template whose font choices must remain unchanged.
- A long list still cannot fit at the minimum supported size.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Simple four-up, Colorful four-up, Roomy two-up, and Recognition letter MUST use a 12 pt preferred award size and may step down through 11, 10, 9, and 8 pt.
- **FR-002**: Compact ten-up MUST use a 9 pt preferred award size and may step down through 8 and 7 pt.
- **FR-003**: The system MUST evaluate each member's rendered award content against the space available in the selected built-in template.
- **FR-004**: When award content does not fit at the preferred size, the system MUST choose the largest supported smaller size that fits.
- **FR-005**: Adaptive sizing MUST be calculated independently for each member, including members sharing the same page or sheet.
- **FR-006**: Word and PDF output MUST apply equivalent award sizing decisions.
- **FR-007**: Standard-template award text MUST NOT be reduced below 8 pt, and Compact ten-up award text MUST NOT be reduced below 7 pt.
- **FR-008**: If content cannot fit at the minimum size, the existing content-fit warning MUST remain actionable and identify the affected source rows without exposing member PII.
- **FR-009**: Adaptive sizing MUST apply to all built-in templates and MUST NOT alter uploaded Word templates.
- **FR-010**: Names, den labels, headings, descriptive letter text, card dimensions, page dimensions, and cut-line alignment MUST remain unchanged.
- **FR-011**: A member with no awards MUST retain a valid, unclipped layout without unnecessary size reduction.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Short award lists use the agreed larger preferred size in 100% of built-in Word and PDF template tests.
- **SC-002**: For every tested list that can fit at or above the minimum size, 100% of award labels remain inside their assigned card or page area without overlap or clipping.
- **SC-003**: Boundary tests verify that the chosen award size is the largest supported size that fits in 100% of cases.
- **SC-004**: Mixed-density sheets apply the correct independent size to every member in 100% of tests.
- **SC-005**: Lists that exceed capacity at the minimum size produce the existing privacy-preserving content-fit warning in 100% of tests.
- **SC-006**: Existing built-in template page counts, card dimensions, and cut-line alignment remain unchanged in 100% of regression tests.

## Assumptions

- "Default templates" means all five built-in templates: Compact ten-up, Simple four-up, Colorful
  four-up, Roomy two-up, and Recognition letter.
- Font size adapts from rendered content and available space, not award count alone, because label
  length and wrapping affect fit.
- Sizing uses a finite set of supported sizes so Word and PDF make the same deterministic decision.
- Existing content-fit warnings remain the fallback when a list cannot fit legibly.
- User-uploaded templates remain read-only and preserve their authored typography.
