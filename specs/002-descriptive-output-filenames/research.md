# Research: Descriptive Output Filenames

## Decision 1: Naming source

- **Decision**: Compose the filename from the recognized report type's display name and the selected
  template's display name. For uploaded templates, use the browser-provided original filename after
  removing its final extension.
- **Rationale**: These are the same non-PII labels already shown in the output summary, so the
  download name matches the leader's visible choices.
- **Alternatives considered**: Internal report/template IDs were rejected because they are less
  readable. The source CSV filename was rejected because it may contain unit-specific or personal
  information.

## Decision 2: Safe normalization

- **Decision**: Normalize each component to lowercase ASCII words separated by single hyphens,
  removing characters invalid or unsafe in common desktop filenames and trimming separators.
- **Rationale**: A predictable slug is readable, cross-platform, and easy to test. Treating each
  component independently preserves the boundary between report and template.
- **Alternatives considered**: Preserving all spaces and punctuation was rejected because Windows
  filename restrictions and browser behavior vary. Percent encoding was rejected as unreadable.

## Decision 3: Output boundary

- **Decision**: Extend `produceOutput` with a naming-context value and derive the combined filename
  base once inside that boundary.
- **Rationale**: `produceOutput` already owns every output filename, including archive entry names,
  so this avoids filename logic in click handlers while keeping document adapters unaware of UI
  metadata.
- **Alternatives considered**: Renaming only the final browser download in `App.tsx` was rejected
  because combined Word/PDF archive entries would remain generic and behavior would diverge by
  delivery mode.

## Decision 4: Archive behavior

- **Decision**: For combined Word and PDF output, use the descriptive base for both archive entries
  and the archive itself. Leave per-member entry names unchanged, while giving their containing
  archive the same descriptive base.
- **Rationale**: The feature's value should survive after an archive is extracted, while FR-010
  explicitly protects existing per-record names.
- **Alternatives considered**: Keeping the generic archive name was rejected because the downloaded
  file would remain ambiguous. Renaming per-member entries was rejected as out of scope.
