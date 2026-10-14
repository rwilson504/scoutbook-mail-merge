# Adaptive Award Sizing Contract

1. Inspection returns no award font profile for uploaded templates.
2. Standard built-ins expose candidates `[12, 11, 10, 9, 8]`.
3. Compact ten-up exposes candidates `[9, 8, 7]`.
4. For each member, candidates are measured in descending order against the merged layout.
5. The first candidate with no fixed-height clipping or line overlap is selected.
6. If no candidate fits, the minimum is selected and the existing warning remains.
7. Final combined and per-member DOCX files apply decisions in member order.
8. PDF output is rendered from those same DOCX bytes.
