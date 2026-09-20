# Phase 0 Research: Scouting Report Mail Merge

**Date**: 2026-08-24
**Feature**: [spec.md](./spec.md)

All findings are constrained by two hard limits stated by the project owner and echoed in the
constitution: the site is **static** (GitHub Pages, no backend) and **no third-party service
providers** may be involved at runtime. Every decision below was filtered through those first.

---

## R1. Hosting and base path

**2026-09-19 gallery decision (FR-014g/h)**: Extend the current deterministic template builders
and use static PNG previews generated from their real merged PDF output with fictional data.
Reuse Playwright and test-only PDF.js for generation. This avoids hand-drawn approximations that
can drift from the document, runtime PDF.js weight, and report-derived preview data. Built-ins
enter the same inspection and merge path as uploads; only registry IDs are persisted. This
supersedes the upload-only workflow described in historical R8 context, not its PDF support scope.

**Decision**: Static Vite build deployed to GitHub Pages as a **project site**, served from a
subpath of the existing custom domain (`https://www.richardawilson.com/scoutbook-mail-merge/`).
Vite `base` is set to `/scoutbook-mail-merge/`. A `.nojekyll` file is committed to the published
output so paths beginning with an underscore are served. Deployment runs from a GitHub Actions
workflow in this repository.

**Rationale**: A project-repo Pages site inherits the user site's custom domain and is served under
`/<repo-name>/`, which is exactly the "subfolder of my existing site" the owner described, without
coupling this repo to the existing site's repo. GitHub Actions is GitHub — it introduces no new
service provider.

**Consequences**: Every asset reference must be base-relative. Hard-coded absolute paths like
`/templates/card.docx` will 404 in production while working in dev, which is the classic
subpath-deployment failure. All asset URLs go through Vite's `import` or `import.meta.env.BASE_URL`.

**Alternatives considered**:
- *Publishing into the existing site's repo* — couples two projects' release cycles and puts this
  tool's build output in someone else's tree. Rejected.
- *Root-domain deployment* — would require taking over the apex domain. Rejected.

---

## R2. Runtime stack

**Decision**: TypeScript 5.x, React 19, Vite 6. No router — the app is a single-page wizard.

**Rationale**: The UI is genuinely stateful (report identification → column mapping → filters →
template choice → output selection → run summary), which is more than vanilla DOM work justifies.
React is the owner's working idiom via Power Apps code apps, so maintenance cost is lowest there.
No router avoids the SPA-fallback problem GitHub Pages has with deep links.

**Alternatives considered**: Svelte (smaller output, less familiar); vanilla TS (state handling
would be hand-rolled and error-prone across six wizard steps).

---

## R3. CSV parsing

**Decision**: **PapaParse** (MIT).

**Rationale**: Correctly handles quoted fields containing commas and newlines, and BOM-prefixed
UTF-8 — both present in real Scouting exports. Supports header-row extraction and streaming for
large files. Runs in a Web Worker, which keeps the UI responsive for the several-thousand-row edge
case without us writing worker plumbing.

**Alternatives considered**: Hand-rolled split-on-comma (fails on quoted commas — a guaranteed
data-corruption bug given member names like `Smith, Jr.`); `csv-parse` (Node-oriented).

---

## R4. Spreadsheet output

**Decision**: **write-excel-file** (MIT), browser entry point, `toBlob()`.

**Rationale**: MIT, installs from the public npm registry, ships a browser build, and covers
everything FR-012 needs — a header row, per-column widths, explicit cell types, and `@` text format
to stop Excel reinterpreting member IDs as numbers. It compresses with `fflate`, which we also want
for the archive (R7), so the two share a dependency.

**Rejected — SheetJS (`xlsx`)**: Verified at <https://docs.sheetjs.com/docs/getting-started/installation/frameworks/>
that the public npm registry copy is stale (0.20.3 is current; the registry serves 0.18.5) and the
authoritative distribution is SheetJS's own CDN tarball, which they recommend vendoring. Depending
on a third party's CDN for installs cuts against the owner's no-other-providers constraint and adds
supply-chain surface. Rejected on that basis, not on capability.

**Alternatives considered**: ExcelJS (MIT, on npm, but a much larger bundle than this feature needs
and less actively maintained). **Risk to record**: `write-excel-file` is a small-maintainer package;
if it stalls, ExcelJS is the drop-in fallback, and the writer is isolated behind one adapter module
(R11) precisely so that swap stays cheap.

---

## R5. DOCX merge for user-supplied templates

