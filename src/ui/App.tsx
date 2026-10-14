import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { parseCsvFile } from '../adapters/csv/parse-csv.js';
import { writeWorkbook } from '../adapters/workbook/write-workbook.js';
import type { TemplateInspection } from '../adapters/docx/inspect-template.js';
import type { LayoutWarning } from '../core/ooxml/layout/types.js';
import { SUPPORTED_PDF_FEATURES } from '../core/ooxml/layout/supported.js';
import {
  estimatePerMemberPdf,
  findUnfitMembers,
  inspectForPdfLazily,
  inspectTemplateLazily,
  needsSizeWarning,
  produceOutput,
  type Granularity,
  type OutputFormat,
  type UnfitMembers,
} from './produce.js';
import { runPipeline } from '../core/pipeline.js';
import { availableColumns, defaultColumns, selectedColumns, type ColumnId } from '../core/filter/columns.js';
import {
  applyFilter,
  filterOptions,
  NO_FILTER,
  type MemberFilter,
} from '../core/filter/filter-members.js';
import { findIncompleteRecords } from '../core/summary/incomplete.js';
import { REPORT_TYPES, findReportType } from '../core/reports/index.js';
import { describeExpectedColumns } from '../core/reports/identify.js';
import type { FieldId } from '../core/model/fields.js';
import type { SourceReport } from '../core/model/source-report.js';
import { SourceReportError } from '../core/model/source-report.js';
import { ChooseTemplate } from './steps/ChooseTemplate.js';
import { resolveStarter } from '../templates/index.js';
import { DeviceGuard } from './DeviceGuard.js';
import { FilterMembers } from './steps/FilterMembers.js';
import { Preferences } from './steps/Preferences.js';
import { createPreferenceStore } from '../adapters/preferences/storage.js';
import type { StoredFormat } from '../adapters/preferences/schema.js';
import {
  describeFlag,
  describeLoadFailure,
  describePartial,
  describeRejection,
  describeSourceError,
  describeUnknownReport,
} from './messages.js';

