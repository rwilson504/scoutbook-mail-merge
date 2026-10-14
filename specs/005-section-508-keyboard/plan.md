# Implementation Plan: Section 508 Keyboard Accessibility

**Branch**: `005-section-508-keyboard` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)

## Summary

Replace the one-tab-stop radio group with one native Select button per template card so keyboard
users can Tab to every template and activate it with Enter or Space. Keep selection state
programmatically exposed, place Select before card-specific Preview and Download controls,
strengthen browser coverage for focus order and dialogs, and maintain the evidence-based Section
508 review.

## Technical Context

**Language/Version**: TypeScript 6, React 19

**Primary Dependencies**: Native HTML controls/dialog, Playwright, Axe Core

**Storage**: Existing preference storage; no schema change

**Testing**: Playwright keyboard tests, Axe WCAG A/AA scans, build and lint

**Target Platform**: Modern desktop browsers; manual follow-up on Windows screen readers and forced colors

**Project Type**: Client-side web application

**Constraints**: Use native buttons rather than nonstandard radio tab behavior; every template must
remain an independent Tab stop; do not claim legal certification from automated checks; generated
DOCX/PDF accessibility remains separate scope

## Constitution Check

- **Privacy - PASS**: all tests use de-identified fixtures and no record values enter reports.
- **Spec-driven development - PASS**: requirements and review scope precede changes.
- **Deterministic core/canonical model - PASS**: UI interaction only.
- **Local-first - PASS**: no runtime network change.
- **Quality gates - PASS**: browser, accessibility, build, lint, and documentation work are planned.

Post-design re-check: **PASS**.

## Project Structure

```text
src/ui/steps/ChooseTemplate.tsx
src/styles.css
tests/e2e/accessibility.spec.ts
tests/e2e/template-gallery.spec.ts
README.md
specs/005-section-508-keyboard/
`-- section-508-review.md
```

External reusable skill:

```text
<agent-plugins-personal>/src/skills/app-section-508-review/SKILL.md
<agent-plugins-personal>/plugins.yml
```

## Complexity Tracking

No constitution violations.
