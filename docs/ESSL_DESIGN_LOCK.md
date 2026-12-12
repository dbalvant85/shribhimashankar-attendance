# ESSL PDF Design Lock

Status: **LOCKED**

The renderer at `src/js/essl-pdf.js` is the approved ESSL Monthly Status Report template implementation.

## Protected surface

Routine feature work must not alter:
- A4 landscape page dimensions
- title, date range, company and two-line school heading
- department and printed-on positions
- table header, day/weekday labels, columns and summary order
- employee row height, text placement and grid geometry
- top/bottom horizontal rules, footer and page-number placement
- continuous document-wide page numbering and company pagination

## Change control

The renderer's Git blob fingerprint is pinned in `src/js/essl-design-lock.json` and enforced by an automated test. A normal application update that changes the renderer will fail CI.

The lock may be changed only after explicit owner approval for a template change. The approval must include:
1. the reason for changing the ESSL template;
2. a side-by-side visual comparison against the approved original ESSL PDF;
3. passing pagination and PDF regression tests;
4. an updated fingerprint and review of this file.

New app features should be implemented in separate modules and must consume the renderer through its existing public API. Do not edit the locked renderer to accommodate unrelated feature work.
