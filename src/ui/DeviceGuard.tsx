/**
 * The workflow needs side-by-side file pickers, a mapping table, and a template review, none of
 * which survive a phone in portrait. Saying so plainly beats a layout the leader cannot finish
 * (FR-027). Which one shows is decided by the stylesheet, so there is no resize listener to drift
 * out of step with the breakpoint.
 */
export function DeviceGuard() {
  return (
    <div className="device-guard">
      <h1>Scouting Report Mail Merge</h1>
      <p>
        This screen is too narrow for the merge workflow, which needs room for your report, your
        template, and the checks in between.
      </p>
      <p>
        Open this page on a laptop, desktop, or tablet and it will work exactly as expected. Nothing
        you do here is stored, so there is nothing to lose by switching devices.
      </p>
    </div>
  );
}
