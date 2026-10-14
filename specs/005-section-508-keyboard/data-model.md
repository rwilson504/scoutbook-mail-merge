# Data Model: Section 508 Keyboard Accessibility

## Template Selection Controls

| Property | Rule |
|---|---|
| Entry | Every template has an independent Select button in the Tab sequence |
| Activation | Enter or Space selects the focused template |
| Selected state | The selected button exposes `aria-pressed="true"` and visible selected text |
| Focus visibility | The focused Select button has a visible high-contrast outline |
| Secondary actions | Preview and Download follow Select for each card |

## Modal Dialog

| Key | Behavior |
|---|---|
| Tab / Shift+Tab | Move or cycle among focusable dialog descendants |
| Escape | Close dialog and return focus to invoker |

Tab never dismisses the dialog.
