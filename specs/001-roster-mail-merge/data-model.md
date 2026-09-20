# Phase 1 Data Model: Scouting Report Mail Merge

**Date**: 2026-08-24
**Feature**: [spec.md](./spec.md) | **Research**: [research.md](./research.md)

Everything here lives in the pure `core/` module. No entity holds a file handle, a DOM node, or a
library object — those belong to adapters.

---

## Pipeline

```text
SourceReport ──identify──▶ ReportType ──map──▶ MappedRow[] ──group──▶ MemberRecord[]
                   │                              │                        │
                   └── ReportIdentification        └── FieldMapping[]       ├──▶ Workbook
                                                                            ├──▶ Merged DOCX
                                                                            └──▶ PDF
                                                        every stage appends to ──▶ RunSummary
```

`MemberRecord[]` is the single canonical model required by constitution Principle IV. The three
output writers read it and nothing else.

---

## SourceReport

The file the leader selected. Immutable; never written back (FR-014).

| Field | Type | Notes |
|---|---|---|
| `fileName` | `string` | Display only. **Must never reach preferences storage** (FR-029). |
| `columns` | `string[]` | Header row, source order preserved. |
| `rows` | `RawRow[]` | `RawRow = Record<string, string>`, keyed by header. |
| `rowCount` | `number` | Includes rows later rejected. |

**Validation**
- Must parse as delimited data with a header row, else rejected with a reason (FR-002).
- Zero data rows → "no members found", and no output file is produced (Edge Cases).
- Duplicate header names are suffixed on read so no column is silently lost (FR-010).

---

## ReportType

A shipped definition of one Scouting America export. Part of the build, never authored by a leader
(FR-001e).

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Stable; referenced by templates and preferences. |
| `displayName` | `string` | e.g. "Advancement Item Purchase Order". |
| `signature` | `string[]` | Header names whose presence identifies this type (FR-001a). |
| `grain` | `'member' \| 'item'` | `'item'` means one row per earned item → grouping applies. |
| `fieldMap` | `Record<FieldId, string>` | Canonical field → expected source column. |
| `templateIds` | `string[]` | Built-in templates offered for this type (FR-014b). |

**Validation**
- `id` unique across the shipped set.
- If `grain === 'item'`, `fieldMap` must define `memberKey` — grouping is impossible without it.
- Ambiguous match (two signatures satisfied) → highest match count wins, and the choice is stated to
  the leader with the option to switch (Edge Cases).

**State**: none. Definitions are constants.

---

## ReportIdentification

The outcome of matching a `SourceReport` against the shipped `ReportType` set.

| Field | Type | Notes |
|---|---|---|
| `status` | `'identified' \| 'ambiguous' \| 'unknown'` | `'unknown'` raises a named-columns error, then offers mapping (FR-001c) |
| `reportTypeId` | `string \| null` | |
| `wasOverridden` | `boolean` | True when the leader chose the type (FR-001b). |
| `candidates` | `{ reportTypeId, matchedColumns }[]` | Shown when ambiguous. |
| `unplaceableColumns` | `string[]` | Named in the FR-001c error alongside the expected set |

**Transitions**: `identified | ambiguous | unknown` → `identified (wasOverridden: true)` on leader
override, which re-runs mapping and grouping from `SourceReport`. `unknown` blocks progress to output
until the leader supplies a mapping or picks a type (FR-001c-i). No other transitions.

---

## FieldMapping

Connects a canonical field to a source column. Auto-derived from `ReportType.fieldMap`, or set by
hand (FR-002b). Session-scoped and never persisted (FR-001f).

| Field | Type | Notes |
|---|---|---|
| `fieldId` | `FieldId` | Canonical field. |
| `sourceColumn` | `string \| null` | `null` = unmapped. |
| `origin` | `'auto' \| 'manual' \| 'unmapped'` | Displayed to the leader (FR-002d). |
| `requiredBy` | `Capability[]` | Which outputs/filters break without it (FR-002c). |

**`FieldId`** — `memberKey`, `firstName`, `lastName`, `memberType`, `subgroup`, `subgroupType`,
`subgroupNumber`, `street`, `city`, `state`, `postalCode`, `email`, `phone`, `itemName`, `itemDate`,
`itemQuantity`, `itemType`, `itemSku`, `itemPrice`.

