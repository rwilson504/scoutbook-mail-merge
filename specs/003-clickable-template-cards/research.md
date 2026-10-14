# Research: Clickable Template Cards

## Decision 1: Preserve the radio as the semantic control

- **Decision**: Keep the existing radio input and label unchanged for keyboard and assistive
  technology users; add card clicking only as a pointer convenience.
- **Rationale**: A card containing nested buttons cannot itself safely become a button or radio
  without creating invalid nested interactive controls.
- **Alternatives considered**: Giving the card `role="radio"` or wrapping the whole card in a label
  was rejected because the card contains Preview and Download Word buttons.

## Decision 2: Guard nested interactive descendants

- **Decision**: Handle card clicks at the card container and ignore events originating inside a
  button, link, input, select, textarea, or label.
- **Rationale**: Event delegation supports current and future controls while ensuring their actions
  do not also select the card.
- **Alternatives considered**: Calling `stopPropagation` on each existing button was rejected
  because future controls could easily omit it.

## Decision 3: Reuse one selection callback

- **Decision**: Route radio changes and eligible card clicks through one callback containing pending
  upload cancellation, upload-error clearing, and `onStarter`.
- **Rationale**: This prevents interaction paths from drifting.
- **Alternatives considered**: Duplicating the three actions in the card handler was rejected as
  unnecessary and error-prone.
