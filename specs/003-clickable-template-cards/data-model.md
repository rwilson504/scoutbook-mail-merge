# Data Model: Clickable Template Cards

## Template Card

| Field | Meaning |
|---|---|
| `starterId` | Stable identity of the built-in template represented by the card |
| `selected` | Whether the template's radio input is currently checked |
| `interactiveDescendant` | A nested control whose own action takes precedence over card selection |

## Interaction States

1. **Unselected**: card is available; an eligible card click selects it.
2. **Selected**: card retains selected styling; another eligible click is idempotent.
3. **Preview active**: Preview opens without changing selected state.
4. **Download active**: Download Word starts without changing selected state.

The existing uploaded-template state is cleared or superseded through the same selection callback
already used by the radio input.