`memberKey` and `subgroup` may be **derived** rather than mapped to a single column — see
[contracts/report-type-definition.md](./contracts/report-type-definition.md). For the Advancement
Item Purchase Order, `memberKey` derives from `firstName + lastName + subgroupType + subgroupNumber`,
and `subgroup` composes to `"Wolf Den 3"`.

**`Capability`** — `mailingAddressBlock`, `memberTypeFilter`, `subgroupFilter`, `itemList`.

**Validation**
- `firstName`/`lastName` (or a single name column resolving to them) is the only universally
  required mapping (FR-002a).
- An unmapped field disables exactly its `requiredBy` capabilities, with an explanation, and the run
  continues (FR-002c).
- One source column may back several fields; one field takes exactly one column.

---

## MemberRecord

One normalized member. The canonical model.

| Field | Type | Notes |
|---|---|---|
| `key` | `string` | Grouping key, mapped or derived (FR-005, FR-005c) |
| `firstName` / `lastName` | `string` | Normalized casing, split (FR-006). |
| `memberType` | `'youth' \| 'adult' \| 'unknown'` | Drives the FR-019 filter. |
| `subgroup` | `string \| null` | Den, patrol, or equivalent; composed when the report splits it (FR-006a) |
| `mailingAddress` | `AddressBlock \| null` | `null` when address fields are unmapped or blank. |
| `email` / `phone` | `string \| null` | Phone normalized, unparseable values flagged (FR-007). |
| `items` | `EarnedItem[]` | Empty for member-grain reports. |
| `passthrough` | `Record<string, string>` | Unrecognized columns, preserved (FR-010). |
| `flags` | `RecordFlag[]` | Normalization and conflict findings. |
| `sourceRowIndexes` | `number[]` | For diagnostics. **Row positions only — never values** (FR-024). |

**`AddressBlock`** — `{ lines: string[]; singleLine: string }`, assembled only when address columns
are mapped (FR-009).

**`RecordFlag`** — `{ kind: 'unparseable-phone' | 'unparseable-date' | 'missing-address' |
'field-conflict' | 'possible-duplicate'; fieldId: FieldId; sourceRowIndex: number }`. Carries **no
field value**, which is what keeps FR-024 and SC-006 true by construction.

**Validation / grouping rules**
- Rows sharing a `key` collapse into one record; `items` accumulate in source order (FR-005a).
- Two rows disagreeing on a single-valued field raise `field-conflict`; neither value is silently
  chosen (FR-009a).
- Name similarity alone never merges two records; it raises `possible-duplicate` (Edge Cases).
- A row with no resolvable `key` is rejected into `RunSummary.rejectedRows`, never attached to an
  arbitrary record (Edge Cases).
- Grouping uses a **stable sort** so equal keys keep source order — required for FR-011.

---

## EarnedItem

One award or recognition attached to a member.

| Field | Type | Notes |
|---|---|---|
| `name` | `string` | |
| `quantity` | `number` | Defaults to 1 when the report has no quantity column (FR-005d) |
| `earnedDate` | `string \| null` | Normalized; unparseable input flags the record (FR-008) |
| `itemType` | `string \| null` | Category, where the report provides one |
| `sku` | `string \| null` | Stock-keeping code, for shopping-list style templates |
| `price` | `string \| null` | Carried verbatim; not interpreted or totalled in v1 (FR-005e) |
| `sourceRowIndex` | `number` | |

Order within `items` follows source order. A quantity greater than one stays a **single** Earned Item
with `quantity > 1` — it is never expanded into repeated entries. Two separate source rows for the
same item remain two Earned Items.

---

## MergeTemplate

The active built-in or uploaded Word document. Read-only (FR-014); selecting either replaces the
previous active template. Uploaded bytes and filenames are session-only.

