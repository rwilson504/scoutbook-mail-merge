# Dialog Interaction Contract

## Open

Activating a template Preview control opens a named modal dialog and moves focus inside it.

## Dismiss

The dialog closes through:

- Escape;
- clicking the modal backdrop;
- activating Close preview.

After dismissal, focus returns to the originating Preview control.

## Preserve

- Clicking dialog content does not dismiss it.
- Template selection and workflow choices do not change.
- The dialog retains its accessible name and modal behavior.
