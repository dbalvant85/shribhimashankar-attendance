# ESSL Monthly Status Report — Digital Replica Specification

## Objective
Replace the current placeholder/overlay approach with a geometry-based PDF renderer. The renderer must draw the report structure from measured coordinates; it must not paint new text over an existing populated report PDF.

## Authoritative source inspected
- Source file: November 2026.pdf (2 pages).
- PDF page size: 841.68 × 595.44 pt (A4 landscape).
- PDF producer: Microsoft Reporting Services 9.0.
- Fonts observed: Helvetica and Helvetica-Bold.
- Report title: 12 pt bold; date range: 10 pt; company: 10 pt; printed-on: 9 pt; department: 8 pt; table header: 7 pt; employee data: 6.5 pt.
- Page 1 is Madhyamik; page 2 is Prathamik.
- The report contains 30 date columns for November 2026 and summary columns P, A, L, H, HP, WO, WOP.

## Measured anchor positions (PDF points; origin top-left as reported by PyMuPDF)
- Report title bbox: x=310.93..524.27, y=4.76..21.28.
- Date range bbox: x=349.50..485.69, y=31.85..45.59.
- Company label/value begins y≈58.9.
- Department label/value begins y≈104.
- Table header begins y≈121.
- Employee rows are variable-height when names wrap to a second line; row baseline groups in the source are spaced in approximately 18 pt increments, with wrapped names occupying a second line.
- Footer baseline y≈566.09; page number at x≈707.6.

## Rendering rules
1. Create a fresh A4-landscape page for each output page; never use the populated November PDF page as a drawing background.
2. Draw title, date range, company, printed-on, department, date/day headings, summary headings, employee rows, and footer independently from vector/text primitives.
3. Keep source geometry, column x-positions, font sizes, and alignment fixed. Dynamic values may replace only the corresponding content.
4. Employee row capacity: first page max 22; continuation pages max 23. A final page must contain only actual employee rows; do not draw unused employee row boxes or add blank pages.
5. Group employees by exact Company. Never mix companies on a page. Page numbering restarts per company.
6. Keep the summary order exactly: P, A, L, H, HP, WO, WOP. CL and EL daily marks roll up into L.
7. Dates and weekday labels must be generated for the selected month/year, while preserving the source's compact two-line date/day header pattern.
8. Validate page counts: 12→1, 22→1, 23→2, 25→2, 45→2, 68→3.
9. Add regression tests for page dimensions, page counts, row counts, company isolation, summary ordering, and no unused rows on the final page.
10. Render generated PDFs to images in CI and compare against an approved visual reference. Do not mark visual verification complete until the rendered pages have been inspected.

## Known blocker before implementation
The current `src/js/reports.js` is a placeholder and explicitly states that PDF export is not enabled. The README also says the source templates have not yet been wired into the PDF module. The renderer must be implemented rather than patching the old overlay logic.
