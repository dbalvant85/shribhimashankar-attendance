# Biometric Attendance — Premium 3D Module Icon Art Direction

## Purpose

Upgrade the **module illustrations/icons only** to the premium, polished 3D illustrated style shown in the user's latest Home Dashboard reference screenshot. The screenshot is an icon-art reference, not permission to redesign the application UI.

## Non-negotiable scope lock

**Change only the artwork used for the ten Home Dashboard module icons. Do not redesign or alter any other part of the app.**

Preserve exactly:
- Existing Home Dashboard structure, 2-column grid, card order, card dimensions, spacing, corner radii and responsive behaviour.
- Existing card background colours/gradients, borders, shadows, typography, text colours, labels, subtitles and text positions.
- Existing header, BA brand mark, school name, navigation, footer and page backgrounds.
- All other screens, controls, dropdowns, confirmation dialogs, forms, tables, filters and interactions.
- All attendance, employee, weekly-off, holiday, leave, report, archive, backup, restore and settings logic.
- Existing routes, storage formats, database schema, Firebase/Google sign-in and Drive backup behaviour.
- The original ESSL Monthly Status Report (Basic Report) PDF template and its exact A4 landscape geometry, pagination, print output and field placement. **Never modify the ESSL print layout.**

Do not replace the dashboard cards with images, do not change card structure, and do not introduce new navigation or features. Do not use a full-card background image. The illustration must fit inside the existing icon area.

## Visual direction

Create a consistent family of custom, premium 3D illustrated icons inspired by the reference screenshot:
- High-quality, polished 3D object illustrations with clear silhouettes and instantly understandable meaning.
- Tactile dimensional forms, rounded bevels, subtle metallic/glass highlights and carefully controlled glossy reflections.
- Soft studio lighting, gentle ambient occlusion and a restrained soft shadow to lift the objects from the card.
- Refined, tasteful colour accents that harmonize with each card's **existing** colour; do not change the card's colour.
- Clean, professional, school-administration/business software aesthetic. Premium and lively, but not childish, cartoonish, noisy or excessively sparkly.
- Strong contrast and legibility at small mobile sizes. Avoid tiny decorative details, clutter, text inside illustrations, excessive glow and over-saturated neon.
- Consistent visual scale, perspective, lighting direction, finish, edge quality and level of detail across all ten icons.
- Keep every illustration within the current icon container and preserve its existing size, alignment and placement. No overlap with card labels or subtitles.
- Use appropriate vector or locally bundled raster assets; optimize for Android/PWA performance and sharp rendering on high-density displays. Avoid remote runtime image dependencies.

## Required icon concepts

1. **Employee Master:** a small group of staff/person silhouettes with an employee record/fingerprint card and a subtle spreadsheet cue. Do not imply biometric scanning hardware integration; this is a staff directory and Excel bulk-upload module.
2. **Daily Attendance:** a calendar with a clear checkmark and a small attendance-record cue.
3. **HP / WOP Entry:** a distinct special-attendance symbol paired with a clear attendance/status cue. Do not confuse it with weekly-off setup.
4. **Weekly Off Setup:** a weekly calendar with a rest-day/weekly-off cue. Avoid a generic daily attendance checkmark.
5. **Public Holiday (H):** a holiday umbrella with a calendar/holiday marker.
6. **Leave Entry:** a leave document/form with a pen and a clear leave-record cue.
7. **Monthly Reports:** a monthly calendar with a neatly integrated PDF/report sheet.
8. **Reports Archive:** organized report folders/documents with a storage/archive cue.
9. **Google Backup:** a cloud with clear upload/download or synchronization arrows. Do not use Google's official multicolour G logo unless already licensed/used by the project.
10. **Settings:** refined mechanical gears with a small control/sliders cue.

## Implementation requirements

1. First inspect the current dashboard component, existing icon assets, CSS/classes and build setup. Reuse the existing icon slots and component structure.
2. Replace only the ten module icon assets/references. Keep module IDs, labels, card markup, click handlers, routes and data bindings unchanged.
3. Do not use emoji, generic placeholder glyphs or unrelated stock illustrations.
4. If icons are generated as SVG, ensure valid, self-contained SVGs with no external references, accessible labels where appropriate, and consistent viewBox/canvas dimensions. If raster assets are used, bundle optimized local assets at suitable resolution.
5. Check that icons remain crisp, correctly centred, proportionate and unclipped on narrow Android screens and larger screens.
6. Check that icon art does not cover, shift or reduce the visibility of the existing card title/subtitle.
7. Do not alter any non-dashboard page as part of this task.

## Acceptance checklist

- [ ] Exactly ten dashboard module icons receive the new consistent 3D illustration treatment.
- [ ] Each illustration clearly matches its module's function.
- [ ] Existing card colours, grid, sizing, spacing, text, header and footer are visually unchanged.
- [ ] No label overlap, clipping, horizontal overflow or layout shift on mobile.
- [ ] All ten cards still open the same screens and preserve existing behaviour.
- [ ] No changes to attendance data, employee data, scheduling rules, reports, backups or restore.
- [ ] ESSL original PDF template, page geometry, pagination and print output are untouched.
- [ ] Run the existing PWA and Android build/test checks; report results and provide the APK artifact only if the build succeeds.

## Final instruction

Treat this as a **strict icon-art replacement task**, not a UI redesign. If an icon cannot be replaced without changing the existing card layout or behaviour, stop and report the blocker instead of making a wider design change.
