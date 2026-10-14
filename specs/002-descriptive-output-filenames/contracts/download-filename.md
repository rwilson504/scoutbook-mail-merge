# Download Filename Contract

## Input

Output production receives:

- a recognized report type display name;
- the selected built-in template display name or uploaded template filename;
- the existing output format and delivery choices.

No member record or source-row value is part of this contract.

## Output

For report type `Advancement Item Purchase Order` and template `Simple four-up`:

| Delivery | Format | Suggested filename or archive contents |
|---|---|---|
| Combined | Word | `advancement-item-purchase-order-simple-four-up.docx` |
| Combined | PDF | `advancement-item-purchase-order-simple-four-up.pdf` |
| Combined | Both | Archive `advancement-item-purchase-order-simple-four-up.zip` containing matching `.docx` and `.pdf` entries |
| Per member | Any | Archive `advancement-item-purchase-order-simple-four-up.zip`; existing per-member entry names unchanged |

Uploaded template `Pack 123 Awards.v2.docx` contributes `Pack 123 Awards.v2` before normalization.

## Fallbacks

- Missing report type name: `report`
- Missing template name: `template`
- Both missing: `report-template`

## Invariants

- The correct output extension is always retained.
- Word and PDF from one run share a base.
- Invalid common filesystem characters do not appear.
- Roster values and other PII never appear.
