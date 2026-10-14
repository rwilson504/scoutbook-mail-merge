# Data Model: Dialog Dismissal

## Dialog State

| State | Meaning |
|---|---|
| Closed | Modal is absent from the top layer and focus is in the workflow |
| Open | Modal is in the top layer, focus is contained, and the page behind is inert |

## Transitions

- Preview control: Closed -> Open
- Escape: Open -> Closed
- Backdrop click: Open -> Closed
- Close preview control: Open -> Closed
- Internal content click: Open -> Open

Every closing transition returns focus to the Preview control that initiated the Open transition and
leaves selected-template state unchanged.