**Decision**: **easy-template-x** (MIT).

**Rationale**: It satisfies the two hardest template requirements directly:
- **FR-013a (item list section)** and **FR-013c (record block)** — its loop plugin repeats table
  rows, table columns, list items, paragraphs, or arbitrary content, selectable per loop via the
  `loopOver` option (`row` | `column` | `paragraph` | `content`). A label-sheet card template is a
  table, so a record block is a `row`- or `column`-scoped loop; the item list inside a card is a
  nested `paragraph`/`content` loop. Nested loops and nested conditions are supported.
- **FR-017 / FR-017b (report placeholders before merging)** — `handler.parseTags(templateFile)`
  returns the template's tags without rendering, so unmatched placeholders and per-kind counts can
  be reported *before* any output is produced, as the spec requires.

It runs in the browser against a `Blob` or `ArrayBuffer` from a file input, is MIT throughout with
no paid tiers, and its stated design goal is templates authored by non-technical users — the same
audience as this tool.

**Rejected — docxtemplater**: Its open-source core would cover loops, but the FAQ documents that
client-side use of any **paid module** is licensed per end user (0.005 Instance each, 1000 users per
PRO licence at 1250€/yr). Even though the core alone is free, building the card feature on a library
whose next needed capability sits behind a per-user commercial licence is the wrong foundation for a
free tool on a personal site.

**Alternatives considered**: Hand-rolled OOXML manipulation — the docxtemplater author's own warning
that a robust first version took four years, largely because a single `{tag}` is routinely split
across multiple `<w:t>` runs, is a credible argument against. Rejected.

---

## R6. Word merge fields (`MERGEFIELD`) support

**Decision**: A **pre-compilation normalization pass** that rewrites Word merge fields into
easy-template-x text tags before templating, implemented as a `beforeCompilation` extension.

**Rationale**: FR-017a requires accepting Word's own merge fields *and* typed text tokens in the
same template, but no browser templating library reads `MERGEFIELD` natively — they all operate on
text runs. Word stores merge fields two ways in `word/document.xml`:
- **Simple fields**: `<w:fldSimple w:instr=" MERGEFIELD FirstName \* MERGEFORMAT ">`
- **Complex fields**: a `w:fldChar` begin/separate/end run sequence with the instruction in
  `<w:instrText>`

The pass finds both forms, extracts the field name from the instruction (discarding switches such as
`\* MERGEFORMAT`), and replaces the field with a plain text run containing `{FieldName}`. After that
one transformation, both placeholder styles are the same thing and the rest of the pipeline is
unaware of the difference.

**Consequences**: This is bounded, testable, self-contained XML work with de-identified fixture
templates — one containing simple fields, one complex, one mixed with typed tokens. It is the single
riskiest custom component in the feature and should be built and tested before the UI depends on it.

---

## R7. Per-member archive

**Decision**: **fflate** (MIT), `zipSync`/`zip` with **fixed timestamps**.

**Rationale**: FR-015a requires one download containing per-member files. fflate is small, fast, and
already an indirect dependency via `write-excel-file`.

**Critical detail for FR-011 and SC-004**: DOCX, XLSX, and ZIP are all ZIP containers, and ZIP entry
headers embed modification timestamps. Left at defaults, every run stamps "now" and **no two runs are
ever byte-identical**, silently failing the determinism requirement while looking correct. Every
archive and document writer in this project must set a fixed epoch (`mtime: 0`) on every entry.
Filename de-duplication for FR-015b must likewise be deterministic — a stable ordinal suffix
(`smith-jane-2.docx`), never a random or time-based token.

---

## R8. PDF output

**Decision**: Render the merged DOCX to PDF with a **subset renderer** built on **pdf-lib** (MIT) plus
**@pdf-lib/fontkit**. Works for every uploaded template, starter or not.

**Context**: Every run uploads a Word template and then chooses Word output, PDF output, or both. So
PDF cannot be limited to templates we author — it has to work on whatever the leader uploads.

**How**: easy-template-x has already produced a merged `.docx`, and we still hold its OOXML. Rather
than converting a foreign document, we walk that XML into a small layout model and draw it:

1. **Parse** `word/document.xml` into sections (page size, orientation, margins), paragraphs (runs
   with font family, size, bold, italic, underline, colour; alignment), tables (grid, cell borders,
   shading), lists, and explicit page breaks. Anything outside that set is collected as an
   unsupported-feature warning (FR-016b) rather than silently dropped.
