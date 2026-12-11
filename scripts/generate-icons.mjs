import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
await mkdir('resources',{recursive:true});
await sharp('public/manifest-icon.svg').resize(1024,1024,{fit:'contain',background:'#07518b'}).png().toFile('resources/icon.png');
console.log('Generated 1024x1024 Android launcher source icon.');
