// Fit a cosine-convolved order-two spherical harmonic sky in linear radiance.
// Same panorama and handedness as Three's equirectDirection, before scene yaw.
import {readFileSync,writeFileSync} from 'node:fs';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType} from 'three';

const file=readFileSync(new URL('../../public/assets/road-pbr/overcast.hdr',import.meta.url));
const {width,height,data}=new HDRLoader().setDataType(FloatType).parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
const terms=Array.from({length:9},()=>[0,0,0]);
let weight=0;
for(let row=0;row<height;row++){
 const elevation=(.5-(row+.5)/height)*Math.PI;
 const y=Math.sin(elevation),r=Math.cos(elevation);
 for(let col=0;col<width;col++){
  const phi=((col+.5)/width-.5)*2*Math.PI;
  const x=r*Math.cos(phi),z=r*Math.sin(phi);
  // Real SH basis times its projection scale and Lambert kernel / pi.
  const basis=[1,2*x,2*y,2*z,3.75*x*y,3.75*y*z,3.75*x*z,.9375*(x*x-z*z),.3125*(3*y*y-1)];
  const pixel=(row*width+col)*4;
  for(let k=0;k<9;k++)for(let c=0;c<3;c++)terms[k][c]+=basis[k]*data[pixel+c]*r;
  weight+=r;
 }
}
const result=terms.map(v=>v.map(x=>Number((x/weight).toFixed(7))));
writeFileSync(new URL('../../src/render/sky-irradiance.json',import.meta.url),JSON.stringify(result,null,1)+'\n');