2. **Lay out** with `font.widthOfTextAtSize` for line breaking and `font.heightAtSize` for line
   advance, tracking remaining page height and starting a new page when a block does not fit.
3. **Draw** with `page.drawText`, `page.drawRectangle` (cell shading and borders), and
   `page.drawLine` / `page.drawSvgPath` (rules).

**Why this is achievable, where converting arbitrary DOCX was not**: the earlier blocker was
reproducing *everything* Word can do. The clarified requirement is a **documented subset** — already
agreed, already published in [contracts/template-authoring.md](./contracts/template-authoring.md),
and already paired with a warning path for anything outside it. Text layout over a constrained set of
block types with real font metrics is bounded work. It also produces vector, selectable, searchable
text that can be written straight into an archive, which the print-dialog path could never do.

**Verified pdf-lib capabilities** (<https://pdf-lib.js.org/>, MIT): custom TTF embedding via
`registerFontkit` + `embedFont`; `widthOfTextAtSize` and `heightAtSize`; `drawText`, `drawRectangle`,
`drawLine`, `drawSvgPath`; arbitrary page sizes via `addPage([w, h])`; and `setCreationDate` /
`setModificationDate`, which R9 needs for byte-identical output.

**Explicitly confirmed non-capability**: pdf-lib “does not support the use of HTML or CSS when adding
content to a PDF.” There is no shortcut through HTML — the layout pass is the work.

**Risk to record — pdf-lib maintenance**: the latest release, v1.17.1, is roughly five years old, and
the repository has been largely dormant since. It has 8.6k stars and ~50k dependents, and PDF is a
frozen format, so this is lower risk than dormancy usually implies — but it should be a conscious
choice. The renderer sits behind one adapter (R11), so it stays replaceable.

**Alternatives considered**:
- *Browser Save-as-PDF via docx-preview* — cannot produce a file, so per-member PDF archives are
  impossible and the leader must repeat a dialog per document. Rejected once PDF became a first-class
  output for uploaded templates.
- *Rasterizing HTML (html2canvas + jsPDF)* — non-selectable, non-searchable, large files.
- *Headless LibreOffice, ConvertAPI, Apryse, Aspose* — every one is a server or a third-party
  provider. Ruled out by the project constraint.
- *WASM office suite* — tens of megabytes; disproportionate.

---

## R13. Fonts

**Decision**: Map Word font families onto metric-compatible substitutes, taking them from pdf-lib's
zero-byte standard-14 set wherever one exists and embedding a self-hosted open font only where it
does not.

| Word font | Substitute | Source | Cost |
|---|---|---|---|
| Calibri | Carlito | Self-hosted TTF, SIL OFL | 4 files, 2.6 MB, loaded on demand |
| Arial, Helvetica | Helvetica | pdf-lib standard-14 | 0 bytes |
| Times New Roman | Times Roman | pdf-lib standard-14 | 0 bytes |
| Courier New | Courier | pdf-lib standard-14 | 0 bytes |

**Rationale**: Metric compatibility means each substitute has the same character widths as the font
it replaces, so line breaks land in the same places and a card laid out in Word keeps its shape in
the PDF. A visually-similar-but-different-metrics font would reflow every line and quietly ruin the
fidelity the subset renderer exists to provide.

Arial, Times New Roman, and Courier New were each drawn to be metric-compatible with Helvetica,
Times, and Courier respectively — that is the historical relationship, not an approximation — so the
standard-14 fonts are the *most* faithful substitute available and happen to cost nothing to embed.
Only Calibri has no standard-14 counterpart, so Carlito is the one family we ship.

**Revision — this replaces an earlier plan to self-host Liberation Sans/Serif/Mono alongside
Carlito.** Two things forced it. First, cost: 16 TTFs is roughly 10 MB of binaries in the repository
to reproduce three families that pdf-lib already carries for free. Second, availability: the
Liberation releases publish no downloadable assets, and the Croscore equivalents in Google Fonts are
incomplete — Tinos and Cousine ship static builds but Arimo is variable-only, which pdf-lib embeds
at a single default weight, so bold would silently not work.

**Consequences**: The standard-14 fonts can only encode WinAnsi, which stops short of names like
*Nguyễn* that a real roster will contain. Text that a resolved standard font cannot encode falls back
to embedded Carlito, which covers Latin Extended-A, Greek, and Cyrillic. That is reported as a font
fallback warning under FR-016b, because the metrics change with it. Characters no available font can
represent are reported rather than crashing the run. An unmapped font family likewise falls back to
the nearest family and is warned about, since its line breaking will differ.

The four Carlito files are fetched from the app's own origin the first time a PDF is produced, not
bundled into the main script, and only the styles a template actually uses are loaded — no CDN and no
third-party provider (FR-022, FR-025).

**Subsetting through pdf-lib is off, and must stay off — but see R16.** pdf-lib's
`embedFont(..., { subset: true })` produces a
Carlito subset that passes every structural check — the glyph ids the content references all exist,
none has an empty outline, and the text still extracts correctly through the ToUnicode CMap — yet
renders nearly blank, with most letters missing. The ToUnicode map stays self-consistent with the
broken subset, which is exactly why text extraction cannot detect it; only rasterizing the page
shows it. This is the risk this section already flagged, now confirmed for this font. Embedding the
whole file costs about 1 MB for a fifteen-page document, which is the right trade against output
that looks corrupt. A fixture test pins it by asserting the embedded font bytes equal the source
file.

**Known limitation — ligatures are not searchable.** fontkit applies Carlito's OpenType ligatures
when pdf-lib encodes text, so a name like *Northcott* draws its final `tt` as one glyph. pdf-lib
writes no ToUnicode entry for a ligature glyph, so the word renders correctly but copies and
searches as *Northco*. This is a shortfall against the "selectable, searchable" claim above, it
affects copy and search only rather than what is printed, and pdf-lib exposes no way to disable
shaping. The test helper marks an unmapped glyph with U+FFFD so extraction can never lose text
silently.

---

## R9. Determinism

**Decision**: A dedicated determinism test asserts that two runs over the same fixture produce
byte-identical `.xlsx`, `.docx`, `.pdf`, and `.zip` output.

**Rationale**: FR-011 and SC-004 are only meaningful if enforced mechanically. Four things break
byte-identity and all must be pinned: ZIP entry timestamps (R7), PDF `CreationDate`/`ModDate` and
document ID (pdf-lib lets both be set), any generated identifier, and object-key iteration order
where output is built from a map. Grouping members must use a **stable sort**, so equal keys retain
source order.

---

## R10. Preferences storage

**Decision**: `localStorage`, one namespaced key, holding a versioned object restricted to the
FR-028 allowlist. Every read is wrapped in try/catch and validated against a schema; any failure
falls back to defaults silently.

**Rationale**: FR-031 requires working where storage throws — Safari private browsing and
storage-disabled profiles both throw on write, and *feature-detecting by presence alone is the
common bug*, because `window.localStorage` exists and only fails on access. Detection must be a
trial write in a try/catch. Schema validation on read covers FR's stale-preference edge case (a
stored template id that no longer exists) and guards against a hand-edited value reaching
application state.

