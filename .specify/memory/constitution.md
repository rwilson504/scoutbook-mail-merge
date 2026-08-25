<!--
Sync Impact Report
- Version change: 1.0.0 → 2.0.0
- Bump rationale: Principle V redefined in a backward-incompatible way. "Offline by default" was
  never the intent — the guarantee is that no report data is transmitted, not that the app runs
  with the network switched off. The offline obligation was adopted as a way of *verifying* the
  privacy guarantee and then hardened into a requirement of its own, which propagated into FR-025,
  SC-007, the plan's Principle V gate, research R15, and quickstart Scenario 8. Removing a MUST is
  a MAJOR change even though it narrows scope.
- Modified principles:
  - V. Local-First and Offline by Default → V. Local-First Processing
- Downstream artifacts corrected in the same change: spec.md (FR-025, SC-007, Clarifications
  2026-08-25), plan.md, research.md (R15), quickstart.md (Scenario 8), tasks.md (T096).
- Deferred TODOs: none

Prior report — 1.0.0 (2026-08-24)
- Version change: (unfilled template) → 1.0.0
- Bump rationale: Initial ratification; all placeholder tokens replaced with project-specific
  governance for the first time.
- Modified principles:
  - [PRINCIPLE_1_NAME] → I. Privacy & PII Protection (NON-NEGOTIABLE)
  - [PRINCIPLE_2_NAME] → II. Spec-Driven Development
  - [PRINCIPLE_3_NAME] → III. Deterministic, Testable Transformations
  - [PRINCIPLE_4_NAME] → IV. One Canonical Record Model, Many Output Formats
  - [PRINCIPLE_5_NAME] → V. Local-First and Offline by Default
- Added sections:
  - Data Handling & Security Requirements (was [SECTION_2_NAME])
  - Development Workflow & Quality Gates (was [SECTION_3_NAME])
- Removed sections: none
- Templates requiring review: none modified by this command; plan-template.md,
  spec-template.md, tasks-template.md, and checklist-template.md read this constitution
  at runtime.
- Deferred TODOs: none
-->

# scoutbook-mail-merge Constitution

## Core Principles

### I. Privacy & PII Protection (NON-NEGOTIABLE)

Roster exports from <https://advancements.scouting.org/> contain personally identifiable
information about minors and their parents or guardians. Therefore:

- Real roster data MUST NEVER be committed to this repository, attached to an issue or pull
  request, pasted into a chat session, or included in a log, test fixture, or error message.
- Every file under `samples/` MUST be de-identified: no real names, addresses, phone numbers,
  email addresses, birth dates, or BSA member IDs.
- Diagnostic output MUST redact record field values by default; enabling verbose record-level
  logging MUST be an explicit opt-in that is off in all shipped defaults.
- Generated artifacts (`.xlsx`, `.docx`, `.pdf`) and any intermediate working files MUST be
  git-ignored so a real merge run cannot be committed by accident.

Rationale: this tool exists solely to process youth-protected data. A single leaked export is
an unrecoverable harm to real families, so prevention is enforced at the repository level
rather than left to reviewer vigilance.

### II. Spec-Driven Development

Implementation work MUST be preceded by its Spec Kit artifacts. A feature is ready to build
only after `spec.md`, `plan.md`, and `tasks.md` exist for it under `specs/`.

- Behavior changes MUST be reflected in the feature spec before or with the code change.
- Ambiguity discovered mid-implementation MUST be resolved back into the spec, not settled
  silently in code.
- Spec Kit artifacts live in `.specify/` and `specs/`; they are the source of truth for intent.

Rationale: the project's stated purpose is to be defined before it is built, and specs are the
only durable record of why a transformation rule exists.

### III. Deterministic, Testable Transformations

The CSV-to-record transformation core MUST be pure and deterministic.

- The same input CSV MUST produce byte-identical normalized output on every run, on every
  supported platform.
- Transformation logic MUST be separated from file I/O, template rendering, and CLI or UI
  concerns so it can be tested without touching the filesystem.
