# Research: Dialog Dismissal

## Decision 1: Keep native Escape handling

- **Decision**: Rely on the modal dialog's native Escape cancellation and focus restoration.
- **Rationale**: Native behavior provides correct keyboard semantics without a global key listener.
- **Alternatives considered**: A document-level Escape handler was rejected as redundant and more
  likely to conflict with future dialogs.

## Decision 2: Detect backdrop clicks from the dialog target

- **Decision**: Close only when a click event's target and current dialog target are the same.
- **Rationale**: Backdrop clicks target the modal dialog, while clicks on headings, buttons, and the
  preview image target descendants.
- **Alternatives considered**: Coordinate-based content bounds were rejected as brittle across
  responsive sizes and scrolling.

## Decision 3: Preserve explicit Close

- **Decision**: Keep the existing Close preview button and test all three dismissal paths.
- **Rationale**: A visible control remains necessary for discoverability and accessibility.
- **Alternatives considered**: Removing the button was rejected because implicit dismissal alone is
  insufficient.
