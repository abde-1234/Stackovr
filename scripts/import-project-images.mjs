// Import the user's supplied project screenshots without generating or altering their content.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
const root=path.resolve(import.meta.dirname,'..');
const require=createRequire(path.join(root,'tools/screenshots/package.json'));
const sharp=require('sharp');
const sourceDirectory=process.argv[2];
if(!sourceDirectory)throw new Error('Pass the folder containing the five supplied PNGs.');
const filenames={juff:['juff-coffee.png','juff-coffee.webp'],embera:['embera.png','embera-qr-menu.webp'],smart:['smart-qr-menu.png','smart-qr-menu.webp'],azuria:['azuria.png','azuria-qr-menu.webp'],crispyo:['crispyo.png','crispyo-menu.webp']};
const projects=JSON.parse(await fs.readFile(path.join(root,'assets/projects.json'),'utf8'));
await fs.mkdir(path.join(root,'public/images/projects'),{recursive:true});
for(const project of projects){
  const [input,output]=filenames[project.id];
  const source=path.join(sourceDirectory,input);
  const destination='public/images/projects/'+output;
  const info=await sharp(source).resize({width:1440,withoutEnlargement:true}).webp({quality:88,effort:6}).toFile(path.join(root,destination));
  project.screenshot=destination;
  project.imageWidth=info.width;
  project.imageHeight=info.height;
  console.log(JSON.stringify({project:project.name,input,output,width:info.width,height:info.height,bytes:info.size}));
}
await fs.writeFile(path.join(root,'assets/projects.json'),JSON.stringify(projects,null,2)+'\n');
