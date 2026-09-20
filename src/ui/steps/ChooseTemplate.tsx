import { useCallback, useRef, useState } from 'react';
import { startersForReportType, type StarterTemplate } from '../../templates/index.js';

interface Props {
  reportTypeId: string | null;
  templateName: string | null;
  starterId: string | null;
  onStarter: (id: string) => void;
  onTemplate: (bytes: Uint8Array, name: string) => void;
}

export function ChooseTemplate({ reportTypeId, templateName, starterId, onStarter, onTemplate }: Props) {
  const starters = startersForReportType(reportTypeId);
  const dialog = useRef<HTMLDialogElement>(null);
  const pendingUpload = useRef(0);
  const [preview, setPreview] = useState<StarterTemplate | null>(null);
  const [uploadError, setUploadError] = useState(false);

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
      const request = ++pendingUpload.current;
      setUploadError(false);
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (request === pendingUpload.current) onTemplate(bytes, file.name);
      } catch {
        if (request === pendingUpload.current) setUploadError(true);
      }
    },
    [onTemplate],
  );

  return (
    <section className="template-section">
      <h2 id="templates-stage" tabIndex={-1}>7. Choose a Word template</h2>

      {starters.length > 0 ? (
        <fieldset className="template-gallery">
          <legend>Built-in templates</legend>
            {starters.map((starter) => (
              <div className="template-card" key={starter.id} data-selected={starterId === starter.id}>
                <button className="template-thumbnail" type="button" aria-label={`Preview ${starter.displayName}`}
                  onClick={() => { setPreview(starter); dialog.current?.showModal(); }}>
                  <TemplatePreview starter={starter} />
                </button>
                <label className="template-choice">
                  <input type="radio" name="starter" checked={starterId === starter.id}
                    onChange={() => {
                      pendingUpload.current += 1;
                      setUploadError(false);
                      onStarter(starter.id);
                    }} />
                  {starter.displayName}
                </label>
                <p className="template-density">{starter.peoplePerPage} {starter.peoplePerPage === 1 ? 'person' : 'people'} per page</p>
                <p>{starter.description}</p>
                <button type="button" aria-label={`Download ${starter.displayName} Word template`} onClick={() => download(starter.id)}>
                  Download Word
                </button>
              </div>
            ))}
        </fieldset>
      ) : (
        <p>
          No starter templates are available for this report, so upload a Word template of your own.
        </p>
      )}

      <label className="file-picker">
        Upload your Word template:{' '}
        <input
          type="file"
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = '';
          }}
        />
      </label>
      {uploadError && <p role="alert">That template could not be read. Select the file again.</p>}
      {templateName && <p className="template-active" role="status">Using {templateName}.</p>}
      <dialog className="template-dialog" ref={dialog} aria-labelledby="template-preview-title">
        <div className="template-dialog-heading">
          <h3 id="template-preview-title">{preview?.displayName} - sample preview</h3>
          <button type="button" onClick={() => dialog.current?.close()}>Close preview</button>
        </div>
        {preview && <TemplatePreview key={preview.id} starter={preview} />}
      </dialog>
    </section>
  );
}

function TemplatePreview({ starter }: { starter: StarterTemplate }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className="template-preview-missing" role="img" aria-label={`${starter.displayName} preview unavailable`}>
      Preview unavailable
    </div>
  ) : (
    <img src={`${import.meta.env.BASE_URL}${starter.previewPath}`}
      alt={`${starter.displayName}: fictional sample, ${starter.peoplePerPage} per page`}
      width="612" height="792" onError={() => setFailed(true)} />
  );
}
