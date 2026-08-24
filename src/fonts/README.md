# Fonts

PDF output re-draws the merged document, so it needs the same character widths Word used or every
line would break somewhere else. See [R13](../../specs/001-roster-mail-merge/research.md#r13-fonts).

Only Calibri is shipped here. Arial, Times New Roman, and Courier New were each drawn to be
metric-compatible with Helvetica, Times, and Courier, which pdf-lib carries as standard-14 fonts at
no download cost, so there is nothing to vendor for them.

## Carlito

Metric-compatible with Calibri. Copyright (c) 2010-2013 by tyPoland Lukasz Dziedzic, with Reserved
Font Name "Carlito". Licensed under the SIL Open Font License, Version 1.1 — the full text is in
[Carlito-OFL.txt](./Carlito-OFL.txt).

Files are the unmodified releases from
[google/fonts](https://github.com/google/fonts/tree/main/ofl/carlito):

| File | Style |
|---|---|
| `Carlito-Regular.ttf` | regular |
| `Carlito-Bold.ttf` | bold |
| `Carlito-Italic.ttf` | italic |
| `Carlito-BoldItalic.ttf` | bold italic |

They are served as separate assets from the app's own origin rather than bundled into the main
script, and only the styles a template actually uses are fetched.