**Consequences**: Nothing report-derived may be written (FR-029). The Playwright suite asserts this
directly by dumping storage after a complete run and failing on any fixture value — that is SC-014's
verification.

---

## R11. Architecture: pure core, adapters at the edges

**Decision**: A pure, I/O-free `core/` module holding parsing, normalization, grouping, filtering,
and the canonical model. Every library from R3–R8 sits behind a thin adapter in `adapters/`. React
components read from core and never call a document library directly.

The OOXML→layout parse (R8 step 1) belongs in `core/` — it is pure and deterministic. Only the
pdf-lib drawing pass is an adapter.

**Rationale**: Constitution Principle III requires transformation logic to be testable without
touching the filesystem, and Principle IV requires one canonical record model feeding every output.
This structure makes both mechanically true rather than aspirational, and it is what makes the
`write-excel-file` swap risk (R4) cheap.

---

## R12. Testing

**Decision**: **Vitest** for unit and fixture tests; **Playwright** for browser end-to-end.

**Rationale**: Vitest shares Vite's config and transform pipeline, so there is one build story.
Playwright covers the three requirements that only exist in a real browser: FR-031 (storage blocked
— Playwright can deny storage permissions and run a private context), FR-025 and SC-007 (offline —
`context.setOffline(true)` after load, plus a request interceptor that fails the test on any
outbound request), and FR-027 (phone-width guidance, via viewport emulation).

**Fixtures**: de-identified sample exports under `samples/` per Principle I, plus fixture `.docx`
templates for the R6 merge-field cases and for each supported PDF block type in R8.

---

## R14. Table row height in the PDF renderer

**Decision**: Parse `w:trPr/w:trHeight` and its `w:hRule` attribute into the row model, then honour
Word's own semantics during pagination — `atLeast` grows when the content needs more room, `exact`
holds the height regardless. Content that overflows an `exact` row is clipped, and the affected
members are named before the PDF is produced.

