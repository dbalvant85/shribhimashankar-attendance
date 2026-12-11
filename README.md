# Biometric Attendance

A single-codebase attendance management application targeting both Progressive Web App (PWA) and Android.

## Project status

Repository connected and initialized. Application implementation and cloud build configuration are the next steps.

## Core requirements

- Employee master and company-wise attendance management.
- Weekly off, public holiday, and CL/EL leave setup.
- Daily attendance entry with validation before finalization.
- Monthly attendance reports exported as PDF.
- Preserve the original ESSL Monthly Status Report (Basic Report) layout and A4 landscape geometry.
- Company-wise pagination: first page up to 22 employee rows, continuation pages up to 23; omit unused employee rows on the final page.
- Bulk employee import with columns: Sl, Employee Code, Employee Name, Department, Company.
- PWA and Android APK built from one shared codebase using GitHub Actions.
- Google sign-in and automatic cloud backup are planned; not yet implemented.

## Attendance codes

P, A, L, H, HP, WO, WOP. CL and EL are entered as daily leave codes and summarized as L. Public holidays are H. Weekly offs are WO.

## Important validation rule

Unmarked eligible attendance must be shown for review before finalization. It must never be silently converted to absent.

## Build status

No APK or production PWA build has been verified yet.
