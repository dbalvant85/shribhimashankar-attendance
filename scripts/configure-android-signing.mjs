import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const required = ['ANDROID_KEYSTORE_BASE64', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS'];
for (const key of required) {
  if (!process.env[key]) throw new Error('Missing required GitHub Actions secret: ' + key);
}
const encoded = process.env.ANDROID_KEYSTORE_BASE64.replace(/\s+/g, '');
const keystore = Buffer.from(encoded, 'base64');
if (keystore.length < 100) throw new Error('Decoded Android keystore is unexpectedly small.');
const appDir = resolve('android/app');
const keystorePath = resolve(appDir, 'release-keystore.jks');
await writeFile(keystorePath, keystore, { mode: 0o600 });

execFileSync('keytool', [
  '-list', '-keystore', keystorePath,
  '-storepass', process.env.ANDROID_KEYSTORE_PASSWORD,
  '-alias', process.env.ANDROID_KEY_ALIAS
], { stdio: 'inherit' });

const gradlePath = resolve(appDir, 'build.gradle');
let gradle = await readFile(gradlePath, 'utf8');
if (!gradle.includes('android {')) throw new Error('Could not locate android block in generated app/build.gradle.');
if (gradle.includes('signingConfigs {')) throw new Error('Generated Gradle file already has signingConfigs; refusing unsafe duplicate patch.');

const signing = `
    signingConfigs {
        release {
            storeFile file("release-keystore.jks")
            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ANDROID_KEY_ALIAS")
            keyPassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
        }
    }
`;
gradle = gradle.replace(/android\s*\{/, match => match + signing);

const versionCode = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER || '1') + 1);
if (/versionCode\s+\d+/.test(gradle)) {
  gradle = gradle.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode);
} else if (/defaultConfig\s*\{/.test(gradle)) {
  gradle = gradle.replace(/defaultConfig\s*\{/, match => match + '\\n        versionCode ' + versionCode);
} else {
  throw new Error('Could not locate defaultConfig block to set Android versionCode.');
}
if (!new RegExp('versionCode\\\\s+' + versionCode).test(gradle)) {
  throw new Error('Could not set monotonically increasing Android versionCode.');
}

if (/buildTypes\s*\{/.test(gradle)) {
  gradle = gradle.replace(/buildTypes\s*\{/, match => match + `
        debug {
            signingConfig signingConfigs.release
        }
        release {
            signingConfig signingConfigs.release
        }
`);
} else {
  throw new Error('Could not locate buildTypes block in generated app/build.gradle.');
}
await writeFile(gradlePath, gradle);
console.log('Persistent Android signing configured; keystore and alias validated; versionCode=' + versionCode);