**Rationale**: The award-card starter puts one card per table row so several cards share a sheet,
and the sheet gets cut apart by hand. If a card grows to fit a scout with more awards, every card
below it shifts and the cut lines stop matching. Reproducing Word's rule is what makes the PDF and
the DOCX print on the same guillotine settings. Clipping is the honest failure mode: silently
resizing the card would break the sheet, and silently dropping awards would be worse — so the app
clips and says whose card it clipped, identifying the member rather than echoing the content
(FR-024).

**Alternatives considered**: Always growing rows to fit — simpler, and what the renderer did
originally, but it makes fixed-geometry card stock impossible. Shrinking the font to fit — produces
cards with visibly different type sizes on one sheet, and still eventually fails.

---

## R15. Font availability with the network disabled — SUPERSEDED 2026-08-25

**Superseded by the 2026-08-25 clarification**: offline operation was never a goal. The guarantee is
that no report data is transmitted, not that the app keeps working with the network switched off, so
the premise of this entry is wrong. Kept as a record of the reasoning rather than deleted.

The lazy same-origin font `fetch` this entry argued against is acceptable: a same-origin asset
request carries no report content and does not breach FR-025 or SC-007 as they now read. SC-007 is
verified by an interceptor that aborts and records any request to a **foreign** origin, which a
same-origin font load does not trip.

**Original decision (no longer binding)**: The Carlito bytes must be present without a network round
trip at PDF time — inline them into the bundle or precache them at load — rather than `fetch`ed
lazily on first use.

**Original rationale**: FR-025 and SC-007 promised the app works after the network is disabled, and
SC-007 was verified by a Playwright run that failed on *any* outbound request. A lazy same-origin
`fetch` is still a request: a leader who loads the app, disconnects, and only then asks for a PDF can
hit a failed font load. The laziness was worth having — 2.6 MB of font should not load for someone
who only wants a spreadsheet — so the fix was to keep the cost off the critical path without making
it depend on the network being up.

**What this cost us**: T127 implemented the precache on that premise, so every visitor now downloads
2.6 MB of font at idle whether or not they produce a PDF. Whether to keep it is a bandwidth question
now, not a correctness one.

---

## R16. Per-member PDF weight — subsetting outside pdf-lib

**Decision**: Subset the Carlito bytes ourselves, then hand the already-subsetted file to pdf-lib with
`subset: false`, so pdf-lib embeds it whole exactly as it does today. Gate the change behind a
rendered-page comparison (SC-016), and keep whole-font embedding if that comparison fails.

**What forced this**: R8 weighed whole-font embedding as "about 1 MB for a fifteen-page document",
which is the right trade for **one** document. Nobody multiplied it by the per-member path that
FR-015 offers. Measured 2026-08-26 against the award-card starter:

| | One member | × 500 |
|---|---|---|
| Time | 347 ms | ~173 s |
| PDF size | 0.9 MB | ~448 MB held in the tab |
| Archive | — | ~420 MB |

The archive barely compresses, because PDF font streams are already deflated. That is very likely
enough to kill the browser tab, and a 420 MB download is not a deliverable. SC-003's 60-second
promise fails on this path by roughly 3×, and size is the harder wall of the two.

**Why not pdf-lib's own subsetter**: R8 settles that — it renders nearly blank while passing every
structural check. Nothing here reopens it. The distinction is *who* does the subsetting: fontkit can
produce a subsetted font independently, and pdf-lib is then only asked to do the thing it already
does correctly.

**Why this should also fix the time**: at ~8 ms per member in the combined path versus 347 ms
standalone, the ~340 ms delta is fixed per-document cost, and the dominant per-document work is
serializing 0.9 MB of font. Cutting the font to roughly 100 KB should cut most of it. This is
inference from the two measurements, not yet a measurement of the fix — the task must confirm it
rather than assume it.

**Verification harness**: render the produced pages and compare them as images against a whole-font
render. Proposed mechanism is pdfjs-dist rendering to a canvas inside a Playwright page, screenshotted
and compared — Playwright is already a dependency and already runs on this machine, which avoids
adding a native canvas binding on ARM64 Windows. **Unproven**: this must be stood up and shown to
catch a deliberately broken subset *before* any subsetting change is allowed to depend on it. A
harness that has never failed on known-bad input is not evidence.

**Fallback**: if the subset cannot be shown pixel-identical, keep embedding the whole font. The
FR-015c warning then stands permanently, and SC-003's per-member clause stays unmet by design rather
than by neglect.

