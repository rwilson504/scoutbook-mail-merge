# Data Model: Adaptive Award Font Sizes

## Award Font Profile

| Property | Rule |
|---|---|
| Marker | Identifies built-in award-label runs only |
| Candidate sizes | Standard: 12, 11, 10, 9, 8 pt; Compact: 9, 8, 7 pt |
| Preferred size | First candidate |
| Minimum size | Last candidate |

## Member Award Size Decision

| Property | Rule |
|---|---|
| Member identity | Position in the selected member sequence; no PII persisted |
| Chosen size | First candidate whose merged layout is neither clipped nor overlapped |
| Unfit at minimum | Minimum retained and existing warning emitted |

Each final output receives one decision per member in document order.
