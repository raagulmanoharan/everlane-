// Offline asset packaging, run from the repository root with sharp 0.35.5.
// Keep donor art, channel interpretation, alpha and atlas cell layout intact.
// No transcoder or runtime canvas work is required on the device.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const root = 'public/assets';
const compact = process.argv.includes('--compact');
const sources = [
  'asphalt.jpg', 'forest-floor.jpg', 'meadow-turf.jpg', 'road-gravel.jpg', 'rock-face.jpg', 'stone.jpg',
  'mere-county-atlas.png', 'forest-impostors.png', 'forest-impostor-traits.png', 'shrub-standins.png',
  'upland/moss.webp', 'upland/moss-normal.webp', 'crosstown/succession.webp', 'sky/belfast.webp',
  ...['color', 'normal', 'surface'].map(id=>'road-pbr/drive/'+id+'.webp'),
  ...['stone-normal','stone-roughness','wood-color','wood-normal','wood-roughness'].map(id=>'sad-hill/'+id+'.jpg'),
  ...['brick','concrete','metal','plaster','slate'].flatMap(id=>['color','normal','surface'].map(slot=>'architecture-pbr/'+id+'-'+slot+'.jpg')),
  ...[1,2,3].flatMap(id=>['Color','NormalGL','Roughness'].map(slot=>'ez-tree-v2/Bark00'+id+'_1K-JPG_'+slot+'.jpg')),
  ...['ash.png','aspen.png','oak.png','pine.png','dirt_color.jpg','dirt_normal.jpg'].map(name=>'ez-tree-v2/'+name)
].sort();

async function build(){
  const files=[];
  let oldBytes=0,newBytes=0,oldPixels=0,newPixels=0;
  for(const name of sources){
    // The small level is sourced directly from the master. Menu art has
    // its own lifecycle and the directional sky stays at its phone level.
    if(compact && /^(sky\/|mere-county)/.test(name))continue;
    const src=path.join(root,name),output=path.join(root,'phone',compact?'compact':'',name+'.webp');
    const asset=sharp(src);
    const {width,height,hasAlpha}=await asset.metadata();
    // Retain the fine road relief, and power-of-two directional sky.
    const limit=compact?(
      name.startsWith('road-pbr/')?512:
      name.startsWith('forest-impostor')?864:
      name.startsWith('shrub-')?576:
      name.startsWith('crosstown/')?627:
      name.endsWith('.png')?384:256
    ):name.startsWith('road-pbr/')?768:name.startsWith('sky/')?2048:
      name.startsWith('forest-impostor')?1152:name.startsWith('shrub-')?768:
      name.startsWith('mere-county')?1086:name.startsWith('crosstown/')?836:512;
    const [w,h]=[width,height].map(n=>Math.round(n*limit/Math.max(width,height)));
    await fs.mkdir(path.dirname(output),{recursive:true});
    const data=/[Nn]ormal|surface|traits/.test(name);
    const result=await asset.resize(w,h,{fit:'fill'}).webp({
      quality:data?89:80,alphaQuality:100,effort:4,smartSubsample:data,
      // Forest traits use all channels as data. Only sample once.
      lossless:name.includes('impostor-traits')
    }).toFile(output);
    if(hasAlpha && result.channels!==4)throw Error('Lost alpha '+name);
    files.push('/assets/'+name);
    oldBytes+=(await fs.stat(src)).size;newBytes+=result.size;
    oldPixels+=width*height;newPixels+=w*h;
  }
  if(!compact)await fs.writeFile('src/render/phone-textures.json',JSON.stringify(files,null,2)+'\n');
  console.log({files:files.length,oldBytes,newBytes,oldPixels,newPixels});
}
build().catch(e=>{console.error(e);process.exitCode=1});
