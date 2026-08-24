import { useCallback } from 'react';
import { startersForReportType } from '../../templates/index.js';

interface Props {
  reportTypeId: string | null;
  templateName: string | null;
  onTemplate: (bytes: Uint8Array, name: string) => void;
}

/** A Word template is uploaded for every run; starters are downloaded, then uploaded (FR-014a). */
export function ChooseTemplate({ reportTypeId, templateName, onTemplate }: Props) {
  const starters = startersForReportType(reportTypeId);

  const download = useCallback((id: string) => {
    const starter = starters.find((s) => s.id === id);
    if (!starter) return;

    const blob = new Blob([starter.build() as unknown as BlobPart], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${starter.id}.docx`;
    link.click();
    URL.revokeObjectURL(url);
  }, [starters]);

  const upload = useCallback(
    async (file: File) => {
      onTemplate(new Uint8Array(await file.arrayBuffer()), file.name);
    },
    [onTemplate],
  );

  return (
    <section>
      <h2>6. Choose a Word template</h2>

      {starters.length > 0 ? (
        <>
          <p>Download a starter, edit it in Word if you like, then upload it below.</p>
          <ul>
            {starters.map((starter) => (
              <li key={starter.id}>
                <button type="button" onClick={() => download(starter.id)}>
                  Download “{starter.displayName}”
                </button>{' '}
                — {starter.description}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          No starter templates are available for this report, so upload a Word template of your own.
        </p>
      )}

      <label>
        Upload your Word template:{' '}
        <input
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
          }}
        />
      </label>
      {templateName && <p>Using {templateName}.</p>}
    </section>
  );
}
