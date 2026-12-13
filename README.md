# scoutbook-mail-merge

Turn a Scouting America roster CSV (exported from <https://advancements.scouting.org/>) into
mail-merge-ready output, entirely in your browser:

- **Excel workbook** — cleaned, normalized columns ready to use as a Word mail-merge data source
- **DOCX** — merged directly against a built-in or uploaded Word template
- **PDF** — that merged output rendered to PDF, without Word and without a conversion service

**Your report never leaves your device.** There is no server, no upload, and no third-party service.
The file you pick is read in the browser tab and discarded when you close it.

## Using it

Compact ten-up cards keep the two-column, five-row sheet, with the name, den and awards block
rotated 90 degrees counterclockwise (top of text toward the card's left edge) in Word and PDF.
Compact ten-up appears first and is selected by default unless you have a valid saved template choice.

1. Download a report from <https://advancements.scouting.org/>.
2. Open the app and choose that CSV. It identifies the report and shows what it found — including
   any rows it had to reject, and any values it could not normalize.
3. Preview and select a built-in template for immediate use, or upload a Word template of your own.
4. Filter to the members you want, pick your columns, and produce the output.

Merged downloads are named from the recognized report and selected template, such as
`advancement-item-purchase-order-simple-four-up.docx`. Word, PDF, and ZIP downloads from the same
run share that descriptive base. Files inside a per-member ZIP keep their member-specific names.

The workflow stays on one page. Use the Report, Review, Members, Templates, and Output shortcuts
to revisit available stages without losing your selections. Keyboard users can skip directly to
the report; each shortcut focuses its destination heading. The output section summarizes your
selected member count and template beside the format/delivery choices and primary download action.
The interface follows your system's light/dark preference, with no additional settings stored.

The spreadsheet download is optional. Use the cleaned workbook to review member data in Excel or
as the data source for a separate Word mail merge. You do not need to download it to produce Word
or PDF documents in this app.

Anything that would surprise you is reported *before* files are produced: unmatched placeholders,
members missing values a template needs, formatting the PDF renderer does not support, and cards
whose contents will be clipped or whose lines will overlap because of fixed heights. Those
content-fit warnings identify each affected member by their source data rows, numbered from 1
after the header, never by names or member keys.

## Supported reports

| Report | Notes |
| --- | --- |
| **Advancement Item Purchase Order** | One row per earned item, grouped into one record per scout. Carries no member ID, address, or youth/adult marker, so those capabilities report as unavailable |

A report that isn't recognized isn't rejected — you can map its columns onto the fields yourself, or
pick a report type explicitly.

Adding a further report type is a new definition under `src/core/reports/definitions/`. It does not
change the record model, the output formats, or any existing report type.

## Writing a template

### Built-in gallery

| Template | Layout |
| --- | --- |
| Simple four-up | Four black-and-white award cards per page |
| Colorful four-up | Four cards with green accents and shaded name panels |
| Roomy two-up | Two half-page cards with extra space for awards |
| Recognition letter | Each member starts on a new page; long award lists can continue |
| Compact ten-up | Two columns of five small landscape cards, with name, den, then awards |

Select a template and produce Word, PDF, or both without downloading or uploading a template file.
Each preview shows fictional sample data from the actual template and can be enlarged. Previews
never use your loaded report. Click anywhere in a template card to select it except Preview and
Download Word, which keep their own actions. Each card starts with a Select button. Tab reaches every
template's Select, Preview, and Download Word controls in order; press Enter or Space on Select to
choose that template, even when another template is already selected. In an open preview, Tab and
Shift+Tab remain on its available controls;
close it with its Close preview button, the Escape key, or a click outside the dialog. Download Word
is optional, for customization and re-uploading.
Your last selected built-in is remembered when browser storage is available; uploaded files are not.

Card heights are fixed so cut lines remain aligned. Built-in templates start award text at 12pt
(9pt for Compact ten-up) and reduce it per member only when needed, stopping at 8pt (7pt for
Compact). For lists that still cannot fit at that minimum, use the roomy cards or the letter and
review the content-fit warning before printing. Uploaded templates keep their authored font sizes.

Compact cards measure 3.75 by 1.95 inches on portrait US Letter paper. Award text is 7pt to keep
the cards small. When customizing that template in Word, retain its table accessibility title
`scoutbook-compact-two-column-v1`; it tells the app to fill the cards across two columns.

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

Regenerate the fictional gallery PNGs after changing a template (PowerShell):

```powershell
$env:UPDATE_TEMPLATE_PREVIEWS = '1'
npx playwright test tests/e2e/template-gallery.spec.ts --grep 'preview assets' --workers=1
Remove-Item Env:UPDATE_TEMPLATE_PREVIEWS
```

The regular browser suite verifies the images against fresh renders. PDF.js is used only by tests
and preview generation, never shipped as a runtime viewer. Automated checks cover content and PDF
pagination; inspect the downloaded DOCX in Word before relying on physical cut lines.

## Spec-Driven Development

This repo is also a case study in [Spec Kit](https://github.com/github/spec-kit). Every requirement
goes through the spec before it reaches code, and each task cites the requirement it satisfies.

Artifacts live under `specs/` in numbered feature directories — each includes `spec.md` (numbered
`FR-` requirements and `SC-` success criteria), `plan.md`, `research.md` (decisions with their
rationale), and `tasks.md`. Project principles are in `.specify/memory/constitution.md`; the Copilot
skills are in `.github/skills/`.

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
`samples/purchase-order.sample.csv` is modeled on a real export. Names are replaced and every earned
date is shifted by the same number of days, so it keeps the shapes a real report actually produces
without the real calendar.

Generated output (`*.xlsx`, `*.docx`, `*.pdf`, `*.zip`) is git-ignored by extension, so a real merge
run cannot be committed by accident.
