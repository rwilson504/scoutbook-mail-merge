# Contract: Preferences Storage

**Consumers**: the preferences adapter; the Playwright suite that verifies SC-014.
**Requirements**: FR-028 – FR-034, FR-023, FR-024, SC-013, SC-014.

This contract exists to make one property mechanically checkable: **nothing derived from a loaded
report is ever written to the device.** Treat the allowlist below as exhaustive.

## Location

A single `localStorage` key: `scoutbook-mail-merge:preferences`.

No other key, no `sessionStorage`, no IndexedDB, no cookies, no Cache Storage entry containing
report-derived data.

## Shape

```ts
interface StoredPreferences {
  schemaVersion: 1;
  formats: Array<'xlsx' | 'docx' | 'pdf'>;
  granularity: 'combined' | 'per-member';
  lastTemplateId: string | null;   // built-in template id only
  includedColumns: FieldId[];      // canonical field ids, never source column headers
}
```

## Allowlist

Writable — and nothing else:

| Key | Why it is safe |
|---|---|
| `schemaVersion` | Constant. |
| `formats` | The leader's choice; independent of any report. |
| `granularity` | The leader's choice; independent of any report. |
| `lastTemplateId` | An id of a template shipped in the build. |
| `includedColumns` | Canonical field ids from a fixed enum. |

**Forbidden, explicitly**: member names, addresses, emails, phone numbers, item names, dates, member
counts, source filenames, source column headers, manual field mappings (FR-001f), filter values,
run summaries, and any part of a produced document.

`includedColumns` holds canonical `FieldId`s precisely because source column headers come from the
loaded file and are therefore report-derived.

## Behaviour

1. **Availability is detected by trial write**, never by checking that `window.localStorage` exists.
   The object is present but throws on access in Safari private browsing and storage-disabled
   profiles.
2. Every read and write is wrapped in try/catch. A throw is a normal condition, not an error to
   surface (FR-031).
3. Reads are schema-validated. Any failure — bad JSON, wrong `schemaVersion`, unknown key, wrong
   type — discards the whole object and uses defaults, silently (FR-030).
4. `lastTemplateId` that no longer resolves is dropped and the default template is used.
5. Storage is on by default; the leader does not opt in. Writes happen when the leader changes one
   of the allowlisted choices — never as a side effect of loading a report or producing output.
6. Clearing removes the key entirely and returns the session to defaults (FR-033).
7. Storage is never presented as saved work. The page states up front that these are conveniences
   kept in browser storage that disappear when browser data is cleared (FR-028a, FR-032).
8. When the browser refuses storage, that same up-front notice says so instead — nothing is stored
   and every visit starts from the defaults. The page never claims to keep choices it cannot keep
   (FR-028a, FR-031, SC-013).

## Verification

A Playwright test MUST, after a complete run against a fixture report:

1. Dump every `localStorage` key for the origin.
2. Fail if any key other than `scoutbook-mail-merge:preferences` exists.
3. Fail if the stored object contains any key outside the allowlist.
4. Fail if any string value appears anywhere in the fixture file's contents.

Step 4 is the direct check of SC-014, and it is the reason `includedColumns` may not hold source
headers — those appear in the fixture and would trip it.

A second test MUST complete the full workflow in a context where storage throws, asserting SC-013:
identical output, differing only in which options start selected.
