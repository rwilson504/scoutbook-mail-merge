import { useCallback, useEffect, useMemo, useState } from 'react';
import { parseCsvFile } from '../adapters/csv/parse-csv.js';
import { writeWorkbook } from '../adapters/workbook/write-workbook.js';
import { inspectTemplate } from '../adapters/docx/inspect-template.js';
import type { TemplateInspection } from '../adapters/docx/inspect-template.js';
import { DOCX_MIME, mergeCombined, mergeOne } from '../adapters/docx/merge-docx.js';
import { ZIP_MIME, buildArchive } from '../adapters/archive/zip.js';
import { runPipeline } from '../core/pipeline.js';
import { defaultColumns } from '../core/filter/columns.js';
import { memberFilenames } from '../core/summary/filenames.js';
import { findIncompleteRecords } from '../core/summary/incomplete.js';
import { REPORT_TYPES, findReportType } from '../core/reports/index.js';
import { describeExpectedColumns } from '../core/reports/identify.js';
import type { FieldId } from '../core/model/fields.js';
import type { SourceReport } from '../core/model/source-report.js';
import { SourceReportError } from '../core/model/source-report.js';
import { ChooseTemplate } from './steps/ChooseTemplate.js';
import {
  describeFlag,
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

export function App() {
  const [report, setReport] = useState<SourceReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [overrideId, setOverrideId] = useState<string>('');
  const [manual, setManual] = useState<Partial<Record<FieldId, string>>>({});
  const [template, setTemplate] = useState<{ bytes: Uint8Array; name: string } | null>(null);
  const [inspection, setInspection] = useState<TemplateInspection | null>(null);
  const [templateError, setTemplateError] = useState<string | null>(null);
  const [granularity, setGranularity] = useState<'combined' | 'per-member'>('combined');
  const [busy, setBusy] = useState(false);

  const result = useMemo(() => {
    if (!report) return null;
    return runPipeline(report, {
      reportTypeId: overrideId || undefined,
      manualMapping: manual,
    });
  }, [report, overrideId, manual]);

  useEffect(() => {
    if (!template) {
      setInspection(null);
      return;
    }
    let cancelled = false;
    setTemplateError(null);

    inspectTemplate(template.bytes)
      .then((next) => {
        if (!cancelled) setInspection(next);
      })
      .catch(() => {
        if (!cancelled) {
          setInspection(null);
          setTemplateError('That file could not be read as a Word document.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [template]);

  const incomplete = useMemo(() => {
    if (!result || !inspection) return [];
    return findIncompleteRecords(result.members, inspection.memberTagNames);
  }, [result, inspection]);

  const onSelectFile = useCallback(async (file: File) => {
    setError(null);
    setOverrideId('');
    setManual({});
    setTemplate(null);
    try {
      setReport(await parseCsvFile(file));
    } catch (e) {
      setReport(null);
      setError(e instanceof SourceReportError ? describeSourceError(e.reason) : 'That file could not be read.');
    }
  }, []);

  const onDownload = useCallback(async () => {
    if (!result) return;
    const blob = await writeWorkbook(result.members, defaultColumns(result.members));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'members.xlsx';
    link.click();
    URL.revokeObjectURL(url);
  }, [result]);

  const onMerge = useCallback(async () => {
    if (!result || !inspection) return;
    setBusy(true);
    try {
      if (granularity === 'combined') {
        download(await mergeCombined(inspection, result.members), 'merged.docx', DOCX_MIME);
        return;
      }

      const names = memberFilenames(result.members, 'docx');
      const entries = [];
      for (const [i, member] of result.members.entries()) {
        entries.push({ name: names[i]!, bytes: await mergeOne(inspection, member) });
      }
      download(buildArchive(entries), 'merged-documents.zip', ZIP_MIME);
    } finally {
      setBusy(false);
    }
  }, [result, inspection, granularity]);

  const identification = result?.summary.identification;
  const isUnknown = identification?.status === 'unknown';
  const blocked = isUnknown && !overrideId && Object.keys(manual).length === 0;

  return (
    <main className="app">
      <h1>Scouting Report Mail Merge</h1>

      <section>
        <h2>1. Choose your report</h2>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onSelectFile(file);
          }}
        />
        {error && <p role="alert">{error}</p>}
      </section>

      {report && result && identification && (
        <>
          <section>
            <h2>2. What was found</h2>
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

            <p>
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
                  (['firstName', 'lastName', 'subgroup', 'itemName'] as FieldId[]).map((fieldId) => (
                    <option key={`${fieldId}::${column}`} value={`${fieldId}::${column}`}>
                      {column} → {fieldId}
                    </option>
                  )),
                )}
              </select>
            </label>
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

          <section>
            <h2>5. Download</h2>
            <button type="button" onClick={() => void onDownload()} disabled={blocked}>
              Download spreadsheet
            </button>
            {blocked && <p>Map a column or choose a report type first.</p>}
          </section>

          <ChooseTemplate
            reportTypeId={identification.reportTypeId}
            templateName={template?.name ?? null}
            onTemplate={(bytes, name) => setTemplate({ bytes, name })}
          />

          {templateError && <p role="alert">{templateError}</p>}

          {inspection && (
            <>
              <section>
                <h2>7. Check the template</h2>
                <p>
                  Layout: <strong>{inspection.layout === 'record-block' ? 'several members per sheet' : 'one member per page'}</strong>.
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
              </section>

              <section>
                <h2>8. Produce documents</h2>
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
                <p>
                  <button type="button" onClick={() => void onMerge()} disabled={blocked || busy}>
                    {busy ? 'Working…' : 'Download Word output'}
                  </button>
                </p>
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
