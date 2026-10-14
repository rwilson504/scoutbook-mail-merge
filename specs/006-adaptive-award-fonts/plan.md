# Implementation Plan: Adaptive Award Font Sizes

**Branch**: `006-adaptive-award-fonts` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

## Summary

Mark award-label runs in every built-in DOCX template, increase their authored preferred size, and
select a deterministic per-member size before output. For each member, merge candidate sizes from
largest to smallest and reuse the existing PDF layout engine's fixed-height clipping/overlap result
to choose the largest fitting size. Apply the resulting size array to the final merged DOCX so Word
and the PDF rendered from it share exactly the same decision.

## Technical Context

**Language/Version**: TypeScript 6, React 19

**Primary Dependencies**: easy-template-x, fflate, existing OOXML layout/PDF measurement pipeline

**Storage**: None

**Testing**: Vitest fixture/unit tests and Playwright browser/download tests

**Target Platform**: Modern desktop browsers; generated Microsoft Word DOCX and browser-rendered PDF

**Project Type**: Client-side web application with pure transformation core and adapter-owned document I/O

**Performance Goals**: Size selection completes before existing warning/output stages without network I/O

**Constraints**: Deterministic output; no PII in warnings; standard sizes 12-8 pt and Compact 9-7 pt;
custom templates unchanged; fixed card/page geometry unchanged

**Scale/Scope**: Five built-in templates and per-member decisions for the selected report

## Constitution Check

- **Privacy & PII - PASS**: decisions are in-memory; warnings retain source-row identifiers only.
- **Spec-driven development - PASS**: FR-001 through FR-011 define the behavior first.
- **Deterministic transformations - PASS**: finite ordered candidates and existing deterministic
  font metrics produce one repeatable answer.
- **Canonical model - PASS**: sizing consumes MemberRecord without changing it.
- **Local-first - PASS**: no network service or remote font measurement.
- **Quality gates - PASS**: fixture, browser, build, lint, and generated-output checks are planned.

Post-design re-check: **PASS**.

## Project Structure

```text
src/
├── adapters/
│   ├── docx/
│   │   ├── adaptive-award-fonts.ts
│   │   ├── inspect-template.ts
│   │   └── merge-docx.ts
│   └── pdf/docx-to-pdf.ts
├── templates/
│   ├── index.ts
│   └── purchase-order-award-card.ts
└── ui/produce.ts

tests/
├── fixtures/starter-template.test.ts
└── e2e/template-gallery.spec.ts
```

**Structure Decision**: Keep candidate selection in the DOCX adapter layer because it coordinates
OOXML mutation and the existing PDF measurement adapter. The pure core remains document-I/O-free.

## Complexity Tracking

No constitution violations.
