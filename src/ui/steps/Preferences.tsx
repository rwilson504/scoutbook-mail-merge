interface Props {
  available: boolean;
  stored: boolean;
  onClear: () => void;
}

/**
 * The convenience framing lives in the notice at the top of the page (FR-028a, FR-032); this
 * section only says what is kept and offers the way to clear it (FR-033).
 */
export function Preferences({ available, stored, onClear }: Props) {
  if (!available) {
    return (
      <section>
        <h2>Remembering your choices</h2>
        <p>
          This browser will not let the app remember anything, so your choices start from the
          defaults each visit. Everything else works exactly the same.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h2>Remembering your choices</h2>
      <p>
        The app remembers which formats you pick, whether you want one document or one per member,
        which starter template you used, and which spreadsheet columns you include. That is the
        whole list — no report, template, or produced document is ever kept on this device.
      </p>
      <p>
        <button type="button" onClick={onClear} disabled={!stored}>
          Forget my choices
        </button>
      </p>
    </section>
  );
}
