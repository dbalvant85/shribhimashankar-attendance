import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const source=resolve('public/biometric-attendance-icon.svg');
const root=resolve('android/app/src/main/res');
const sizes={'mipmap-mdpi':48,'mipmap-hdpi':72,'mipmap-xhdpi':96,'mipmap-xxhdpi':144,'mipmap-xxxhdpi':192};
for(const [folder,size] of Object.entries(sizes)){
 const dir=resolve(root,folder);await mkdir(dir,{recursive:true});
 const png=await sharp(source).resize(size,size,{fit:'cover'}).png().toBuffer();
 await writeFile(resolve(dir,'ic_launcher.png'),png);
 await writeFile(resolve(dir,'ic_launcher_round.png'),png);
 const fgSize=size*2.25,inner=Math.round(fgSize*.72),pad=Math.round((fgSize-inner)/2);
 const fg=await sharp(source).resize(inner,inner,{fit:'contain'}).extend({top:pad,bottom:pad,left:pad,right:pad,background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer();
 await writeFile(resolve(dir,'ic_launcher_foreground.png'),fg);
}
const anydpi=resolve(root,'mipmap-anydpi-v26');await mkdir(anydpi,{recursive:true});
const adaptive='<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@color/ic_launcher_background"/><foreground android:drawable="@mipmap/ic_launcher_foreground"/></adaptive-icon>\n';
await writeFile(resolve(anydpi,'ic_launcher.xml'),adaptive);
await writeFile(resolve(anydpi,'ic_launcher_round.xml'),adaptive);
const values=resolve(root,'values');await mkdir(values,{recursive:true});
await writeFile(resolve(values,'ic_launcher_background.xml'),'<resources><color name="ic_launcher_background">#06265B</color></resources>\n');
console.log('Biometric Attendance launcher icons generated for all Android densities and adaptive icons.');
