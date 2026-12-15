# Approved Feature Freeze — Biometric Attendance

This branch treats the following confirmed behaviour as locked. New UI work must not alter these contracts without an explicit user-approved change.

## Locked core behaviour
- ESSL Monthly Status Report (Basic Report): A4 landscape, original geometry, fonts, spacing, table/grid, field positions and pagination remain unchanged. Page 1 capacity is 22 employee rows; continuation pages are 23 rows. Company-wise grouping must remain intact.
- Attendance: P/A, HP/WOP, automatic H/WO, CL/EL mapping and existing validation/reconciliation behaviour must remain unchanged.
- Google Drive backup/restore: restore-first sign-in and existing cloud backup flow must remain intact.
- Employee data: existing records and import compatibility must be preserved.

## Change boundaries for this update
- Allowed: add Designation filter to Public Holiday Setup; replace calendar date controls with DD/MM/YYYY segmented selectors; add visual border/depth styling to Public Holiday form.
- Not allowed: changing ESSL PDF drawing/generation code, attendance status rules, backup schema, employee identifiers, or saved date storage format.
- Segmented date selectors must continue storing ISO YYYY-MM-DD internally to preserve compatibility with existing records and report generation.

## Release gate
Run npm test, npm run build, and Android APK build. Verify Public Holiday designation filtering, date edit/reset/save, HP/WOP date save, and compare ESSL report output against the locked reference before release.
