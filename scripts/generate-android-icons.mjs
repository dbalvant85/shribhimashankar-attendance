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

for (const [folder, size] of Object.entries(sizes)) {
  const dir = resolve(root, folder);
  await mkdir(dir, { recursive: true });
  const icon = await sharp(source).resize(size, size, { fit: 'cover' }).png().toBuffer();
  await writeFile(resolve(dir, 'ic_launcher.png'), icon);
  await writeFile(resolve(dir, 'ic_launcher_round.png'), icon);

  // Android adaptive foreground is a transparent layer; keep artwork inside the 72% safe zone.
  const foregroundSize = Math.round(size * 2.25);
  const innerSize = Math.round(foregroundSize * 0.72);
  const padding = Math.round((foregroundSize - innerSize) / 2);
  const foreground = await sharp(foregroundSource)
    .resize(innerSize, innerSize, { fit: 'contain' })
    .extend({ top: padding, bottom: padding, left: padding, right: padding,
      background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png().toBuffer();
  await writeFile(resolve(dir, 'ic_launcher_foreground.png'), foreground);
}

// Explicitly pin both launcher attributes in the generated Android manifest.
const manifestPath = resolve('android/app/src/main/AndroidManifest.xml');
let manifest = await readFile(manifestPath, 'utf8');
if (!manifest.includes('<application')) throw new Error('Android application manifest is missing.');
manifest = manifest.replace(/<application\b([^>]*)>/, (tag, attrs) => {
  const next = attrs.replace(/\sandroid:icon="[^"]*"/g, '').replace(/\sandroid:roundIcon="[^"]*"/g, '');
  return '<application' + next + ' android:icon="@mipmap/ic_launcher" android:roundIcon="@mipmap/ic_launcher_round">';
});
if (!manifest.includes('android:icon="@mipmap/ic_launcher"') || !manifest.includes('android:roundIcon="@mipmap/ic_launcher_round"')) {
  throw new Error('Branded launcher icon assignment failed in AndroidManifest.xml');
}
await writeFile(manifestPath, manifest);

const anydpi = resolve(root, 'mipmap-anydpi-v26');
await mkdir(anydpi, { recursive: true });
const adaptive = '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n';
await writeFile(resolve(anydpi, 'ic_launcher.xml'), adaptive);
await writeFile(resolve(anydpi, 'ic_launcher_round.xml'), adaptive);
const values = resolve(root, 'values');
await mkdir(values, { recursive: true });
await writeFile(resolve(values, 'ic_launcher_background.xml'),
  '<resources><color name="ic_launcher_background">#08264B</color></resources>\n');
for (const folder of Object.keys(sizes)) {
  for (const file of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
    const meta = await sharp(resolve(root, folder, file)).metadata();
    if (!meta.width || !meta.height) throw new Error('Invalid launcher asset: ' + folder + '/' + file);
  }
}
console.log('Verified premium BA launcher icons generated and explicitly assigned in AndroidManifest.xml.');
