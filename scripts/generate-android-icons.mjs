import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const source=resolve('public/biometric-attendance-icon.svg');
const root=resolve('android/app/src/main/res');
const sizes={'mipmap-mdpi':48,'mipmap-hdpi':72,'mipmap-xhdpi':96,'mipmap-xxhdpi':144,'mipmap-xxxhdpi':192};
for(const [folder,size] of Object.entries(sizes)){
 const dir=resolve(root,folder);await mkdir(dir,{recursive:true});
 const png=await sharp(source).resize(size,size,{fit:'cover'}).png().toBuffer();
 await sharp(png).toFile(resolve(dir,'ic_launcher.png'));
 await sharp(png).toFile(resolve(dir,'ic_launcher_round.png'));
}
console.log('Biometric Attendance Android launcher icons generated.');
