import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const source=resolve('public/biometric-attendance-icon.svg');
const root=resolve('android/app/src/main/res');
const sizes={'mipmap-mdpi':48,'mipmap-hdpi':72,'mipmap-xhdpi':96,'mipmap-xxhdpi':144,'mipmap-xxxhdpi':192};
const foregroundSizes={'mipmap-mdpi':108,'mipmap-hdpi':162,'mipmap-xhdpi':216,'mipmap-xxhdpi':324,'mipmap-xxxhdpi':432};
for(const [folder,size] of Object.entries(sizes)){
 const dir=resolve(root,folder);await mkdir(dir,{recursive:true});
 const png=await sharp(source).resize(size,size,{fit:'cover'}).png().toBuffer();
 await sharp(png).toFile(resolve(dir,'ic_launcher.png'));
 await sharp(png).toFile(resolve(dir,'ic_launcher_round.png'));
 const fg=await sharp(source).resize(Math.round(foregroundSizes[folder]*0.72),Math.round(foregroundSizes[folder]*0.72),{fit:'contain'}).extend({top:Math.round(foregroundSizes[folder]*0.14),bottom:Math.round(foregroundSizes[folder]*0.14),left:Math.round(foregroundSizes[folder]*0.14),right:Math.round(foregroundSizes[folder]*0.14),background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
 await sharp(fg).toFile(resolve(dir,'ic_launcher_foreground.png'));
}
const anydpi=resolve(root,'mipmap-anydpi-v26');await mkdir(anydpi,{recursive:true});
const adaptive='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\\n';
await (await import('node:fs/promises')).writeFile(resolve(anydpi,'ic_launcher.xml'),adaptive);
await (await import('node:fs/promises')).writeFile(resolve(anydpi,'ic_launcher_round.xml'),adaptive);
const values=resolve(root,'values');await mkdir(values,{recursive:true});
await (await import('node:fs/promises')).writeFile(resolve(values,'ic_launcher_background.xml'),'<resources><color name="ic_launcher_background">#06265B</color></resources>\\n');
console.log('Biometric Attendance Android launcher icons generated.');
