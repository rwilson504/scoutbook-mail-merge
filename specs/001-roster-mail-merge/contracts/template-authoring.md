# Contract: Template Authoring

**Consumers**: unit leaders authoring or editing a Word template, and maintainers authoring starter
templates.
**Requirements**: FR-013a–f, FR-014, FR-014a–f, FR-016a, FR-017, FR-017a, FR-017b.

This is the only contract a non-technical user is exposed to, so it is deliberately small.

A Word template is uploaded for every run. You can download a starter template for your report,
upload it unchanged, edit it in Word first, or bring your own file. Output format — Word, PDF, or
both — is chosen per run and works the same way for any of these.

## Placeholders

Both forms are accepted and may be mixed in one template (FR-017a).

| Form | How it is authored | Looks like |
|---|---|---|
| Typed text token | Type it in Word | `{FirstName}` |
| Word merge field | Insert → Quick Parts → Field → MergeField | renders as `«FirstName»` |

Names are matched ignoring case, spaces, and underscores, so `{FirstName}`, `{first name}`, and
`{first_name}` are the same placeholder.

Available names come from the loaded report type. The app lists them, and names it could not match
are reported before the merge runs (FR-017).

## Item list section

Repeats once per item a member earned (FR-013a). Open with `{#items}`, close with `{/items}`.

```text
{FirstName} {LastName} earned:
{#items}  •  {name}  ({earnedDate}){/items}
```

A member with one item and a member with twelve both render correctly, with no stray empty entries
(FR-013b).

**Keep the whole loop in one paragraph.** When `{#items}` and `{/items}` sit in different
paragraphs, every repetition after the first takes the *closing* paragraph's formatting rather than
the opening one's. If the two paragraphs are spaced differently, awards two onward are laid out to
the wrong rule — and where the closing paragraph fixes an exact line height, they are drawn on top
of one another. Use a line break inside the loop when you want one item per line.

## Record block

Repeats once per member, so several cards fit on one sheet (FR-013c). Open with `{#members}`, close
with `{/members}`.

The block's **container decides the layout**, which is why page geometry stays in Word:

| Where the tags sit | Result |
|---|---|
| First and last cell of a table row | Each row repeats — a label sheet |
| Top and bottom cell of a table column | Each column repeats |
| Around ordinary paragraphs | The paragraphs repeat |
| Not present at all | One member per page (FR-013d) |

Set your table to your card stock's dimensions and margins; the app fills what you built. Surplus
blocks on the last sheet are left empty (FR-013e). The app states the layout it detected before
producing anything (FR-013f).

Both kinds of repetition may be combined — a record block holding an item list section per card.

## PDF-supported formatting

PDF is produced from your uploaded template by re-drawing it, so it covers the set below exactly.
Anything outside the set is named as a warning before the PDF is produced (FR-016b) and may lay out
differently. Unedited starter templates stay inside the set, so the warning never fires on one
(FR-014c).

**Supported**: paragraph text; bold, italic, underline; font family and size; text colour; left,
centre, right alignment; tables with borders and cell shading; table row heights, including rows set
to an exact height; page size, orientation, and margins; manual page breaks; bulleted and numbered
lists.

**Row heights**: a row set to grow to *at least* a height grows when its contents need more room; a
row set to an *exact* height keeps that height, and anything that does not fit is cut off. Set an
exact height when you are printing onto card or label stock and the cards must line up with the
perforations. The app names any member whose card was cut before it produces the PDF.

**Not supported**: floating images and text boxes; headers and footers; columns; footnotes and
endnotes; fields other than merge fields (page numbers, tables of contents); embedded objects;
tracked changes and comments.

**Fonts**: Calibri, Arial, Helvetica, Times New Roman, and Courier New are reproduced with
metric-compatible substitutes, so line breaks fall exactly where Word puts them. Any other font falls
back to the nearest family and is reported as a warning, because its line breaks will differ.

## Guarantees

- The uploaded template file is never modified (FR-014).
- A template with no recognizable placeholders is accepted, with a warning that every copy will be
  identical.
- Starter templates are offered filtered to the report you loaded (FR-014b).
