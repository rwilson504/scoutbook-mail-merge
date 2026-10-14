# Research: Adaptive Award Font Sizes

## Decision 1: Measure rendered content, not award count

- **Decision**: Trial the finite candidate sizes with each member's actual merged labels and the
  existing layout engine.
- **Rationale**: Long labels wrap differently from short labels, so count alone cannot prove fit.
- **Alternatives considered**: Count thresholds were rejected because equal counts can require
  different vertical space.

## Decision 2: Mark only built-in award runs

- **Decision**: Add a private character-style marker to award-label runs in generated starter OOXML.
  Inspection recognizes the marker and exposes the finite size profile.
- **Rationale**: It identifies exactly the text that may change while leaving names, den labels,
  headings, prose, and uploaded templates untouched.
- **Alternatives considered**: Matching text after merge was rejected as ambiguous; applying sizing
  to all runs in an award cell could alter the heading.

## Decision 3: Produce one sizing decision for Word and PDF

- **Decision**: Determine per-member sizes first, write them into the final DOCX, and render PDF from
  that DOCX.
- **Rationale**: Both formats then consume identical OOXML rather than independently approximating fit.
- **Alternatives considered**: PDF-only shrinking would leave Word inconsistent; Word auto-fit is not
  deterministic across consumers and would not inform the browser PDF renderer.

## Decision 4: Preserve warnings below the readability floor

- **Decision**: If no candidate fits, use the profile's minimum and retain the existing clipped or
  overlap warning.
- **Rationale**: The app must not silently hide content or produce unreadably small awards.
- **Alternatives considered**: Continuing below 8/7 pt contradicts the clarified minimums.
