import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const apk = resolve('android/app/build/outputs/apk/debug/app-debug.apk');
const temp = await mkdtemp(join(tmpdir(), 'ba-apk-icon-check-'));
try {
  const folders = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];
  let verified = 0;
  for (const density of folders) {
    const entry = `res/mipmap-${density}-v4/ic_ba_launcher.png`;
    const bytes = execFileSync('unzip', ['-p', apk, entry]);
    if (!bytes.length) throw new Error(`Missing branded launcher resource: ${entry}`);
    const { data, info } = await sharp(bytes).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let bluePixels = 0;
    for (let i = 0; i < data.length; i += info.channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (b > r * 1.22 && b > g * 0.92 && b > 65) bluePixels++;
    }
    const ratio = bluePixels / (info.width * info.height);
    if (ratio < 0.12) throw new Error(`Launcher asset does not resemble the blue/gold Design 2 artwork: ${entry} (blue pixel ratio ${ratio.toFixed(3)})`);
    verified++;
  }
  const adaptive = execFileSync('unzip', ['-l', apk]).toString();
  if (!adaptive.includes('ic_ba_launcher.xml') || !adaptive.includes('ic_ba_launcher_round.xml')) {
    throw new Error('APK is missing the Design 2 adaptive launcher icon resources.');
  }
  console.log(`Verified Design 2 branded launcher PNGs in APK for all ${verified} Android densities.`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
