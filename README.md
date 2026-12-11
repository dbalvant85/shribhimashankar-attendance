# Biometric Attendance

Single-codebase attendance management app for PWA and Android (Capacitor).

## Repository foundation
- App identity: **Biometric Attendance**.
- PWA shell, responsive CSS, install prompt and offline service worker.
- Employee Excel import validates the exact five approved columns: `Sl`, `Employee Code`, `Employee Name`, `Department`, `Company`.
- Daily attendance entry does not silently convert missing entries to absent.
- Weekly off, public holiday and CL/EL setup modules.
- Company-wise pagination rule: first page up to 22 employee rows, continuation pages up to 23; companies never mix.
- GitHub Actions workflow configured for Node tests, PWA build and Android debug APK artifact.

## Locked ESSL requirements
The original ESSL Monthly Status Report (Basic Report) must remain A4 landscape and must not be redesigned. The supplied report template PDFs still need to be added to this repository and wired into the PDF generation module. PDF export is not enabled in this foundation commit.

## Build
GitHub Actions uses Node 22, runs `npm test`, builds the PWA and attempts a Capacitor Android debug build. Successful artifacts are uploaded to the workflow run.

## Not yet production-ready
- ESSL PDF templates, pixel-level output comparison and PDF export.
- Google sign-in, Drive OAuth and automatic backup/retry queue.
- Final user-confirmed behavior for blank attendance on “Confirm & Continue”.
- Physical Android testing and release signing.

This repository is a development foundation, not a finished attendance product.