# Free Google Apps Script Backup Backend

Single-administrator backend for **dbalvant85@gmail.com**. No Firebase Blaze, Cloud Functions, Cloud Run, paid server, or Drive refresh token in the app.

## Deploy once
1. Sign in at https://script.google.com/ as **dbalvant85@gmail.com** and create a project named **Biometric Attendance Backup**.
2. Copy `Code.gs` from this folder into the editor.
3. In Project Settings enable the `appsscript.json` manifest and paste the manifest from this folder.
4. Save, select `setupBackend`, click Run, and approve Drive, external request, and trigger permissions.
5. Deploy → New deployment → Web app. Set **Execute as: Me** and **Who has access: Anyone**, then Deploy.
6. Copy the Web App URL ending in `/exec`. Keep the backup folder private.

## API contract
POST a form field named `payload` containing JSON:
```json
{"action":"backup","idToken":"<fresh Firebase ID token>","nonce":"<request id>","data":{"app":"Biometric Attendance","schema":1,"records":{"employees":[],"daily":{},"weeklyOff":[],"holidays":[],"leaves":[],"special":[]}}}
```
Actions: `backup`, `restore`, `status`. The HTML response posts the result to the parent frame via `postMessage` to avoid relying on cross-origin fetch response headers.

## Operational notes
- The server validates every Firebase ID token through Firebase Identity Toolkit and allows only the verified administrator email.
- Apps Script executes as its owner; Drive access uses the owner's Google authorization. No Drive OAuth refresh token is stored in the app.
- The daily 2 AM trigger snapshots the latest data received from the app. It cannot capture phone changes that were never synced; app integration must sync on data changes and app launch/resume and display last successful backup.
- Apps Script quotas apply; quota exhaustion pauses runs until reset. Backups consume the owner's Drive storage.
- This is a single-admin design. Changing the admin requires changing the allowlist and redeploying.
- Firebase API key is a client identifier, not an authorization secret. Server-side ID-token validation is mandatory.
