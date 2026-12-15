import sharp from 'sharp';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source = resolve('public/manifest-icon.svg');
const foregroundSource = resolve('public/manifest-icon-foreground.svg');
const root = resolve('android/app/src/main/res');
const sizes = {
  'mipmap-mdpi': 48,
  'mipmap-hdpi': 72,
  'mipmap-xhdpi': 96,
  'mipmap-xxhdpi': 144,
  'mipmap-xxxhdpi': 192
};

// Private resource names prevent collisions with Capacitor's default launcher assets.
for (const [folder, size] of Object.entries(sizes)) {
  const dir = resolve(root, folder);
  await mkdir(dir, { recursive: true });
  const icon = await sharp(source).resize(size, size, { fit: 'cover' }).png().toBuffer();
  await writeFile(resolve(dir, 'ic_ba_launcher.png'), icon);
  await writeFile(resolve(dir, 'ic_ba_launcher_round.png'), icon);

  const foregroundSize = Math.round(size * 2.25);
  const innerSize = Math.round(foregroundSize * 0.72);
  const padding = Math.round((foregroundSize - innerSize) / 2);
  const foreground = await sharp(foregroundSource)
    .resize(innerSize, innerSize, { fit: 'contain' })
    .extend({ top: padding, bottom: padding, left: padding, right: padding,
      background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
  await writeFile(resolve(dir, 'ic_ba_launcher_foreground.png'), foreground);
}

const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
let manifest = await readFile(manifestPath, 'utf8');
const appStart = manifest.indexOf('<application');
const appEnd = manifest.indexOf('>', appStart);
if (appStart < 0 || appEnd < 0) throw new Error('Android application manifest is missing.');
let openingTag = manifest.slice(appStart, appEnd);
openingTag = openingTag.replace(/ android:icon="[^"]*"/g, '').replace(/ android:roundIcon="[^"]*"/g, '');
openingTag += ' android:icon="@mipmap/ic_ba_launcher" android:roundIcon="@mipmap/ic_ba_launcher_round"';
manifest = manifest.slice(0, appStart) + openingTag + manifest.slice(appEnd);
if (!manifest.includes('android:icon="@mipmap/ic_ba_launcher"') ||
    !manifest.includes('android:roundIcon="@mipmap/ic_ba_launcher_round"')) {
  throw new Error('Design 2 launcher icon assignment failed in AndroidManifest.xml');
}
await writeFile(manifestPath, manifest);

const anydpi = resolve(root, 'mipmap-anydpi-v26');
await mkdir(anydpi, { recursive: true });
const adaptive = `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_ba_launcher_background"/><foreground android:drawable="@mipmap/ic_ba_launcher_foreground"/></adaptive-icon>\n`;
await writeFile(resolve(anydpi, 'ic_ba_launcher.xml'), adaptive);
await writeFile(resolve(anydpi, 'ic_ba_launcher_round.xml'), adaptive);
const values = resolve(root, 'values');
await mkdir(values, { recursive: true });
await writeFile(resolve(values, 'ic_ba_launcher_background.xml'),
  '<resources><color name="ic_ba_launcher_background">#08264B</color></resources>\n');

for (const folder of Object.keys(sizes)) {
  for (const file of ['ic_ba_launcher.png', 'ic_ba_launcher_round.png', 'ic_ba_launcher_foreground.png']) {
    const meta = await sharp(resolve(root, folder, file)).metadata();
    if (!meta.width || !meta.height) throw new Error('Invalid Design 2 asset: ' + folder + '/' + file);
  }
}
console.log('Design 2 generated under unique ic_ba_launcher resource names and assigned in AndroidManifest.xml.');
