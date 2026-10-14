# Feature Specification: Descriptive Output Filenames

**Feature Branch**: `main`

**Created**: 2026-10-13

**Status**: Draft

**Input**: User description: "When downloading merged output, default the filename to a combination of the report type and template used instead of just 'merged'."

## Clarifications

### Session 2026-10-13

- Q: Should the new report-type-and-template filename also apply to ZIP archives created for "Both" or "one document per member," while keeping each member's filename inside the ZIP unchanged? -> A: Yes, name all downloaded output containers descriptively while keeping each member's filename inside the ZIP unchanged.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Recognize Downloaded Merge Files (Priority: P1)

A unit leader downloads merged Word or PDF output and can identify its source report and template from the filename without opening the file.

**Why this priority**: A generic filename such as `merged` becomes ambiguous as soon as a leader performs more than one merge. A descriptive filename reduces accidental overwrites and makes saved output easier to find.

**Independent Test**: Merge a recognized report with a selected template, download each available combined output format, and confirm each filename contains the report type and template name while retaining the correct file extension.

**Acceptance Scenarios**:

1. **Given** a recognized report and a built-in template, **When** the leader downloads combined Word output, **Then** the suggested filename identifies both the report type and the selected template and ends in `.docx`.
2. **Given** a recognized report and a built-in template, **When** the leader downloads combined PDF output, **Then** the suggested filename uses the same descriptive base as the Word output and ends in `.pdf`.
3. **Given** a recognized report and an uploaded template, **When** the leader downloads merged output, **Then** the suggested filename identifies the report type and uses the uploaded template's filename without its extension as the template name.

### Edge Cases

- Report or template labels containing spaces, punctuation, path separators, or characters that are invalid in filenames are converted into a readable, filesystem-safe form.
- Repeated whitespace or separators do not produce repeated separators in the suggested filename.
- If a report type or template name is unexpectedly unavailable, the missing component uses a stable descriptive fallback rather than producing an empty or invalid filename.
- Every downloaded merged-output container, including ZIP archives, receives the descriptive name.
- Existing per-record archive entry naming remains unchanged.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST suggest a combined merged-output filename whose base identifies the recognized report type and the selected template.
- **FR-002**: The system MUST use the selected built-in template's user-visible name as the template component.
- **FR-003**: The system MUST use an uploaded template's original filename without its extension as the template component.
- **FR-004**: The system MUST produce the same descriptive filename base for Word and PDF combined output from the same merge.
- **FR-005**: The system MUST retain the extension appropriate to the downloaded output format.
- **FR-006**: The system MUST sanitize report and template components into a readable filename that excludes characters invalid on common desktop filesystems.
- **FR-007**: The system MUST collapse or trim separators introduced by sanitization so the filename contains no empty components.
- **FR-008**: The system MUST use stable fallback labels when either naming component is unavailable.
- **FR-009**: The system MUST NOT include roster field values, member names, or other personally identifiable information in the filename.
- **FR-010**: The system MUST leave per-record archive entry naming behavior unchanged.
- **FR-011**: The system MUST apply the descriptive filename base to ZIP archives created for combined multi-format output and per-member output.

### Key Entities

- **Report Type**: The recognized kind of source report, represented to the leader by a user-visible name.
- **Template**: The built-in or uploaded Word document selected for the merge, represented by a user-visible name or original filename.
- **Merged Output Filename**: A filesystem-safe suggested download name composed from the report type, template name, and output-format extension.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In all supported combined-output formats, a leader can identify both the source report type and selected template from the suggested filename without opening the file.
- **SC-002**: 100% of generated combined-output filenames retain the correct output-format extension.
- **SC-003**: 100% of generated combined-output filenames exclude roster field values and characters invalid on common desktop filesystems.
- **SC-004**: Word and PDF downloads from the same merge use an identical filename base in 100% of tested cases.
- **SC-005**: Existing per-record archive filenames remain unchanged in all regression tests.
- **SC-006**: 100% of downloaded merged-output containers, including ZIP archives, use the descriptive filename base.

## Assumptions

- A hyphen-separated, filename-safe form of the report type and template name is sufficiently readable across Windows, macOS, and Linux.
- The report type's existing user-visible label is the clearest available report identifier.
- A built-in template's existing user-visible name and an uploaded template's original filename are already available during download.
- Browser behavior may append a numeric suffix when a file with the same name already exists; that behavior is outside this feature.
