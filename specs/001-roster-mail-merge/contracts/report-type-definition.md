# Contract: Report Type Definition

**Consumers**: maintainers adding support for a new Scouting America export.
**Requirements**: FR-001a, FR-001d, FR-001e, SC-011.

This is the extension point that makes SC-011 true — adding a report type must require no change to
the record model, the output writers, or existing report types. If a new export cannot be expressed
in this shape, that is a signal to revisit the model rather than to special-case the writer.

## Shape

```ts
interface ReportTypeDefinition {
  id: string;                              // stable, kebab-case, referenced by templates + preferences
  displayName: string;                     // shown to the leader on identification
  signature: string[];                     // header names that identify this export
  grain: 'member' | 'item';                // 'item' => rows are grouped by the member key
  fieldMap: Partial<Record<FieldId, string>>;  // canonical field -> source column header
  derived?: Partial<Record<FieldId, {      // fields composed from other fields, not from one column
    from: FieldId[];
    format?: string;                       // e.g. '{subgroupType} Den {subgroupNumber}'
  }>>;
  valueAliases?: Partial<Record<FieldId, Record<string, string>>>;  // source value -> display value
  templateIds: string[];                   // starter templates offered for this type
}
```

`derived` exists because real exports split concepts across columns. The Advancement Item Purchase
Order has no member ID and splits the den into two columns, so it derives both:

```ts
derived: {
  memberKey: { from: ['firstName', 'lastName', 'subgroupType', 'subgroupNumber'] },
  subgroup:  { from: ['subgroupType', 'subgroupNumber'], format: '{subgroupType} Den {subgroupNumber}' },
}
```

`valueAliases` maps a source value to the name a leader would write. The same export abbreviates and
pluralizes den types, so `aol` becomes `Arrow of Light` and `wolves` becomes `Wolf` — dens are named
for the rank, singular. Lookup is exact and case-insensitive, and **any value not listed passes
through unchanged**, which is what removes the need for a user-facing toggle.

## Rules

1. `id` MUST be unique across the shipped set and MUST NOT change once released — preferences and
   template bindings reference it.
2. `signature` MUST contain enough headers to distinguish this export from every other shipped
   definition. Identification scores by count of matched signature headers; the highest score wins,
   ties surface as `ambiguous`.
3. `grain: 'item'` REQUIRES a member key — either `fieldMap.memberKey` or `derived.memberKey`.
   Grouping cannot run without one. A derived key MUST be composed only from fields the report
   actually maps, and any group it produces that could contain more than one member MUST be flagged
   as a possible duplicate rather than silently merged without notice.
4. `fieldMap` MUST NOT include a field the export does not carry. Omission is the correct way to say
   "this report has no addresses" — it disables the dependent capability with an explanation rather
   than producing empty output.
5. Header matching ignores case, surrounding whitespace, and underscores.
6. Definitions are **data, not code**. A definition MUST NOT contain functions, regular expressions,
   or per-report parsing logic — `derived.format` is a substitution string and `valueAliases` is a
   lookup table, not expressions. A report needing custom parsing is a model gap to fix in `core/`.
7. A composed value with a blank part MUST drop the surrounding literal text rather than strand it:
   a scout with no den number reads `Unassigned`, never `Unassigned Den`.

## Shipped definitions

| id | grain | Status |
|---|---|---|
| `advancement-item-purchase-order` | `item` | v1 — the only supported type. Columns: First Name, Last Name, Den Type, Den Number, Quantity, SKU, Item Type, Price, Item Name, Date Earned |
| `pack-recognition-report` | `item` | future |
| `safeguarding-youth-training-aging` | `member` | future |
| `trained-leader-status` | `member` | future |

## Validation

A build-time test MUST assert, for every shipped definition: unique `id`; non-empty `signature`;
`memberKey` present when `grain === 'item'`; every `templateIds` entry resolves to a real template;
and every placeholder in each referenced built-in template resolves to a field this definition maps.

## Adding a type

1. Add the definition.
2. Add a de-identified fixture export under `samples/`.
3. Add an identification test and a grouping test against that fixture.
4. Optionally add a built-in template and list it in `templateIds`.

No change to `core/`, the writers, or any other definition is permitted as part of this. If one is
needed, SC-011 is not being met.
