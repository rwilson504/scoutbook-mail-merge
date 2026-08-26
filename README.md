# scoutbook-mail-merge

Turn a Scouting America roster CSV (exported from <https://advancements.scouting.org/>) into
mail-merge-ready output, entirely in your browser:

- **Excel workbook** — cleaned, normalized columns ready to use as a Word mail-merge data source
- **DOCX** — merged directly against a Word template you supply
- **PDF** — that merged output rendered to PDF, without Word and without a conversion service

**Your report never leaves your device.** There is no server, no upload, and no third-party service.
The file you pick is read in the browser tab and discarded when you close it.

## Using it

1. Download a report from <https://advancements.scouting.org/>.
2. Open the app and choose that CSV. It identifies the report and shows what it found — including
   any rows it had to reject, and any values it could not normalize.
3. Download a starter template, or upload a Word template of your own.
4. Filter to the members you want, pick your columns, and produce the output.

Anything that would surprise you is reported *before* files are produced: unmatched placeholders,
members missing values a template needs, formatting the PDF renderer does not support, and cards
whose contents were clipped to fit a fixed-height row.

## Supported reports

| Report | Notes |
| --- | --- |
| **Advancement Item Purchase Order** | One row per earned item, grouped into one record per scout. Carries no member ID, address, or youth/adult marker, so those capabilities report as unavailable |

A report that isn't recognized isn't rejected — you can map its columns onto the fields yourself, or
pick a report type explicitly.

Adding a further report type is a new definition under `src/core/reports/definitions/`. It does not
change the record model, the output formats, or any existing report type.

## Writing a template

Placeholders can be **Word merge fields** (Insert → Quick Parts → Field → MergeField) or **typed
text tokens** like `{First Name}`. Both work, and both can appear in the same document.

Matching ignores case, spaces, and underscores — `{First Name}`, `{first_name}`, and `{firstname}`
are the same placeholder.

**Member fields:** `firstName`, `lastName`, `den` (or `subgroup`), `memberType`, `email`, `phone`,
`address` (or `mailingAddress`).

**Repeating an item list** — inside `{#items}…{/items}`, use `name`, `quantity`, `earnedDate`,
`itemType`, `sku`, `price`, or `label` (a ready-formatted description). Also spelled `{#itemsEarned}`
or `{#awards}`.

**Several members per sheet** — wrap a block in `{#members}…{/members}` and each block is filled with
the next member, which is how the award-card sheet fits four cards to a page. A template with no
`{#members}` block produces one member per page.

Every placeholder the app could not match is listed before the merge runs, so a typo shows up as a
named placeholder rather than as a blank space in the finished document.

### PDF formatting

PDF output comes from a renderer built for this project, covering a documented subset of Word
formatting — text styling, alignment, spacing, indents, lists, tables, row heights, and page setup.
The app publishes the full list in the template step and **names anything in your template that falls
outside it** before producing the PDF, so you can simplify the template rather than discover the
difference afterwards.

Fonts are metric-compatible substitutes, so line breaks land where Word puts them.

## Development

```bash
npm install
npm run dev            # Vite dev server
npm run build          # production build
npm test               # unit and fixture tests (Vitest)
npm run test:e2e       # browser tests (Playwright)
```

`src/core/` is pure and I/O-free — no DOM, no filesystem, no document libraries; ESLint enforces it.
Everything touching the outside world lives in `src/adapters/`, which is what keeps the
transformation logic deterministic and testable.

## Spec-Driven Development

This repo is also a case study in [Spec Kit](https://github.com/github/spec-kit). Every requirement
goes through the spec before it reaches code, and each task cites the requirement it satisfies.

Artifacts live in `specs/001-roster-mail-merge/` — `spec.md` (numbered `FR-` requirements and `SC-`
success criteria), `plan.md`, `research.md` (numbered decisions with their rationale), and `tasks.md`.
Project principles are in `.specify/memory/constitution.md`; the Copilot skills are in
`.github/skills/`.

| Skill | Purpose |
| --- | --- |
| `/speckit-constitution` | Establish project principles |
| `/speckit-specify` | Create or update the specification |
| `/speckit-clarify` | Resolve ambiguity before planning |
| `/speckit-plan` | Create the implementation plan |
| `/speckit-tasks` | Generate actionable tasks |
| `/speckit-analyze` | Cross-artifact consistency report |
| `/speckit-implement` | Execute the implementation |
| `/speckit-converge` | Find where the code has fallen behind the spec |

## Sample data

Sample CSV exports go in `samples/` and **must be de-identified** — no real scout or parent
names, addresses, phone numbers, emails, or BSA member IDs.
`samples/purchase-order.sample.csv` is a real export with names replaced and nothing else altered,
so it keeps the shapes a real report actually produces.

Generated output (`*.xlsx`, `*.docx`, `*.pdf`, `*.zip`) is git-ignored by extension, so a real merge
run cannot be committed by accident.
