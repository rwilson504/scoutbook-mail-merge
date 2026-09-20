# Feature Specification: Scouting Report Mail Merge

**Feature Branch**: `main` (no feature branch — no `before_specify` branch hook configured)

**Created**: 2026-08-24

**Status**: Draft

**Input**: User description: "Full baseline: roster CSV → Excel + DOCX + PDF — one spec covering the
entire README scope: clean/normalize the Scouting America roster CSV, emit a mail-merge-ready Excel
workbook, and merge against a Word template to produce DOCX and PDF. Interface: web app."

## Clarifications

### Session 2026-09-19

- Q: Which way should the compact card's entire name, den and awards block rotate? → A: 90 degrees
  counterclockwise, with the top of the text toward the left edge; retain the two-column, five-row grid.

- Q: Should the refreshed interface remain one page or become a guided wizard? → A: One page with
  quick navigation; improve scanning, grouping, controls and template previews while keeping all
  steps directly accessible.

- Follow-up request: add a fifth, super-compact landscape card with name, den, then awards;
  two columns and five rows. This extends the original four-style choice (FR-014i).

- Q: Should choosing a built-in template make it usable immediately without downloading and
  uploading it again? → A: Yes. Leaders can use a built-in template immediately, optionally
  download it for customization in Word, or upload their own. Requiring an upload every run is
  too time-consuming for other troops. This supersedes the upload-every-run decision of 2026-08-24.
- Q: Which four built-in layouts should the gallery offer? → A: Option B: simple four-up,
  colorful four-up, roomy two-up, and a one-person letter.

### Session 2026-09-18

- Q: How should clipping and overlap warnings identify affected members without exposing report
  values in diagnostics? → A: Use source-row references, not names or member keys, as approved in
  the review follow-up. List each affected member's source data rows using one-based positions
  excluding the header, consistent with other row diagnostics. This clarifies "name the affected
  members" in the earlier answers; it does not create an exception to FR-024 or Constitution I.

### Session 2026-08-26

- Q: Should the PDF reproduce Word's fixed line-height rules, or should the app say plainly that it
  only supports automatic line spacing and warn when a template uses a fixed rule? → A: Reproduce
  both — "at least" grows the line, "exactly" holds it — mirroring the row-height rules already in
  FR-016c. Found because the two disagreed silently: Word honoured a 1pt exact line height and drew
  every award on top of the one before it, while the PDF ignored the rule and looked correct
  (FR-016e).
- Q: When a template sets a line height too small for its own text, should the PDF let the lines
  overlap exactly as Word does, or refuse to overlap and tell the leader instead? → A: Reproduce the
  overlap exactly as Word does, and name the affected members before producing anything — the same
  treatment FR-016d already gives a clipped row. A PDF that quietly reads better than the Word file
  is the failure being fixed here, not the remedy (FR-016f).

- Q: When a leader asks for one PDF per member and the roster is large enough that the download would
  run to hundreds of megabytes, what should the app do? → A: Warn above a stated threshold — say
  roughly how large and how long it will be, offer the combined PDF instead, and let the leader
  proceed anyway if they choose. Measured: one per-member PDF is ~0.9 MB because the font is
  embedded whole, so 500 members is ~448 MB held in the tab and a ~420 MB archive, plus ~173
  seconds (FR-015c).
- Q: Should fixing the underlying font weight — subsetting the font so each per-member PDF drops
  from ~0.9 MB to roughly 100 KB — be built as part of this feature, or tracked as a follow-up? → A:
  Build it now, inside this feature, including the rasterized verification harness it requires. The
  whole-font embedding of R8 was weighed for a single document and never against the per-member
  path, where it multiplies by member count (SC-015).
- Q: What must the font-subsetting change prove before it is allowed to ship? → A: Rasterize the
  pages and compare pixels against the whole-font render, shipping only on a match within tolerance.
  Structural validation and text extraction are explicitly insufficient — R8 records that a broken
  subset passed both while the printed page was destroyed. If the comparison fails, the app keeps
  embedding the whole font and the FR-015c warning stands permanently (SC-016).

### Session 2026-08-25

- Q: When a Word template sets a fixed height on a table row, should the PDF hold that exact height
  so a card sheet still lines up with the card stock it was designed for? → A: Honour the row height
  and its rule exactly as Word does — "at least" lets a row grow, "exactly" holds the height and
  clips, naming any card that was clipped.
- Q: Should the award-card starter ship with a fixed card height, so every card on the sheet is the
  same size no matter how many awards a scout earned? → A: Yes — an exact height, so every card is
  identical; a scout with more awards than fit has the overflow cut off and is named before the
  output is produced.
- Q: Should remembering interface choices be on by default rather than something the leader opts
  into? → A: Yes — on by default, with a notice at the top of the page saying the app uses browser
  storage and that these choices disappear when browser data is cleared.
- Q: Should the app write to browser storage as soon as someone opens it, or wait until they change
  one of the remembered choices? → A: Write only when the leader changes a remembered choice, so
  opening the app or loading a report leaves nothing behind.
- Q: Does "local-first" mean the app must keep working with the network switched off, or only that
  no report data is ever transmitted? → A: Only that nothing is transmitted. Leaders use the tool in
  a browser and are assumed to be online; offline operation was never a goal. The requirement is
  that every asset loads from the app's own origin and no report data leaves the device — verified
  by intercepting outbound requests, not by disabling the network (FR-025, SC-007, Constitution V).
- Q: When the browser refuses to let the app store anything, what should the notice at the top of
  the page say? → A: Swap the wording rather than leaving it inaccurate or hiding it — say this
  browser will not let the app remember choices, so nothing is stored and every visit starts from
  the defaults (FR-028a).
