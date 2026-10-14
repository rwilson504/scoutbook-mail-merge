# Data Model: Descriptive Output Filenames

## Output Naming Context

Non-sensitive metadata supplied for one output-production request.

| Field | Meaning | Validation |
|---|---|---|
| `reportTypeName` | User-visible recognized report type | Non-empty after trimming, otherwise falls back to `report` |
| `templateName` | Built-in display name or uploaded original filename | Final extension removed; non-empty after trimming, otherwise falls back to `template` |

The context has no relationship to member records and MUST NOT accept record field values.

## Merged Output Filename

| Field | Meaning | Validation |
|---|---|---|
| `base` | Safe combination of report and template components | Lowercase; single hyphens; no invalid filesystem characters; no leading/trailing separator |
| `extension` | Output container or document format | `docx`, `pdf`, or `zip` |
| `name` | Suggested download name | `${base}.${extension}` |

## Relationships

- One output naming context produces one filename base.
- Word and PDF combined documents from the same run share that base.
- A multi-file archive uses that base and contains either descriptively named combined documents or
  existing per-member filenames.

## State Transitions

1. Report and template selections provide the raw naming context.
2. Each raw component is stripped of its final extension where applicable and normalized.
3. Missing normalized components receive stable fallbacks.
4. The requested output path adds its format-specific extension.
