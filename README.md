# scoutbook-mail-merge

Turn a Scouting America roster CSV (exported from <https://advancements.scouting.org/>) into
mail-merge-ready output:

- **Excel workbook** — cleaned, normalized columns ready to use as a Word mail-merge data source
- **DOCX** — merged directly against a supplied Word template
- **PDF** — merged output rendered to PDF

## Status

Early. The project is being defined with [Spec Kit](https://github.com/github/spec-kit)
(Spec-Driven Development) before any implementation code is written.

## Spec-Driven Development workflow

This repo is initialized for Spec Kit with GitHub Copilot (PowerShell scripts). Run these
skills from Copilot Chat in order:

| Skill | Purpose |
| --- | --- |
| `/speckit-constitution` | Establish project principles |
| `/speckit-specify` | Create the baseline specification |
| `/speckit-clarify` | *(optional)* De-risk ambiguous areas before planning |
| `/speckit-plan` | Create the implementation plan |
| `/speckit-tasks` | Generate actionable tasks |
| `/speckit-analyze` | *(optional)* Cross-artifact consistency report |
| `/speckit-implement` | Execute the implementation |

Spec Kit artifacts live in `.specify/`; the Copilot skills live in `.github/skills/`.

## Sample data

Sample CSV exports go in `samples/` and **must be de-identified** — no real scout or parent
names, addresses, phone numbers, emails, or BSA member IDs.
