interface Props {
  available: boolean;
  stored: boolean;
  onRemember: () => void;
  onClear: () => void;
}

/** Deliberately worded as a convenience, never as saved work (FR-032, FR-034). */
export function Preferences({ available, stored, onRemember, onClear }: Props) {
  if (!available) {
    return (
      <section>
        <h2>9. Remembering your choices</h2>
        <p>
          This browser will not let the app remember anything, so your choices start from the
          defaults each visit. Everything else works exactly the same.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h2>9. Remembering your choices</h2>
      <p>
        The app can remember which formats you pick, whether you want one document or one per
        member, which starter template you used, and which spreadsheet columns you include. That is
        the whole list — no report, template, or produced document is ever kept on this device.
      </p>
      <p>
        These are conveniences, not saved work. They disappear whenever you clear your browser data,
        and losing them costs you nothing but a few clicks.
      </p>
      <p>
        <button type="button" onClick={onRemember}>
          Remember these choices
        </button>{' '}
        <button type="button" onClick={onClear} disabled={!stored}>
          Forget my choices
        </button>
      </p>
      {stored && <p>Saved on this device.</p>}
    </section>
  );
}
