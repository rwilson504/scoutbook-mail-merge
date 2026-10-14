# Template Card Interaction Contract

## Eligible card targets

Clicking card padding, template name text outside the radio label, density text, or description text
selects that card's template.

## Excluded targets

Clicks originating inside these elements retain their own behavior and do not invoke card selection:

- buttons, including Preview and Download Word;
- links;
- form controls;
- labels associated with form controls.

The radio input and its label continue to select through the browser's native form behavior.

## Accessibility invariants

- The visible radio remains the semantic selection control.
- Keyboard focus and activation remain on the radio/label path.
- The selected card continues to expose its existing visual state and status message.
- The card container does not claim an interactive role that conflicts with its nested controls.