- Every normalization rule (column mapping, name casing, phone and date formatting, blank and
  duplicate handling) MUST have a test backed by a de-identified fixture.
- A bug fix MUST add a failing fixture-based test before the fix lands.

Rationale: mail-merge errors are silent — a mis-mapped column produces a plausible-looking
document addressed to the wrong person. Determinism plus fixtures makes those errors visible.

### IV. One Canonical Record Model, Many Output Formats

The Excel workbook, DOCX merge, and PDF render MUST all derive from a single canonical record
model produced by the transformation core.

- Output writers MUST NOT re-parse the source CSV or re-implement normalization rules.
- Adding an output format MUST NOT change the canonical model's semantics for existing formats.
- User-supplied Word templates MUST be treated as read-only inputs; merged output is always
  written to a new file.

Rationale: three independent parsing paths would drift, producing three different answers for
the same roster and destroying user trust in the output.

### V. Local-First Processing

The tool MUST process the report entirely in the browser on the user's own machine.

- No roster data — or anything derived from it — may be transmitted to a network service,
  telemetry endpoint, or third-party API.
- The app MUST load every asset it needs from its own origin, with no third-party or remote
  runtime dependency.
- Any future network-dependent capability MUST be opt-in, off by default, and documented with
  the exact data it would transmit.

Rationale: unit leaders are not equipped to evaluate a cloud data-processing agreement for
youth data, so the safe default is that the data never leaves their machine. The guarantee is
that nothing is **sent**, not that the app runs with the network switched off. Leaders reach
this tool in a browser, so requiring offline operation would buy a property nobody asked for at
the cost of forcing every visitor to download code and fonts they may never use.

## Data Handling & Security Requirements

- `.gitignore` MUST exclude generated output and any directory used for real roster input; this
  exclusion is a reviewable artifact and MUST NOT be weakened without an amendment.
- Dependencies MUST be pinned, and any dependency that reads or writes the network during a
  merge run MUST be justified in the feature plan.
- The tool MUST fail loudly on malformed input rather than silently dropping or guessing at
  records; partial output MUST be reported as partial.
- Input files MUST be validated for expected columns before processing, and an unrecognized
  export format MUST produce an actionable error naming the missing or unexpected columns.
- Secrets, tokens, and credentials MUST NOT be required by the core path; if a future feature
  needs one, it MUST be read from the environment and MUST NOT be written to disk by this tool.

## Development Workflow & Quality Gates

- Work proceeds through the Spec Kit sequence: `/speckit-constitution` → `/speckit-specify` →
  *(optional)* `/speckit-clarify` → `/speckit-plan` → `/speckit-tasks` →
  *(optional)* `/speckit-analyze` → `/speckit-implement`.
- Every pull request MUST state which feature spec it implements and MUST confirm that no real
  roster data is included in the diff.
- Tests MUST pass before merge. A change to a normalization rule MUST include the updated
  fixture demonstrating the new behavior.
- Complexity MUST be justified in `plan.md`. A simpler approach that satisfies the spec wins by
  default (YAGNI).
- README and user-facing documentation MUST be updated in the same change that alters
  user-visible behavior.

## Governance

This constitution supersedes other practices and conventions in this repository. Where a
principle here conflicts with a tool default, a template, or reviewer preference, this document
wins.

**Amendment procedure**: amendments are proposed by editing `.specify/memory/constitution.md`
via `/speckit-constitution`, MUST include a Sync Impact Report, and MUST be reviewed in a pull
request separate from feature implementation.

**Versioning policy**: this document follows semantic versioning.

- MAJOR — a principle is removed or redefined in a backward-incompatible way.
- MINOR — a principle or section is added, or existing guidance is materially expanded.
- PATCH — clarifications, wording, and typo fixes that do not change obligations.

**Compliance review**: pull request review MUST verify compliance with these principles, with
Principle I checked on every change regardless of scope. Runtime development guidance for
agents lives in `.github/copilot-instructions.md` once generated by `/speckit-plan`; that
guidance is subordinate to this constitution.

**Version**: 2.0.0 | **Ratified**: 2026-08-24 | **Last Amended**: 2026-08-25
