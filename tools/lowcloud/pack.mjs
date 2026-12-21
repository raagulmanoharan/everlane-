// Prepare the Cycles colour, depth and mechanisms for the offline rain render.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {EXRLoader} from 'three/addons/loaders/EXRLoader.js';
import {FloatType} from 'three';
import assert from 'node:assert/strict';
const sharp=createRequire(import.meta.url)('sharp');
const root='artifacts/lowcloud/',path=root+'nightfall.png';
const {width:w,height:h}=await sharp(path).metadata();
const exr=fs.readFileSync(root+'distance0001.exr');
const z=new EXRLoader().setDataType(FloatType).parse(exr.buffer.slice(exr.byteOffset,exr.byteOffset+exr.length));
assert.equal(z.width,w);assert.equal(z.height,h);
const frames=JSON.parse(fs.readFileSync(root+'arms.json'));
assert.equal(frames.length,81);
const file=fs.openSync(root+'exposure.raw','w');
const floats=v=>fs.writeSync(file,new Float32Array(v));
fs.writeSync(file,new Int32Array([w,h,frames[0].triangles.length]));
for(const frame of frames){
 assert.equal(frame.triangles.length,frames[0].triangles.length);
 assert.equal(frame.lips.flat(2).length,52);
 floats(frame.lips.flat(2));floats(frame.triangles.flat());
}
const depths=new Float32Array(w*h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++)depths[y*w+x]=z.data[((h-y-1)*w+x)*4];
fs.writeSync(file,depths);
for(const sigma of [0,1.4,4.2,12,27]) {
 const a=sharp(path).removeAlpha();
 fs.writeSync(file,await (sigma?a.blur(sigma):a).raw().toBuffer());
}
fs.closeSync(file);
console.log('Packed', w, 'x', h, 'with', frames.length, 'wiper positions');
