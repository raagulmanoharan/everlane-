// Offline packaging only. Source bytes are verified before any conversion.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),sharp=require('sharp');
const input=process.argv[2]||'/tmp/everwild-realism',output='public/assets/road-pbr';
(async()=>{
 fs.mkdirSync(output,{recursive:true});
 const sources=JSON.parse(fs.readFileSync(path.join(input,'sources.json')));
 for(const source of sources){const bytes=fs.readFileSync(path.join(input,source.name));if(crypto.createHash('sha256').update(bytes).digest('hex')!==source.sha256)throw Error('Source mismatch: '+source.name);}
 await sharp(path.join(input,'asphalt-color.jpg')).webp({quality:88,effort:6}).toFile(path.join(output,'color.webp'));
 // Near-lossless encoding bounds channel error, with no colour adjustment.
 await sharp(path.join(input,'asphalt-normal.jpg')).webp({nearLossless:true,quality:80,effort:6}).toFile(path.join(output,'normal.webp'));
 const height=await sharp(path.join(input,'asphalt-height.png')).removeAlpha().toColourspace('b-w').raw().toBuffer();
 const rough=await sharp(path.join(input,'asphalt-rough.jpg')).removeAlpha().toColourspace('b-w').raw().toBuffer();
 if(height.length!==2048*2048||rough.length!==height.length)throw Error('Unexpected source dimensions');
 const packed=Buffer.alloc(height.length*3);for(let i=0;i<height.length;i++){packed[i*3]=height[i];packed[i*3+1]=rough[i];packed[i*3+2]=0;}
 await sharp(packed,{raw:{width:2048,height:2048,channels:3}}).webp({nearLossless:true,quality:80,effort:6}).toFile(path.join(output,'surface.webp'));
 fs.copyFileSync(path.join(input,'overcast.hdr'),path.join(output,'overcast.hdr'));
 const files=['color.webp','normal.webp','surface.webp','overcast.hdr'].map(file=>{const bytes=fs.readFileSync(path.join(output,file));return {file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')};});
 const manifest={license:'CC0-1.0',licenseUrl:'https://polyhaven.com/license',material:{name:'Asphalt 02',author:'Rob Tuytel',url:'https://polyhaven.com/a/asphalt_02',sizeMetres:[3,3],resolution:[2048,2048]},environment:{name:'Kloofendal Overcast',author:'Greg Zaal',url:'https://polyhaven.com/a/kloofendal_overcast',resolution:[1024,512]},channels:{color:'sRGB albedo',normal:'linear OpenGL tangent normal',surface:'linear R=height, G=roughness, B=unused'},sources,files};
 manifest.encoding={color:'WebP quality 88',normal:'WebP near-lossless quality 80, original OpenGL vectors',surface:'WebP near-lossless quality 80, source 16-bit height reduced to linear 8-bit',hdr:'original verified Radiance HDR bytes'};
 fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');console.log(JSON.stringify(files));
})().catch(e=>{console.error(e);process.exitCode=1;});