function download(bytes: Uint8Array, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const preferenceStore = createPreferenceStore();

function formatFromStored(formats: readonly StoredFormat[]): OutputFormat {
  const word = formats.includes('docx');
  const pdf = formats.includes('pdf');

  if (word && pdf) return 'both';
  return pdf ? 'pdf' : 'word';
}

function formatToStored(format: OutputFormat): StoredFormat[] {
  if (format === 'both') return ['xlsx', 'docx', 'pdf'];
  return format === 'pdf' ? ['xlsx', 'pdf'] : ['xlsx', 'docx'];
}

function formatMemberRows(sourceRowIndexes: readonly number[]): string {
  const positions = sourceRowIndexes.map((index) => index + 1).join(', ');
  return `source data row${sourceRowIndexes.length === 1 ? '' : 's'} ${positions}`;
}

function focusStage(id: string): void {
  const heading = document.getElementById(id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start' });
}

export function App() {
  const [report, setReport] = useState<SourceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrideId, setOverrideId] = useState<string>('');
  const [manual, setManual] = useState<Partial<Record<FieldId, string>>>({});
  const [uploadedTemplate, setTemplate] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const [inspection, setInspection] = useState<TemplateInspection | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);

  // Read once, as the initial state, so a restored choice is never mistaken for a new one (FR-028).
  const [saved] = useState(() => preferenceStore.read());
  const [lastTemplateId, setLastTemplateId] = useState<string | null>(saved?.lastTemplateId ?? null);
  const [granularity, setGranularity] = useState<Granularity>(saved?.granularity ?? 'combined');
  const [format, setFormat] = useState<OutputFormat>(
    saved ? formatFromStored(saved.formats) : 'word',
  );
  const [columns, setColumns] = useState<ColumnId[] | null>(
    saved && saved.includedColumns.length > 0 ? (saved.includedColumns as ColumnId[]) : null,
  );
  const [filter, setFilter] = useState<MemberFilter>(NO_FILTER);
  const [stored, setStored] = useState(saved !== null);

  /**
   * Storage is on by default and writes only when the leader changes one of these choices — never
   * on load, never as a side effect of producing output (FR-028). The first run is the mount, whose
   * values came from storage above, so it is skipped.
   */
  const settled = useRef(false);
  useEffect(() => {
    if (!settled.current) {
      settled.current = true;
      return;
    }

    preferenceStore.write({
      schemaVersion: 1,
      formats: formatToStored(format),
      granularity,
      lastTemplateId,
      includedColumns: (columns ?? []).filter((id) => !id.startsWith('passthrough:')),
    });
    setStored(preferenceStore.read() !== null);
  }, [format, granularity, columns, lastTemplateId]);

  const onClearPreferences = useCallback(() => {
    preferenceStore.clear();
    setStored(false);
  }, []);
  const [pdfWarnings, setPdfWarnings] = useState<readonly LayoutWarning[]>([]);
  const [clipped, setClipped] = useState<UnfitMembers['clipped']>([]);
  const [overlapped, setOverlapped] = useState<UnfitMembers['overlapped']>([]);
  const [busy, setBusy] = useState(false);

  const result = useMemo(() => {
    if (!report) return null;
    return runPipeline(report, {
      reportTypeId: overrideId || undefined,
      manualMapping: manual,
    });
  }, [report, overrideId, manual]);

  const starter = resolveStarter(lastTemplateId, result?.summary.identification.reportTypeId ?? null);
  const template = useMemo(() => uploadedTemplate ?? (starter
    ? { bytes: starter.build(), name: starter.displayName }
    : null), [uploadedTemplate, starter]);

  useEffect(() => {
    setInspection(null);
    setPdfWarnings([]);
    setClipped([]);
    setOverlapped([]);
    if (!template) {
      setInspection(null);
      setPdfWarnings([]);
      return;
    }
    let cancelled = false;
    setTemplateError(null);

    inspectTemplateLazily(template.bytes)
      .then((next) => {
        if (!cancelled) setInspection(next);
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setInspection(null);
          setTemplateError(
            describeLoadFailure(e) ?? 'That file could not be read as a Word document.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [template]);

  // Deferred until PDF is actually wanted, so a Word-only run never loads the PDF renderer.
  useEffect(() => {
    if (!template || format === 'word') {
      setPdfWarnings([]);
      return;
    }
    let cancelled = false;

    inspectForPdfLazily(template.bytes)
      .then((next) => {
        if (!cancelled) setPdfWarnings(next);
      })
      .catch(() => {
        if (!cancelled) setPdfWarnings([]);
      });

    return () => {
      cancelled = true;
    };
  }, [template, format]);

  const options = useMemo(
    () => filterOptions(result?.members ?? []),
    [result],
  );

  // One filtered set feeds the workbook, the Word merge, and the PDF alike (T086).
  const outcome = useMemo(
    () => applyFilter(result?.members ?? [], filter),
    [result, filter],
  );

  const columnChoices = useMemo(
    () => availableColumns(result?.members ?? []),
    [result],
  );

  const activeColumns = useMemo(() => {
    if (!result) return [];
    return columns === null
      ? defaultColumns(outcome.members)
      : selectedColumns(outcome.members, columns);
  }, [result, columns, outcome]);

  const incomplete = useMemo(() => {
    if (!result || !inspection) return [];
    return findIncompleteRecords(outcome.members, inspection.memberTagNames);
  }, [result, inspection, outcome]);

  /** Only the fields this report left unmapped are worth offering (FR-002b). */
  const mappableFields = useMemo(
    () =>
      (result?.summary.mappings ?? [])
        .filter((mapping) => mapping.origin === 'unmapped')
        .map((mapping) => mapping.fieldId),
    [result],
  );

  // Measured before anything is produced, so the leader can resize the row first (FR-016d, FR-016f).
  useEffect(() => {
    if (!inspection || format === 'word' || outcome.members.length === 0) {
      setClipped([]);
      setOverlapped([]);
      return;
    }
    let cancelled = false;

    findUnfitMembers(inspection, outcome.members)
      .then((next) => {
        if (cancelled) return;
        setClipped(next.clipped);
        setOverlapped(next.overlapped);
      })
      .catch(() => {
        if (cancelled) return;
        setClipped([]);
        setOverlapped([]);
      });

    return () => {
      cancelled = true;
    };
  }, [inspection, format, outcome]);

  const onSelectFile = useCallback(async (file: File) => {
    setError(null);
    setOverrideId('');
    setManual({});
    setTemplate(null);
    setFilter(NO_FILTER);
    setColumns(null);
    try {
      setReport(await parseCsvFile(file));
    } catch (e) {
      setReport(null);
      setError(e instanceof SourceReportError ? describeSourceError(e.reason) : 'That file could not be read.');
    }
  }, []);

  const onDownload = useCallback(async () => {
    if (!result || outcome.refusal) return;
    const blob = await writeWorkbook(outcome.members, activeColumns);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'members.xlsx';
    link.click();
    URL.revokeObjectURL(url);
  }, [result, outcome, activeColumns]);

  const onMerge = useCallback(async () => {
    if (!result || !inspection || outcome.refusal) return;
    setBusy(true);

    try {
      const reportTypeName =
        findReportType(result.summary.identification.reportTypeId ?? '')?.displayName ?? 'Report';
      const file = await produceOutput(inspection, outcome.members, format, granularity, {
        reportTypeName,
        templateName: template?.name ?? 'Template',
      });
      download(file.bytes, file.name, file.mime);
    } finally {
      setBusy(false);
    }
  }, [result, inspection, outcome, granularity, format, template]);

  const identification = result?.summary.identification;
  const isUnknown = identification?.status === 'unknown';
  const blocked =
    (isUnknown && !overrideId && Object.keys(manual).length === 0) || outcome.refusal !== null;

  const sizeWarning = needsSizeWarning(format, granularity, outcome.members.length)
    ? estimatePerMemberPdf(outcome.members.length)
    : null;

  return (
    <main className="app">
      <DeviceGuard />
      <a className="skip-link" href="#report-stage" onClick={(event) => {
        event.preventDefault();
        focusStage('report-stage');
      }}>Skip to report</a>
      <header className="app-header">
        <h1>Scouting Report <span>Mail Merge</span></h1>
      </header>

      {/* Stated before any report is loaded, and not dismissible (FR-028a, FR-032). */}
      {preferenceStore.available ? (
        <p className="storage-notice">
          This app keeps your interface choices — output format, one document or one per member, the
          starter template you used, and which spreadsheet columns you include — in this browser's
          storage. They are conveniences, not saved work: they disappear when you clear your browser
          data, and nothing from a report, template, or produced document is ever kept here.
        </p>
      ) : (
        <p className="storage-notice">
          This browser will not let the app remember your choices, so nothing at all is stored here
          and every visit starts from the defaults. Everything else works exactly the same.
        </p>
      )}

      <nav className="workflow-nav" aria-label="Workflow">
        <ol>
          {[
            { id: 'report-stage', label: 'Report', available: true },
            { id: 'review-stage', label: 'Review', available: Boolean(report && result && identification) },
            { id: 'members-stage', label: 'Members', available: Boolean(report && result && identification) },
            { id: 'templates-stage', label: 'Templates', available: Boolean(report && result && identification) },
            { id: 'output-stage', label: 'Output', available: Boolean(report && result && identification && inspection) },
          ].map((stage) => (
            <li key={stage.id}>
              {stage.available ? (
                <a href={`#${stage.id}`} onClick={(event) => {
                  event.preventDefault();
                  focusStage(stage.id);
                }}>{stage.label}</a>
              ) : (
                <span className="stage-unavailable" aria-disabled="true">{stage.label}</span>
              )}
            </li>
          ))}
        </ol>
      </nav>

      <section className="report-section">
        <h2 id="report-stage" tabIndex={-1}>1. Choose your report</h2>
        <label className="file-picker">
          Upload the CSV you downloaded from Scoutbook:{' '}
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void onSelectFile(file);
            }}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </section>

      {report && result && identification && (
        <>
          <section>
            <h2 id="review-stage" tabIndex={-1}>2. What was found</h2>
            {isUnknown ? (
              <div role="alert">
                {describeUnknownReport(
                  describeExpectedColumns(report).expectedColumnsByType.flatMap((t) => t.missing),
                  identification.unplaceableColumns,
                ).map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
            ) : (
              <p>
                Recognized as <strong>{findReportType(identification.reportTypeId ?? '')?.displayName}</strong>.
              </p>
            )}

            <p className="report-counts">
              {result.summary.sourceRowCount} rows read, grouped into {result.summary.memberCount} members.
            </p>
            {describePartial(result.summary) && <p role="alert">{describePartial(result.summary)}</p>}

            <label>
              Report type:{' '}
              <select value={overrideId} onChange={(e) => setOverrideId(e.target.value)}>
                <option value="">Detected automatically</option>
                {REPORT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.displayName}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section>
            <h2>3. Columns</h2>
            <table>
              <thead>
                <tr>
                  <th>Field</th>
                  <th>Source column</th>
                </tr>
              </thead>
              <tbody>
                {result.summary.mappings
                  .filter((m) => m.origin !== 'unmapped')
                  .map((m) => (
                    <tr key={m.fieldId}>
                      <td>{m.fieldId}</td>
                      <td>{m.sourceColumn ?? `(composed)`}</td>
                    </tr>
                  ))}
              </tbody>
            </table>

            {result.summary.disabledCapabilities.length > 0 && (
              <ul>
                {result.summary.disabledCapabilities.map((c) => (
                  <li key={c.capability}>
                    <strong>{c.capability}</strong> is unavailable — this report has no{' '}
                    {c.missingFieldIds.join(', ')}.
                  </li>
                ))}
              </ul>
            )}

            {mappableFields.length > 0 && (
              <label>
                Map an unrecognized column to a field:{' '}
                <select
                  onChange={(e) => {
                    const [fieldId, column] = e.target.value.split('::');
                    if (fieldId && column) setManual((prev) => ({ ...prev, [fieldId as FieldId]: column }));
                  }}
                  defaultValue=""
                >
                  <option value="">Choose…</option>
                  {report.columns.flatMap((column) =>
                    mappableFields.map((fieldId) => (
                      <option key={`${fieldId}::${column}`} value={`${fieldId}::${column}`}>
                        {column} → {fieldId}
                      </option>
                    )),
                  )}
                </select>
              </label>
            )}
          </section>

          <section>
            <h2>4. Things to check</h2>
            {result.summary.rejectedRows.length === 0 &&
              result.members.every((m) => m.flags.length === 0) && <p>Nothing to report.</p>}
            <ul>
              {result.summary.rejectedRows.map((r) => (
                <li key={`rejected-${r.sourceRowIndex}`}>{describeRejection(r.reason, r.sourceRowIndex)}</li>
              ))}
              {result.members.flatMap((m) =>
                m.flags.map((f) => (
                  <li key={`${m.key}-${f.kind}-${f.fieldId}-${f.sourceRowIndex}`}>{describeFlag(f)}</li>
                )),
              )}
            </ul>
          </section>

          <FilterMembers
            options={options}
            filter={filter}
            onFilter={setFilter}
            columns={columnChoices}
            selected={columns ?? defaultColumns(result.members).map((c) => c.fieldId)}
            onColumns={setColumns}
            matched={outcome.members.length}
            total={result.members.length}
            refusal={outcome.refusal}
          />

          <section className="spreadsheet-section">
            <h2>6. Download the spreadsheet</h2>
            <p className="optional-label">Optional export</p>
            <p id="spreadsheet-purpose">
              Download a cleaned Excel workbook to review the member data or use it as the data
              source for a separate Word mail merge. This step is optional: you can create Word or
              PDF documents here without downloading the spreadsheet.
            </p>
            <button type="button" aria-describedby="spreadsheet-purpose" onClick={() => void onDownload()} disabled={blocked}>
              Download spreadsheet
            </button>
            {isUnknown && !overrideId && Object.keys(manual).length === 0 && (
              <p>Map a column or choose a report type first.</p>
            )}
          </section>

          <ChooseTemplate
            key={identification.reportTypeId ?? 'unknown'}
            reportTypeId={identification.reportTypeId}
            templateName={template?.name ?? null}
            starterId={uploadedTemplate ? null : starter?.id ?? null}
            onStarter={(id) => {
              setInspection(null);
              setTemplate(null);
              setLastTemplateId(id);
            }}
            onTemplate={(bytes, name) => {
              setInspection(null);
              setTemplate({ bytes, name });
            }}
          />

          {templateError && <p role="alert">{templateError}</p>}

          {inspection && (
            <>
              <section>
                <h2>8. Check the template</h2>
                <p>
                  Layout: <strong>{!uploadedTemplate && starter ? `${starter.peoplePerPage} ${starter.peoplePerPage === 1 ? 'member' : 'members'} per page` : inspection.layout === 'record-block' ? 'several members per sheet' : 'one member per page'}</strong>.
                  Found {inspection.placeholderCounts.mergeField} Word merge{' '}
                  {inspection.placeholderCounts.mergeField === 1 ? 'field' : 'fields'} and{' '}
                  {inspection.placeholderCounts.textToken} typed{' '}
                  {inspection.placeholderCounts.textToken === 1 ? 'token' : 'tokens'}.
                </p>

                {inspection.unmatchedPlaceholders.length > 0 && (
                  <p role="alert">
                    These placeholders match nothing in this report and will be left empty:{' '}
                    {inspection.unmatchedPlaceholders.join(', ')}.
                  </p>
                )}

                {inspection.memberTagNames.length === 0 && inspection.itemTagNames.length === 0 && (
                  <p role="alert">
                    No placeholders were recognized, so every copy will be identical.
                  </p>
                )}

                {incomplete.length > 0 && (
                  <p role="alert">
                    {incomplete.length} of {result.members.length} members will leave a placeholder
                    blank ({[...new Set(incomplete.flatMap((r) => r.missingFieldIds))].join(', ')}).
                  </p>
                )}

                {clipped.length > 0 && (
                  <p role="alert">
                    This template holds a row to an exact height, and {clipped.length}{' '}
                    {clipped.length === 1 ? 'member has' : 'members have'} more than fits. Their
                    extra content will be cut off in the PDF: {clipped.map(formatMemberRows).join('; ')}.
                  </p>
                )}

                {overlapped.length > 0 && (
                  <p role="alert">
                    This template holds a line to an exact height smaller than its own text, so the
                    lines will print on top of each other — in Word as well as in the PDF. This
                    affects {overlapped.length}{' '}
                    {overlapped.length === 1 ? 'member' : 'members'}: {overlapped.map(formatMemberRows).join('; ')}. Give
                    that paragraph single or “at least” spacing in Word to fix it.
                  </p>
                )}

                {(format === 'pdf' || format === 'both') && pdfWarnings.length > 0 && (
                  <div role="alert">
                    <p>
                      The PDF cannot reproduce everything in this template, so its layout may differ
                      from the Word version:
                    </p>
                    <ul>
                      {pdfWarnings.map((warning) => (
                        <li key={`${warning.feature}|${warning.detail ?? ''}`}>
                          {warning.feature}
                          {warning.detail ? ` — ${warning.detail}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Published so a template can be built to fit the renderer, not corrected after (FR-016a). */}
                <details className="supported">
                  <summary>What the PDF can reproduce from your template</summary>
                  <p>
                    Anything outside this list is named above before a PDF is produced, so you can
                    simplify the template first.
                  </p>
                  {SUPPORTED_PDF_FEATURES.map((group) => (
                    <div key={group.area}>
                      <h3>{group.area}</h3>
                      <ul>
                        {group.features.map((feature) => (
                          <li key={feature.element}>{feature.label}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              </section>

              <section className="output-section">
                <h2 id="output-stage" tabIndex={-1}>9. Produce documents</h2>
                <dl className="output-summary">
                  <div><dt>Selected members</dt><dd>{outcome.members.length} members</dd></div>
                  <div><dt>Template</dt><dd>{template?.name}</dd></div>
                </dl>

                <fieldset className="format-choices">
                  <legend>Format</legend>
                  {(
                    [
                      ['word', 'Word'],
                      ['pdf', 'PDF'],
                      ['both', 'Both'],
                    ] as const
                  ).map(([value, label]) => (
                    <label key={value}>
                      <input
                        type="radio"
                        name="format"
                        checked={format === value}
                        onChange={() => setFormat(value)}
                      />{' '}
                      {label}
                    </label>
                  ))}
                </fieldset>

                <fieldset className="delivery-choices">
                  <legend>Delivery</legend>
                  <label>
                    <input
                      type="radio"
                      name="granularity"
                      checked={granularity === 'combined'}
                      onChange={() => setGranularity('combined')}
                    />{' '}
                    One combined document
                  </label>{' '}
                  <label>
                    <input
                      type="radio"
                      name="granularity"
                      checked={granularity === 'per-member'}
                      onChange={() => setGranularity('per-member')}
                    />{' '}
                    One document per member, in a single archive
                  </label>
                </fieldset>

                {sizeWarning && (
                  <div className="size-warning" role="status">
                    <p>
                      One PDF per member means {outcome.members.length} separate files, each
                      carrying its own copy of the font. That is roughly {sizeWarning.megabytes} MB
                      to download and about {sizeWarning.seconds} seconds to produce, and your
                      browser may struggle with it.
                    </p>
                    <p>
                      <button type="button" onClick={() => setGranularity('combined')}>
                        Use one combined document instead
                      </button>{' '}
                      — every member on one sheet, a fraction of the size. Or carry on below if
                      separate files are what you need.
                    </p>
                  </div>
                )}

                <p>
                  <button className="primary-action" type="button" aria-busy={busy} onClick={() => void onMerge()} disabled={blocked || busy}>
                    {busy ? 'Working…' : 'Download merged output'}
                  </button>
                </p>
                <p className="generation-status" role="status">{busy ? 'Preparing your documents...' : ''}</p>
              </section>
            </>
          )}

          <Preferences
            available={preferenceStore.available}
            stored={stored}
            onClear={onClearPreferences}
          />
        </>
      )}
    </main>
  );
}