| Field | Type | Notes |
|---|---|---|
| `starterId` | `string \| null` | Registry ID for direct selection; null for uploads, never inferred from their contents |
| `placeholders` | `Placeholder[]` | From `parseTags` (R5) |
| `layout` | `'one-per-page' \| 'record-block'` | Detected, then stated to the leader (FR-013f) |
| `recordBlockCapacity` | `number \| null` | Blocks per sheet, when `record-block` |
| `hasItemListSection` | `boolean` | |
| `unsupportedPdfFeatures` | `string[]` | Found during the OOXML parse; drives FR-016b |

**`Placeholder`** — `{ name: string; kind: 'merge-field' | 'text-token'; matchedFieldId: FieldId |
null }`. `kind` feeds the per-kind counts in FR-017b; `matchedFieldId === null` feeds FR-017.

**Validation**
- Placeholder matching ignores case, spaces, and underscores (Assumptions).
- Zero placeholders → warn that output will be identical copies (Edge Cases).
- `unsupportedPdfFeatures` is reported before any PDF is produced, never after.

---

## StarterTemplate

A Word document shipped in the build, available for immediate use or optional download.

| Field | Type | Notes |
|---|---|---|
| `id` | `string` | Referenced by `ReportType.templateIds` and by preferences |
| `displayName` | `string` | |
| `reportTypeIds` | `string[]` | Drives filtering (FR-014b) |
| `peoplePerPage` | `number` | 4, 4, 2, or 1 for the Purchase Order gallery; letter overflow can continue |
| `previewPath` | `string` | Same-origin PNG of a fictional sample merged page, also used for enlarged preview |

**Validation**: a build-time check MUST assert every starter resolves all of its placeholders against
its declared report types, and stays inside the supported PDF formatting set (FR-014c).

---

## OutputSelection

The leader's active choices for one run. Session state; a subset is mirrored to preferences.

| Field | Type | Persisted? |
|---|---|---|
| `formats` | `Set<'xlsx' \| 'docx' \| 'pdf'>` | yes |
| `granularity` | `'combined' \| 'per-member'` | yes |
| `templateId` | `string \| null` | yes (built-in id only) |
| `includedColumns` | `FieldId[]` | yes |
| `memberTypeFilter` / `subgroupFilter` | filter values | **no** — derived from report content |

**Validation**: a filter matching zero members blocks output with an explanation (FR-021).

---

## InterfacePreferences

The entire persisted surface. Anything absent from this table must not be written (FR-029).

| Field | Type | Notes |
|---|---|---|
| `schemaVersion` | `number` | Mismatch → discard and use defaults. |
| `formats` | `string[]` | |
| `granularity` | `string` | |
| `lastTemplateId` | `string \| null` | Discarded if the id no longer exists (Edge Cases). |
| `includedColumns` | `string[]` | Canonical `FieldId`s — not source column names, which are report-derived. |

**Validation**
- Schema-validated on read; any failure discards the whole object silently (FR-030).
- Reads and writes wrapped in try/catch; unavailable storage is a normal condition (FR-031).
- Clearable from within the app (FR-033).

---

## RunSummary

The per-run report, built up across the pipeline and shown before any file is produced.

| Field | Type | Notes |
|---|---|---|
| `sourceRowCount` / `memberCount` | `number` | Both required by FR-005b. |
| `rejectedRows` | `{ sourceRowIndex, reason }[]` | Reason codes, no values (FR-003, FR-024). |
| `identification` | `ReportIdentification` | |
| `mappings` | `FieldMapping[]` | (FR-002d) |
| `disabledCapabilities` | `{ capability, missingFieldId }[]` | (FR-002c) |
| `unmatchedPlaceholders` | `string[]` | (FR-017) |
| `placeholderCounts` | `{ mergeField: number; textToken: number }` | (FR-017b) |
| `unsupportedPdfFeatures` | `string[]` | (FR-016b) |
| `clippedMembers` | `{ memberKey: string }[]` | Members whose content overflowed an exact-height row and was cut (FR-016d). Carries the key only — never the content that was clipped (FR-024). |
| `incompleteRecords` | `{ memberKey, missingFieldIds }[]` | (FR-018) |
| `detectedLayout` | `MergeTemplate['layout']` | (FR-013f) |

**Invariant**: `RunSummary` is presented **before** output is produced (SC-005), and contains no
report field values (SC-006).
