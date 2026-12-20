// Offline mip for the Greywater pilot. Uses the same sharp toolchain and
// original CC0 sources as package-road-material.cjs. No runtime conversion.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp');
const root='public/assets/road-pbr';
const out=process.argv[2]||path.join(root,'drive');
async function generate(){
 fs.mkdirSync(out,{recursive:true});
 for(const name of ['color','normal','surface']){
  const dest=path.join(out,name+'.webp');
  const source=sharp(path.join(root,name+'.webp'));
  let image;
  if(name==='color')image=source.gamma().resize(1024).webp({quality:85,effort:6});
  else{
   // Linear maps. Never send tangent vectors or independent height and
   // roughness through a subsampled colour encoder. Renormalise the mip.
   const data=await source.removeAlpha().resize(1024,1024,{kernel:'linear'}).raw().toBuffer();
   const quantize=(value,step)=>Math.max(0,Math.min(255,Math.round(value/step)*step));
   for(let i=0;i<data.length;i+=3){
    if(name==='normal'){
     const x=data[i]-127.5,y=data[i+1]-127.5,z=data[i+2]-127.5;
     const scale=127.5/Math.max(1,Math.hypot(x,y,z));
     data[i]=quantize(127.5+x*scale,4);
     data[i+1]=quantize(127.5+y*scale,4);
     data[i+2]=quantize(127.5+z*scale,4);
    }else{
     data[i]=quantize(data[i],2);
     data[i+1]=quantize(data[i+1],2);
    }
   }
   image=sharp(data,{raw:{width:1024,height:1024,channels:3}}).webp({lossless:true,effort:6});
  }
  console.log(name,(await image.toFile(dest)).size);
 }
}
generate().catch(e=>{console.error(e);process.exitCode=1;});