**Attempted 2026-08-26 — the proposed approach does not work as written.** Handing pdf-lib a
fontkit subset fails immediately: `embedFont` throws `Cannot read properties of undefined (reading
'records')`. Comparing the table directories shows why.

| | Tables present |
|---|---|
| Carlito-Regular.ttf | GDEF GPOS GSUB **OS/2** **cmap** cvt fpgm gasp glyf head hhea hmtx loca maxp **name** **post** prep |
| `createSubset().encodeStream()` | head hhea loca maxp cvt prep glyf hmtx fpgm |

The subset drops `cmap`, `name`, `OS/2`, and `post`. The missing `name` is what throws; the missing
`cmap` is the deeper problem, because pdf-lib maps characters to glyphs through the font's own cmap
and would draw nothing without it. That is by design: `includeGlyph` returns a *new* glyph id,
because fontkit's subset is built for a PDF writer that supplies its own encoding — which is exactly
what pdf-lib's `CustomFontEmbedder` does, and its subsetting is the part R8 found broken.

**The prize is larger than expected**: the subset was **6,915 bytes against 628,032** — a 99%
reduction, far past SC-015's 150 KB target. Using it would mean synthesizing the dropped tables
(`cmap` mapping the original characters onto the new glyph ids, plus minimal `name`, `OS/2`, and
`post`) or writing the PDF font dictionary directly rather than through `embedFont`. Both are real
font engineering, and neither is the drop-in this entry originally described.

**Second attempt, same day — synthesized tables. Correct by every check on the bytes, still renders
wrong.** `src/adapters/pdf/subset-font.ts` builds the subset, synthesizes a format-4 `cmap` (one
segment per character, because subset glyph ids are handed out in first-seen order and do not run
parallel to code points) and a minimal version-3 `post`, and copies `name` and `OS/2` from the
original. Sizes are as hoped: Carlito-Regular 628,032 → ~8,000 bytes, and a one-line PDF 284 KB →
~6 KB.

Everything that can be verified about the bytes checks out:

- the synthesized cmap resolves every character to the intended glyph id, confirmed by re-parsing
  the assembled font;
- `glyf`/`loca` carry a non-empty outline for each glyph, read straight from the offset table
  rather than through a library — `R:164 o:162 w:182 a:300 n:154 space:0 1:92 2:74 3:88`, byte for
  byte what fontkit emitted;
- `head`, `maxp`, and `loca` agree on glyph count and offset format.

It still renders wrong. `Rowan 123` comes out as **`wan`**, positioned exactly where those letters
belong — so the missing glyphs keep their advance width and simply draw nothing. Only a contiguous
run of glyph ids survives. Dropping the hinting tables, `OS/2`, `name`, or `post` changes the result
not at all, so the cause is not a table this code adds or copies.

Two things follow. First, whatever rejects the glyphs sits downstream of the font bytes, and the
same symptom shape as pdf-lib's own subsetter suggests one shared cause rather than two. Second, and
more usefully: **fontkit's subset output is not the culprit** — reading its `glyf` directly shows
sound outlines — so R8's conclusion that subsetting is hopeless is too strong. What is unresolved is
narrower than it looked.

The work is kept at `src/adapters/pdf/subset-font.ts` with its verification skipped rather than
deleted, so the next attempt starts from a correct font rather than from scratch. Nothing ships on
it: SC-016 admits no evidence weaker than the rendered page.

---

## Resolved unknowns

| Unknown | Resolution |
|---|---|
| DOCX templating with nested repetition, in-browser, no commercial tier | easy-template-x (R5) |
| Word `MERGEFIELD` support | Custom pre-compilation normalization pass (R6) |
| DOCX → PDF without a server or third-party service | Subset renderer over the merged OOXML on pdf-lib + fontkit (R8) |
| Keeping PDF line breaks faithful to Word | Metric-compatible self-hosted fonts (R13) |
| Keeping card sheets on their cut lines in PDF | Honour `w:trHeight` and `w:hRule` as Word does; clip and name (R14) |
| Producing a PDF with the network disabled | Font bytes present at load, not fetched on first use (R15) |
| Spreadsheet writer that installs from public npm | write-excel-file (R4) |
| Byte-identical output from ZIP-container formats | Fixed epoch on every ZIP entry and PDF date (R7, R9) |
| Detecting unavailable storage | Trial write in try/catch, never presence checks (R10) |
| Serving correctly from a subpath | Vite `base`, no absolute asset paths, `.nojekyll` (R1) |
