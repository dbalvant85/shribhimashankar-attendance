# Android platform

This directory is reserved for the Capacitor 7 Android native project.

The Android project is generated from the repository's Capacitor configuration with:

```bash
npm ci
npm run build
npx cap add android
npx cap sync android
```

Application ID: `in.shribhimashankar.biometricattendance`

Do not commit `google-services.json` or signing credentials. Supply Firebase configuration through GitHub Actions secrets when configuring native builds.

The ESSL PDF print renderer and its fixed A4 landscape layout are not to be modified as part of Android platform setup.