- Q: If part of the app fails to download mid-session, should the app say so plainly instead of
  blaming the file the leader just picked? → A: Yes — distinguish the two. A failure to load part of
  the app says the connection was interrupted and invites a reload; the file error stays for files
  that genuinely cannot be read. Observed in testing: a dropped connection reported "That file could
  not be read as a Word document" for a perfectly good template (FR-024a).

### Session 2026-08-24

- Q: How faithful does the PDF output have to be to the Word output, given that all conversion must
  happen in the browser? → A: Documented subset — PDF supports a defined set of Word formatting
  features; the app names any unsupported element in the template before producing the PDF, and is
  best-effort beyond that.
- Q: Which roster columns must be present for a file to be accepted, and what should happen when one
  is missing? → A: Minimal required set plus manual mapping fallback — name the missing required
  column and let the leader point it at an existing column rather than rejecting the file outright.
- Q: When the leader asks for one document per member, how should the app hand those files over in a
  browser? → A: Single archive — bundle all per-member files into one compressed folder the leader
  downloads once.
- Q: What should a merge placeholder in the leader's Word template actually look like? → A: Both —
  accept Word merge fields (inserted through Word's Insert Merge Field menu) and typed text tokens
  interchangeably.
- Q: Which devices does the app have to work on, given it will sit on a public site anyone can open
  on a phone? → A: Desktop and tablet fully supported; phones get a clear message directing the
  leader to a larger screen.
- Q: When a scout appears on several rows of the Purchase Order report — one row per item they earned
  — should that produce one card per scout or one card per item? → A: One record per scout — group all
  of a scout's items into a single card containing a list of what they earned. Templates must support
  a repeating section.
- Q: When the leader prints small award cards, should each card get its own page or should the app fit
  several cards onto one sheet? → A: Both — one record per page for letter-style templates, and
  template-managed sheets when the template contains a repeated record block.
- Q: How should the app know which kind of Scouting America report the leader just handed it? → A:
  Auto-detect from the header row, show what was decided and let the leader override it, and fall
  back to manual mapping for an unrecognized file.
- Q: How should new Scouting report types get added to the site over time — by you in code, or by
  leaders defining them in the app? → A: Built-in only — report types ship with the app and are added
  by a code change; leaders cannot author or save their own, and unrecognized files fall back to
  manual mapping for that session.
- Q: Should the site provide ready-made Word templates for each report type, or does the leader always
  bring their own? → A: Both — starter templates ship with the app and are presented filtered to the
  identified report type, and the leader may still supply their own.
- Q: Should den types like `aol` and `wolves` be mapped to real Cub Scout names, and should that be
  a setting? → A: Map them, with no setting. Cub Scouting has a fixed set of rank names, and any
  value the map does not list passes through unchanged — so the escape hatch already exists without
  a toggle, a preference key, or a second code path. A wrong mapping is a one-line data fix in the
  report definition.
- Q: May the app remember anything on the leader's device between visits? → A: Yes, but only interface
  preferences from a fixed allowlist — never anything derived from a loaded report. Preferences are
  convenience only, must be presented as such rather than as saved work, and the app must behave
  correctly when they are absent or wiped.
- Q: Do leaders ever merge without supplying a Word file of their own? → A: Superseded by the
  2026-09-19 clarification: built-in templates can be used directly. Downloading, editing in Word,
  and uploading remains optional. Word and PDF output remain available for uploaded templates too.
- Amendment (`/speckit-analyze` finding D1): FR-001c previously offered manual mapping *instead of*
  refusing an unrecognized file, which conflicted with the constitution's requirement that an
  unrecognized export format produce an actionable error naming the columns. Reworded so the error
  comes first and mapping is the recovery path, and added FR-001c-i so the app cannot proceed on its
  own.
- Q: A scout earned 2 of the same item — should the card say "2 × Bobcat" or list it twice? → A: The
  item carries a quantity; the starter card shows "N ×" only when N is greater than 1.
- Q: With no member ID in the export, what identifies a scout? → A: First name, last name, den type,
  and den number together. Two scouts sharing all four merge into one record and are flagged as a
  possible duplicate — they cannot be told apart, so splitting them is not implementable.
- Q: What should happen with the Price, SKU, and Item Type columns? → A: All three are carried on the
  item so templates can use them, but the v1 starter card shows only the scout's name, den, and award
  titles. Other starter templates for the same report — a shopping list using SKU and price, for
  example — are anticipated as later additions.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Turn a raw Scouting report into a usable data source (Priority: P1)

A unit leader downloads a report from the Scouting America advancements site — most often the
Advancement Item Purchase Order — and opens the app in a browser. They select the downloaded file.
The app recognizes which report it is, shows how many members it found, flags anything it could not
interpret, and lets the leader download a cleaned spreadsheet whose columns are already named and
formatted for use as a mail-merge data source.

**Why this priority**: This is the whole reason the tool exists. The raw export is unusable as-is —
inconsistent name casing, one row per item rather than per member, split address parts, mixed phone
formats, and columns that mail merge cannot address. A leader who gets only this far already has
everything they need to run a mail merge themselves in Word. It is a complete, shippable product on
its own.

**Independent Test**: Load a de-identified sample Purchase Order export, download the resulting
spreadsheet, and confirm that every member from the source appears exactly once with normalized,
correctly named columns — without any template or merged document being involved.

**Acceptance Scenarios**:

1. **Given** a valid report containing 40 members, **When** the leader selects the file, **Then** the
   app names which report it recognized and reports 40 members found and 0 unreadable rows.
2. **Given** a loaded report, **When** the leader downloads the spreadsheet, **Then** the file opens
   in a spreadsheet program with one header row and one row per member.
3. **Given** a report where names are stored in mixed casing (`SMITH, jane`), **When** the
   spreadsheet is produced, **Then** the name columns are consistently formatted and split into
   separate first-name and last-name columns.
4. **Given** a report that carries address columns, **When** the spreadsheet is produced, **Then** it
   also includes a single ready-to-print mailing-address block column. (The Advancement Item Purchase
   Order carries no address, so this capability is reported as unavailable for that report.)
5. **Given** a file the app cannot read as delimited data with a header row, **When** the leader
   selects it, **Then** the app refuses it and explains why.
6. **Given** a report whose address column has been renamed and is no longer recognized, **When** the
   leader selects it, **Then** the app names the unrecognized field and offers to map it to one of
   the file's existing columns instead of refusing the file.
7. **Given** a missing column the leader chooses not to map, **When** they continue, **Then** the app
   disables only the outputs and filters that depend on it and says which capability is unavailable
   and why.
8. **Given** a report the app does not recognize, **When** the leader selects it, **Then** the app
   raises an error naming the expected and unplaceable columns, and offers manual mapping as the way
   forward.
9. **Given** that error, **When** the leader supplies neither a mapping nor a report type, **Then**
   the app does not proceed to output on its own.
10. **Given** a report the app identified as the wrong type, **When** the leader picks a different
    type, **Then** the app re-reads the file using that type's column mapping.

---

### User Story 2 - Merge the report into a Word document (Priority: P2)

The leader selects a built-in Word template for immediate use or uploads a document of their own —
most often an award card listing what a scout earned, but equally a permission slip or a recharter
letter. Built-in starter templates can also be downloaded, edited in Word, and uploaded when
customization is needed. Placeholders may be Word's own merge fields, typed text tokens, or a
mix of both. The app shows which placeholders it found and which report columns they map to, warns
about any placeholder it cannot fill, and produces the merged output in the formats the leader chose.

**Why this priority**: This removes the step where the leader has to open Word, connect a data
source, and run the merge themselves — the step most likely to go wrong. It depends on Story 1
having produced a clean record set, so it comes second.

**Independent Test**: Supply a loaded report plus a template containing two placeholders, produce
the merged document, and confirm every member produced a correctly filled section.

**Acceptance Scenarios**:

1. **Given** a loaded report and a template with placeholders that all match report columns, **When**
   the leader runs the merge, **Then** a Word document is produced containing one filled copy per
   member.
2. **Given** a loaded Purchase Order report, **When** the leader selects a built-in award card
  template, **Then** it is ready to merge immediately, with no template download or upload required.
3. **Given** a loaded Purchase Order report, **When** the leader browses starter templates, **Then**
   only templates suited to that report type are offered.
4. **Given** a template built with Word's own merge fields, **When** the leader selects it, **Then**
   the app finds those placeholders and fills them without the leader converting anything.
5. **Given** a template mixing Word merge fields and typed text tokens, **When** the merge runs,
   **Then** both kinds are filled in the same output document.
6. **Given** a card template containing a repeated record block, **When** the merge runs, **Then**
   several members are laid out on each sheet, following the template's own page layout.
7. **Given** a letter template with no repeated record block, **When** the merge runs, **Then** each
   member gets their own page.
8. **Given** a scout who earned four items, **When** their card is produced, **Then** the card lists
   all four items without stray empty entries.
9. **Given** a template containing a placeholder that matches no report column, **When** the leader
   selects the template, **Then** the app warns and names the unmatched placeholder before merging.
10. **Given** a member whose value for a placeholder is blank, **When** the merge runs, **Then** that
    member's copy is still produced with the blank left empty, and the member is listed in a summary
    of incomplete records.
11. **Given** a completed merge, **When** the leader inspects the supplied template file, **Then** the
    original template is unchanged.
12. **Given** a loaded report, **When** the leader chooses one document per member instead of a single
    combined document, **Then** the app produces one compressed archive containing a separate file per
    member, each named from that member's record.
13. **Given** two members whose records produce the same filename, **When** the archive is built,
    **Then** both files are present and distinguishable rather than one overwriting the other.
14. **Given** a selected built-in template, **When** the leader requests Word, PDF, or both,
  **Then** output is produced using that template without requiring an upload.
15. **Given** a built-in template, **When** the leader downloads it, customizes it in Word, and
  uploads it, **Then** the uploaded version replaces the built-in selection for the current run.
16. **Given** an uploaded template, **When** the leader selects a built-in template, **Then** the
  built-in replaces the uploaded template for the current run without changing the uploaded file.
17. **Given** a Purchase Order report, **When** the leader opens the template gallery, **Then**
  five distinct templates show sample-page previews and their people-per-page counts, with
  an enlarged preview available before selection.
18. **Given** five members whose awards fit the selected template, **When** combined output is
  produced, **Then** either four-up template has two pages, two-up has three, and the letter
  has five, while compact ten-up has one; no member is repeated to fill the last page.

---

### User Story 3 - Get the merged result as PDF (Priority: P3)

The leader chooses PDF output instead of, or in addition to, Word. The app produces a PDF of the same
merged content. Before producing it, the app names any formatting in the leader's template that the
PDF cannot reproduce, so the leader can simplify the template or accept the difference knowingly.

**Why this priority**: PDF is what actually gets emailed or printed, but it is a format conversion on
top of Story 2 rather than new merge capability. The leader can already print to PDF from Word
without it, so it is valuable but not blocking.

**Independent Test**: Run a merge that succeeded as Word output, request PDF, and confirm the PDF has
the same number of member sections and reproduces every supported formatting feature.

**Acceptance Scenarios**:

1. **Given** a successful merge from a template using only supported formatting, **When** the leader
   requests PDF output, **Then** a PDF is produced with the same content and page layout as the Word
   output.
2. **Given** a template using a formatting feature outside the supported set, **When** the leader
   requests PDF output, **Then** the app names that feature and warns that the PDF layout may differ
   before producing anything.
3. **Given** a merge producing one document per member, **When** the leader requests PDF, **Then**
   the archive contains one PDF per member.

---

### User Story 4 - Control which members and which columns are included (Priority: P3)

Before producing output, the leader narrows the report — for example to youth members only, to a
single den or patrol, or to currently registered members — and chooses which columns appear in the
output.

**Why this priority**: A report often includes adults, leaders, and inactive members. Without
filtering, the leader has to delete rows by hand afterward, which reintroduces the error the tool
exists to prevent. It is a refinement of Stories 1–3 rather than a prerequisite.

**Independent Test**: Load a report containing both youth and adult members, filter to youth only,
and confirm the produced spreadsheet contains only youth members.

**Acceptance Scenarios**:

1. **Given** a report that distinguishes youth from adult members, **When** the leader filters to
   youth only, **Then** the member count updates and only youth members appear in every output
   format. (A report without that column reports the filter as unavailable instead.)
2. **Given** a report with a den or patrol column, **When** the leader filters to one den, **Then**
   only that den's members appear in the output.
3. **Given** a filter that matches no members, **When** the leader tries to produce output, **Then**
   the app explains that no members match and does not produce an empty file.

---

### User Story 5 - Return visits start where the leader left off (Priority: P3)

A leader who ran the tool last month opens it again. The output format, document granularity, and
template they used last time are already selected, so they only have to pick their file. The app is
plain that these are conveniences, not saved work, and offers a way to clear them.

**Why this priority**: It shaves steps off every repeat visit, which is most visits for a leader
running awards monthly. It is pure convenience, though — nothing about the tool stops working
without it, so it comes last.

**Independent Test**: Complete a run, close the browser, reopen the app, and confirm the previous
choices are pre-selected; then clear device storage and confirm the app still completes a full run
on defaults.

**Acceptance Scenarios**:

1. **Given** a leader who produced PDF cards last visit, **When** they open the app again, **Then**
   PDF and the card template are already selected.
2. **Given** stored preferences, **When** the leader looks at them, **Then** the app states they are
   convenience settings that disappear when browser data is cleared.
3. **Given** stored preferences, **When** the leader chooses to clear them, **Then** the app returns
   to defaults immediately.
4. **Given** a browser that refuses to store anything, **When** the leader uses the app, **Then**
   every step still works on documented defaults without repeated warnings.
5. **Given** a completed run, **When** device storage is inspected, **Then** it contains no member
   names, addresses, item names, counts, or source filenames.
6. **Given** a stored preference naming a built-in template that no longer exists, **When** the app
   opens, **Then** it falls back to the default template instead of failing.

---

### Edge Cases

- **File is empty or header-only**: the app reports that no members were found and does not produce
  an output file.
- **Required columns missing**: the app names each unrecognized field and offers manual mapping;
  declining to map disables only the dependent capability rather than the whole run.
- **Column headers renamed upstream**: a report that no longer matches a known definition is still
  usable through manual mapping without a code change.
- **Report type cannot be identified**: the app raises an error naming the expected and unplaceable
  columns rather than guessing at the closest match, then offers manual mapping as the recovery path.
- **Two report types share similar headers**: the app states which one it chose and lets the leader
  switch.
- **Report type has no built-in template**: the leader is told none is available and is invited to
  supply their own, rather than being offered a template built for a different report.
- **Extra or unrecognized columns**: these are preserved and passed through rather than dropped.
- **Same member appears twice for a non-item reason** (e.g. registered in two dens): the rows still
  collapse into one record, and the conflicting values are flagged for the leader rather than one
  being picked silently.
- **Same member appears on many item rows**: all rows collapse into one record whose item list holds
  every item; the member gets exactly one card.
- **Two members share a name**: the app does not merge them into one record on the strength of the
  name alone, and flags the pair for the leader to confirm.
- **An item row has no identifiable member**: the row is reported as uninterpretable rather than
  attached to an arbitrary record.
- **Last sheet is not full**: leftover record blocks on the final sheet are left empty, not filled
  with a repeat of the last member.
- **Template contains both a record block and an item list section**: both repeat correctly — members
  across the sheet, items within each member's block.
- **Two members produce the same output filename**: both files appear in the archive under distinct
  names; neither is silently overwritten.
- **Fields containing commas, quotes, or accented characters**: values survive intact through every
  output format.
- **Member has no mailing address**: the record is still produced, and the member appears in an
  incomplete-records summary.
- **Template contains no recognizable placeholders**: the app warns before merging that the output
  will be identical copies.
- **Template uses formatting the PDF cannot reproduce**: the app names the feature and warns before
  producing the PDF rather than silently emitting a differently-laid-out document.
- **Template placeholder names differ in casing or spacing from column names**: the app still matches
  them.
- **Very large report** (several thousand rows): the app either completes or reports progress
  rather than appearing frozen.
- **Leader reloads the browser mid-session**: no report data survives the reload, and the app states
  that the report and any custom template must be re-selected. A remembered built-in template
  choice does not require an upload.
- **Leader opens the app on a phone**: the app explains that the workflow needs a larger screen
  instead of presenting controls the leader cannot complete.
- **Browser refuses to store preferences** (private window, storage disabled): the app runs normally
  on documented defaults and does not warn repeatedly about it.
- **Stored preferences are wiped between visits**: the app starts from defaults with no error, and the
  leader loses nothing but the convenience.
- **Stored preference refers to something that no longer exists** (e.g. a built-in template that was
  removed): the app falls back to the default rather than failing to start.
- **Same file selected twice**: the second selection replaces the first rather than appending.

## Requirements *(mandatory)*

### Functional Requirements

**Input and validation**

- **FR-001**: The app MUST accept a Scouting America report file selected by the user from their own
  device.
- **FR-001a**: The app MUST identify which known report type a selected file is, by examining its
  header row, and MUST state which type it identified before any output is produced.
- **FR-001b**: Users MUST be able to override the identified report type and have the file re-read
  using the chosen type's column mapping.
- **FR-001c**: When no known report type matches, the app MUST first raise an error naming the
  columns it expected and the columns it found that it could not place, and MUST only then offer
  manual column mapping as the recovery path.
- **FR-001c-i**: The app MUST NOT proceed past that error on its own. Continuing requires the leader
  to either supply a mapping or choose a report type.
- **FR-001d**: The app MUST support the Advancement Item Purchase Order report as its first known
  report type, and MUST allow further report types to be added without redesigning the record model
  or the output pipeline.
- **FR-001e**: Report type definitions MUST ship with the app. The app MUST NOT offer leaders a way to
  author, name, or save their own report type definitions.
- **FR-001f**: Any manual column mapping a leader supplies MUST apply to the current session only and
  MUST NOT be stored on the device.
- **FR-002**: The app MUST reject a file it cannot read as delimited data with a header row, and MUST
  explain why it was rejected.
- **FR-002a**: The app MUST treat a member-name column as the only universally required column. Every
  other column is required only by the outputs or filters that depend on it (mailing-address block,
  member-type filter, unit-subgroup filter).
- **FR-002b**: When a column required by a requested output or filter is not recognized, the app MUST
  name the missing field and offer to map it to one of the file's existing columns.
- **FR-002c**: When the leader declines to map a missing column, the app MUST disable only the
  outputs and filters that depend on it, state which capability is unavailable and why, and continue
  with the rest of the report.
- **FR-002d**: The app MUST show which source columns it recognized and the field each was mapped to,
  before any output is produced.
- **FR-003**: The app MUST report the number of member records found, the number of rows it could not
  interpret, and the reason each uninterpretable row was rejected.
- **FR-004**: The app MUST fail loudly on malformed input rather than silently dropping records, and
  MUST report partial output as partial.

**Normalization**

- **FR-005**: The app MUST produce one output record per member, combining every source row belonging
  to that member, and MUST preserve every source row that it did not explicitly reject.
- **FR-005a**: When a report lists one row per item earned, the app MUST attach those items to the
  member's record as a repeating list rather than producing a separate record per row.
- **FR-005b**: The app MUST report both the number of source rows read and the number of members the
  rows were grouped into, so a leader can confirm the grouping matched their expectation.
- **FR-005c**: When a report carries no member identifier column, the app MUST derive the grouping key
  from the identity columns the report type nominates, and MUST flag as a possible duplicate any
  group whose rows could belong to more than one member.
- **FR-005d**: The app MUST carry a quantity on each earned item, defaulting to 1 when the report has
  no quantity column, and MUST NOT collapse or expand items to represent quantity.
- **FR-005e**: The app MUST carry every item attribute the report provides — including item type,
  stock-keeping code, and price where present — so a template can use them even when the starter
  template does not.
- **FR-006**: The app MUST normalize member names into consistent casing and into separate first-name
  and last-name values.
- **FR-006a**: When a report expresses a unit subgroup across several columns, the app MUST compose
  them into a single display value using the format the report type nominates.
- **FR-006b**: When a report abbreviates or pluralizes a value drawn from a fixed, well-known set —
  Cub Scout den ranks, for example — the app MUST display the canonical name the report type
  nominates, and MUST pass through unchanged any value the report type does not list.
- **FR-006c**: When a composed value has a blank part, the app MUST omit the surrounding literal
  text rather than leaving it stranded.
- **FR-007**: The app MUST normalize phone numbers to a single consistent display format and flag
  values it cannot interpret as phone numbers.
- **FR-008**: The app MUST normalize dates to a single consistent display format and flag values it
  cannot interpret as dates.
- **FR-009**: When the report carries address columns, the app MUST assemble a single ready-to-print
  mailing-address block from them.
- **FR-009a**: When two source rows for the same member disagree on a single-valued field, the app
  MUST flag the conflict rather than silently choosing one value.
- **FR-010**: The app MUST preserve columns it does not recognize rather than discarding them.
- **FR-011**: Given the same input file and the same settings, the app MUST produce identical output
  on every run.

**Output**

- **FR-012**: The app MUST let the user download a spreadsheet workbook containing the normalized
  records with a single header row usable as a mail-merge data source.
- **FR-012a**: Beside the spreadsheet download, the app MUST explain that the workbook is useful
  for reviewing cleaned member data in Excel or as a data source for a separate Word mail merge.
  It MUST make clear that this download is optional when producing Word or PDF documents in the app.
- **FR-013**: The app MUST accept a user-supplied Word template and produce a merged Word document
  from the current member records.
- **FR-013a**: The app MUST support an *item list section* in the template that renders one entry per
  item in a member's item list, so a single card can list everything that member earned.
- **FR-013b**: The app MUST render an item list section correctly for members with one item and for
  members with many, without leaving stray empty entries.
- **FR-013c**: The app MUST support a *record block* in the template — a repeated region that holds one
  member — and MUST fill successive blocks with successive members so several cards fit on one sheet.
- **FR-013d**: When a template contains no record block, the app MUST place one member per page.
- **FR-013e**: When the final sheet has more record blocks than remaining members, the app MUST leave
  the surplus blocks empty rather than repeating the last member or dropping the sheet.
- **FR-013f**: The app MUST state which layout it detected — one member per page, or a given number of
  members per sheet — before producing output.
- **FR-014**: The app MUST treat the uploaded template as read-only and MUST write merged output to a
  new file.
- **FR-014a**: The app MUST allow a built-in Word template to be selected and used immediately
  without downloading or uploading it. A merge requires an active built-in or uploaded template;
  selecting either MUST replace the previous active template for the current run.
- **FR-014b**: The app MUST ship **starter templates**, MUST present them filtered to the identified
  report type, and MUST offer both immediate use and an optional Word download for customization.
- **FR-014c**: Starter templates MUST stay within the supported PDF formatting set, so the
  unsupported-formatting warning never fires on an unedited starter.
- **FR-014c-i**: The award card starter MUST set an exact card height, so every card on a sheet is
  the same size whatever a scout earned and the sheet can be cut on a straight line. The height MUST
  be chosen to fit the item counts a real report produces, so cutting off a scout's awards stays the
  exception rather than the norm.
- **FR-014d**: Users MUST be able to upload a template of their own instead of a starter.
- **FR-014e**: The app MUST let the leader choose Word output, PDF output, or both, for any built-in
  or uploaded template.
- **FR-014f**: When the report type was not identified, the app MUST NOT offer starter templates that
  depend on that type's fields, and MUST say why.
- **FR-014g**: The Purchase Order gallery MUST offer five built-in templates: simple
  black-and-white four-up cards, colorful four-up cards, roomy two-up cards, and a one-person
  recognition letter, and compact ten-up cards (FR-014i). Each MUST include the member's name, den, and earned items with quantities.
  Card layouts MUST use equal fixed heights within each style. The letter MUST start each member
  on a new page and may continue onto more pages when their items require it.
- **FR-014h**: Each gallery entry MUST show a sample-page preview, its name, and its people-per-page
  count, with an enlarged preview available without selecting it. Previews MUST represent the
  actual template using fictional sample data, never the loaded report, and use same-origin assets.
  A failed preview MUST NOT prevent template selection, download, or custom upload.
- **FR-014i**: Compact ten-up cards MUST be wider than tall, arranged in two columns and five rows
  on portrait US Letter paper, filled left-to-right then top-to-bottom. Each card MUST place the
  name first, den underneath, and all awards with quantities below that in the block's reading
  direction. The entire text block MUST rotate 90 degrees counterclockwise, with its
  top pointing toward the left edge, identically in Word, PDF and the sample preview. Name, den and
  awards retain their order in the rotated reading direction. Wrapping and fit checks MUST use
  the rotated text area's dimensions. Other templates MUST remain unchanged. Card dimensions MUST
  remain fixed; oversized content MUST use the existing fit warning, never silently drop awards.
  An odd final member MUST leave the neighboring card blank. Direct use, downloaded-template
  re-upload, per-member output, and sample previews MUST retain this layout.
- **FR-014j**: Compact ten-up MUST appear first in the Purchase Order template gallery and be the
  default when no valid saved template choice exists. A valid saved choice MUST still be restored.
  The remaining templates MUST retain their relative order.
- **FR-015**: The app MUST let the user choose between a single combined merged document and one
  document per member.
- **FR-015a**: When one document per member is chosen, the app MUST deliver the results as a single
  compressed archive requiring one download, not as a series of individual downloads.
- **FR-015b**: The app MUST name each file in the archive from its member's record, and MUST keep
  filenames unique when two members would otherwise produce the same name.
- **FR-015c**: When one document per member is chosen together with PDF, and the member count is
  high enough that the archive would be impractical to hold in a browser or to download, the app
  MUST warn before producing anything. The warning MUST give the leader an idea of the size and the
  time involved, MUST offer the combined PDF as an alternative, and MUST let the leader continue
  anyway. The app MUST NOT refuse the request, and MUST NOT begin producing without warning.
- **FR-016**: The app MUST be able to produce the merged result as PDF for any built-in or uploaded template,
  reproducing a documented set of supported Word formatting features exactly.
- **FR-016a**: The app MUST publish which Word formatting features are supported in PDF output.
- **FR-016b**: The app MUST detect formatting in the supplied template that falls outside the
  supported set, name it, and warn that PDF layout may differ, before producing the PDF.
- **FR-016c**: The PDF MUST reproduce a table row height set in the template, following the same
  rule Word applies: a row set to grow to at least a height MUST grow when its content needs more
  room, and a row set to an exact height MUST keep that height regardless of content, so a sheet
  laid out for card stock keeps its geometry.
- **FR-016d**: When content does not fit a row held to an exact height, the app MUST clip it to the
  row and MUST identify the affected members before producing the PDF using each member's source
  data row positions (one-based, excluding the header). It MUST NOT display names, member keys,
  or the content that was cut in this diagnostic (FR-024).
- **FR-016e**: The PDF MUST reproduce a line height set in the template, following the same rule
  Word applies: a line set to grow to at least a height MUST grow when its content needs more room,
  and a line set to an exact height MUST keep that height regardless of content. The app MUST NOT
  silently substitute automatic spacing for either rule, because a template that looks correct in
  the PDF would then print differently from Word.
- **FR-016f**: When a line held to an exact height is too small for its own text, the app MUST
  reproduce the resulting overlap rather than quietly spacing the lines out, and MUST identify
  affected members before producing the PDF using each member's source data row positions
  (one-based, excluding the header). It MUST NOT display names, member keys, or the text that
  overlapped in this diagnostic (FR-024).
- **FR-017**: The app MUST list every template placeholder it could not match to a member field
  before the merge runs.
- **FR-017a**: The app MUST recognize both Word merge fields and typed text tokens as placeholders,
  and MUST fill both kinds within the same template.
- **FR-017b**: The app MUST report how many placeholders of each kind it found, so a leader can tell
  whether their template was understood as intended.
- **FR-018**: The app MUST provide a summary of records with missing values for fields used by the
  template.

**Filtering and selection**

- **FR-019**: Users MUST be able to filter the member records before producing output by any field the
  loaded report provides, and at minimum by member type (youth vs. adult) and by unit subgroup (den,
  patrol, or equivalent) whenever the report carries those columns.
- **FR-020**: Users MUST be able to choose which columns appear in the spreadsheet output.
- **FR-021**: The app MUST refuse to produce output when the active filter matches no members, and
  MUST explain why.

**Privacy and data handling**

- **FR-022**: The app MUST process the selected report file entirely on the user's own device and
  MUST NOT transmit report contents to any remote service.
- **FR-023**: The app MUST NOT retain report data after the session ends; closing or reloading the app
  MUST discard all loaded member data.
- **FR-024**: The app MUST NOT display member field values in error or diagnostic messages; it MUST
  identify problem records by row position instead.
- **FR-024a**: When the app fails to load part of itself — for example because the leader's
  connection dropped — it MUST say the connection was interrupted and invite a reload, and MUST NOT
  attribute the failure to the file the leader supplied.
- **FR-025**: The app MUST NOT depend on any third-party or remote service at runtime, and MUST load
  every asset it needs from its own origin. The app is used in a browser and is NOT required to keep
  working with the network switched off.

**Interface and device support**

- **FR-026**: The app MUST support the complete workflow on desktop and tablet screens.
- **FR-027**: On phone-sized screens the app MUST show a clear message directing the leader to a
  larger screen, rather than presenting a workflow that cannot be completed.

**Preferences and local storage**

- **FR-028**: The app MUST remember interface preferences on the leader's device by default, without
  the leader opting in, limited to a defined allowlist: chosen output formats, the
  combined-versus-per-member choice, the last built-in template used, and which columns were included
  in the spreadsheet. The app MUST write only when the leader changes one of these choices, so
  opening the app or loading a report leaves nothing behind.
- **FR-028a**: The app MUST state at the top of the page, before any report is loaded, that it keeps
  these choices in browser storage and that they disappear when browser data is cleared. When the
  browser refuses storage, the notice MUST instead say that this browser will not let the app
  remember choices, so nothing is stored and every visit starts from the defaults — the page MUST
  NOT claim to store choices it cannot store. The notice
  MUST be visible without scrolling and MUST NOT require dismissal to continue.
- **FR-029**: The app MUST NOT store any value that originated in a loaded report — including names,
  addresses, item names, member counts, source filenames, and manual column mappings.
- **FR-030**: The app MUST work correctly when no preferences are stored, falling back to documented
  defaults, so a cleared browser costs the leader convenience and nothing else.
- **FR-031**: The app MUST work correctly when the browser refuses to store anything at all, such as
  in a private window, without errors or degraded output.
- **FR-032**: The app MUST describe stored preferences as convenience settings that disappear when
  browser data is cleared, and MUST NOT present them as saved work or a place to keep anything. This
  wording MUST appear up front per FR-028a rather than only alongside a control.
- **FR-033**: Users MUST be able to clear all stored preferences from within the app.
- **FR-034**: The app MUST NOT offer to store reports, templates, or produced output on the device.

### Single-page workflow

- **FR-035**: Keep the workflow on one page and provide keyboard-accessible jump navigation to
  Report, Review, Members, Templates and Output. Destinations MUST become available only when
  their content exists. Navigation MUST move focus to the destination heading and retain all
  loaded data and choices without writing new preferences. Keep existing warnings and the privacy
  notice visible, and keep the phone guard unchanged.
- **FR-035a**: Distinguish the final document download as the primary action, label spreadsheet
  export as optional, show the selected member count and template at output, and expose document
  generation as an accessible busy state. Use larger clickable labels for radio/checkbox choices,
  visible keyboard focus and disabled states, compact real template previews, and readable tables.
  Styling MUST remain legible in light/dark mode on desktop and tablet with no horizontal page
  overflow or controls hidden under navigation. Load no external assets or fonts.

### Key Entities

- **Source Report**: The file the user selects. Has a source filename, a set of columns, and a set of
  rows. Must be readable as delimited data with a header row; never modified.
- **Report Type**: A named definition of one Scouting America export — how to recognize it from its
  header row, which source columns map to which Member Record fields, whether its rows are one per
  member or one per earned item, and which output templates suit it. Definitions ship with the app;
  new report types are additions to this set, not changes to the record model, and are not authored
  by leaders.
- **Member Record**: One normalized member from the report. Holds identity fields (name, member type),
  contact fields (mailing address block, phone, email), unit fields (den/patrol, rank/position,
  registration status), and an ordered list of Earned Items when the source report carries them.
  Carries flags for values that could not be normalized. This is the single record model every output
  format is generated from.
- **Earned Item**: One award, adventure, or purchasable recognition attached to a Member Record — what
  it is, how many were earned, and when it was earned or approved, together with whatever else the
  report carries about it (item type, stock-keeping code, price). Several source rows for the same
  member collapse into several Earned Items on one record; a quantity greater than one stays a single
  Earned Item.
- **Merge Template**: A Word document containing placeholders, expressed as Word merge fields, typed
  text tokens, or a mix. Selected directly from the built-in starters or uploaded by the leader.
  Read-only input. Has a discovered set of placeholder names, each
  either matched or unmatched to a Member Record field; an optional *item list section* that repeats
  per Earned Item; and an optional *record block* that repeats per member to place several members on
  one sheet. A template with no record block yields one member per page.
- **Starter Template**: A Word document shipped with the app and associated with one or more Report
  Types. Available for immediate use as the active Merge Template and for optional download and
  customization. Only its built-in identifier may be remembered, never uploaded template contents.
- **Field Mapping**: The correspondence between source columns / template placeholders / output column
  names and Member Record fields. Each mapping is either auto-detected or set manually by the leader.
  Surfaced to the user so mismatches are visible before output is produced.
- **Output Selection**: The user's active choices — member filter, included columns, output formats,
  and combined-vs-per-member document granularity.
- **Interface Preferences**: The small allowlisted set of choices the app may remember on the device
  between visits — output formats, document granularity, last built-in template, included spreadsheet
  columns. Contains nothing derived from a loaded report. Absent, stale, or wiped preferences are
  normal conditions, not errors.
- **Run Summary**: The per-run report of records found, records rejected and why, unmatched
  placeholders, and records with missing values.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A leader who has never used the tool can go from a freshly downloaded report to a
  downloaded mail-merge-ready spreadsheet in under 3 minutes without reading documentation.
- **SC-002**: 100% of members present in a valid report appear exactly once in the output, with
  no silent drops, across every output format.
- **SC-003**: A report of 500 members produces a combined document in every requested format in under
  60 seconds on a typical laptop. The same report produced as one document per member MUST also
  finish within 60 seconds once per-member files meet the size in SC-015; until then the leader is
  warned before the run rather than left waiting (FR-015c).
- **SC-004**: Re-running the same report with the same settings produces byte-identical output 100% of
  the time.
- **SC-005**: 100% of rejected rows and unmatched placeholders are reported to the user before any
  output file is produced.
- **SC-006**: Zero report field values appear in any error message, diagnostic output, or produced
  artifact other than the intended merge output.
- **SC-007**: Zero network requests to any origin other than the app's own occur during a complete
  run, verifiable by an interceptor that aborts and records every outbound request during a full
  merge.
- **SC-008**: 90% of leaders complete a full merge to PDF on their first attempt without needing to
  correct their template or re-select their file.
- **SC-009**: 100% of template formatting features outside the supported PDF set are named to the
  leader before any PDF is produced.
- **SC-010**: A Purchase Order report in which every scout appears on multiple item rows produces
  exactly one card per scout, listing 100% of that scout's items.
- **SC-011**: Adding support for a further report type requires no change to the record model, the
  output formats, or existing report types.
- **SC-012**: A leader can go from a downloaded Purchase Order report to printed award cards without
  opening Word or downloading or uploading a template at any point, using a built-in template.
- **SC-017**: All five gallery templates can be previewed, selected without a template upload,
  downloaded for editing, and merged into Word and PDF. For five sample members whose items fit,
  combined output contains respectively one, two, two, three, and five pages in gallery order
  (compact ten-up, simple four-up, colorful four-up, roomy two-up, recognition letter).
- **SC-018**: Eleven members with fitting award lists produce two compact pages, with ten distinct
  cards on the first page and one populated card on the second; all names and awards remain in order.
  Each populated Word cell specifies bottom-to-top text; PDF text and the actual preview visibly
  rotate the whole block 90 degrees counterclockwise without rotating the grid.
- **SC-013**: The complete workflow succeeds with device storage emptied or blocked, differing from a
  returning leader's experience only in which options start pre-selected.
- **SC-014**: Zero values originating in a loaded report can be found in device storage after a
  complete run, verifiable by inspecting what the app stored.
- **SC-015**: A single-member PDF stays under 150 KB, so an archive of 500 of them stays within what
  a browser can build and a leader can reasonably download.
- **SC-016**: A PDF produced after any change to how the app carries text renders visually identically
  to one produced before that change, verified by comparing the rendered pages themselves. A file
  that validates structurally and yields correct extracted text is NOT sufficient evidence, because
  a page can satisfy both while printing blank.

- **SC-019**: At desktop and tablet widths, a keyboard user can jump from the report to each
  available stage, change a template, revisit member filters without losing choices, and download
  output. Browser checks MUST find no accessibility violations in both color schemes, no horizontal
  page overflow, and visible selected, disabled and keyboard-focus states.

## Assumptions

- **Interface**: The app runs in a standard modern browser on desktop and tablet screens. "Web app"
  here means the user opens it in a browser; it does not mean report data is sent to a server. All
  processing happens on the user's own device, as required by the project constitution's local-first
  principle.
- **Hosting**: The app is published as static files under a subfolder of an existing public site
  (<https://www.richardawilson.com/>) served by GitHub Pages. There is no backend, no server-side
  processing, and no database available to this feature — a constraint that reinforces rather than
  merely permits the local-first requirements above. The app must work correctly when served from a
  subpath rather than a domain root.
- **Input source**: Input files are CSV reports downloaded from
  <https://advancements.scouting.org/>. The Advancement Item Purchase Order is the first supported
  report type. Others named as likely future additions — Pack Recognition Report, Safeguarding Youth
  Training Aging Report, Trained Leader Status — are expected to be added as new Report Type
  definitions rather than as new features, and are not implemented by this feature.
- **Template convention**: Placeholder names in the user's Word template correspond to output column
  names, whether written as Word merge fields or as typed text tokens. Matching ignores differences
  in casing, spaces, and underscores.
- **One record per member**: Rows are grouped by member, so a scout listed on several item rows
  yields one record carrying several Earned Items. Household and sibling consolidation — producing a
  single card or letter for a family with multiple scouts — remains out of scope.
- **No accounts, and preferences only**: There is no sign-in and no stored history. The app may
  remember a short allowlist of interface preferences on the device to make return visits smoother,
  but it is not storage: nothing from a loaded report is kept, and everything still works when the
  preferences are absent. Report type definitions are part of the shipped app rather than stored user
  data, and manual column mappings last only for the current session.
- **Built-in or uploaded Word template**: The app ships starter templates for the report types it
  knows, ready for immediate use without an upload. Downloading a starter for customization is
  optional; designing and uploading a custom template remains the leader's responsibility.
- **Single report at a time**: Merging or comparing multiple report files in one session is out of
  scope.
- **Sample data**: All development and testing fixtures are de-identified sample exports under
  `samples/`; no real report is used at any point.
