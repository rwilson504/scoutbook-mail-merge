# Research: Section 508 Keyboard Accessibility

## Decision 1: Use a native Select button for each template

- **Decision**: Give every template card a native Select button that supports Tab, Enter, and Space,
  and expose the selected state with `aria-pressed`.
- **Rationale**: The required interaction gives every template an independent Tab stop. Native
  button semantics provide that behavior without overriding a radio group's standard keyboard model.
- **Alternatives considered**: The native one-tab-stop radio group did not satisfy the requested Tab
  workflow. Giving every radio `tabIndex=0` was rejected as nonstandard radio behavior.

## Decision 2: Put Select before secondary actions

- **Decision**: Place each card's Select button before Preview and Download Word in DOM and visual order.
- **Rationale**: Entering the gallery reaches the required primary action before optional secondary actions.
- **Alternatives considered**: A focusable card wrapper was rejected because cards contain nested
  interactive controls and would create conflicting semantics.

## Decision 3: Treat automated scans as evidence, not certification

- **Decision**: Report Axe WCAG A/AA results alongside manual keyboard evidence and explicitly list
  remaining screen-reader, reflow, forced-color, and generated-document checks.
- **Rationale**: Section 508 conformance cannot be established by automated tooling alone.
- **Alternatives considered**: A binary "508 compliant" result was rejected as unsupported.

## Authoritative basis

- Section508.gov states that the refreshed Section 508 rule harmonizes with WCAG 2.0:
  <https://www.section508.gov/manage/laws-and-policies/>
- U.S. Access Board ICT standards: <https://www.access-board.gov/ict/>
- WCAG 2.2 Understanding 2.1.1 Keyboard: <https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html>
- WAI-ARIA modal dialog pattern: <https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/>
