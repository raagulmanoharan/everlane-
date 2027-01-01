import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function lensMap(){
  const width=128,height=48,data=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=(i+.5)/width,y=(j+.5)/height;
    const rim=Math.min(x,1-x,y*.38,(1-y)*.38,Math.abs(x-.5)*2);
    const bulb=Math.exp(-(((x%0.5)-.25)**2*85+(y-.5)**2*12));
    const flute=.72+.28*THREE.MathUtils.smoothstep(Math.abs(j%12-6),0,3);
    const prism=(.88+.06*Math.sin(j*1.4)+.06*Math.cos(i*1.27))*flute;
    const red=(.066+bulb*.934)*prism*THREE.MathUtils.smoothstep(rim,.025,.063);
    data.set([red*255,red*(4+bulb*15),red*(1+bulb*4),255],(j*width+i)*4);
  }
  const map=new THREE.DataTexture(data,width,height);
  map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  return map;
}
export function fitLenses(cabin){
  const pair=(name,material,x,w,h)=>{
    // The cluster leans out towards the top and tapers back at the wing.
    // Keep the emitters ~3 mm above the donor lens, including at its edges.
    const halves=[-x,x].map(cx=>{
      const face=new THREE.PlaneGeometry(w,h).translate(cx,.736,0);
      const p=face.attributes.position;
      for(let i=0;i<p.count;i++)p.setZ(i,2.4038+.06*(p.getY(i)-.736)-.018*(Math.abs(p.getX(i))-.64));
      face.computeVertexNormals();
      return face;
    });
    const lens=new THREE.Mesh(mergeGeometries(halves),material);
    lens.name=name;cabin.add(lens);
    halves.forEach(g=>g.dispose());
  };
  return pair;
}
export function registrationMap(){
  // Fit the plate to the recess above the bumper, preserving the source trim.
  const plate=document.createElement('canvas');
  plate.width=384;plate.height=132;
  const ctx=plate.getContext('2d');
  ctx.fillStyle='#514d41';ctx.fillRect(0,0,384,132);
  ctx.fillStyle='#c6b99a';ctx.fillRect(6,6,372,120);
  ctx.fillStyle='#26302b';ctx.textAlign='center';
  ctx.font='bold 20px sans-serif';ctx.fillText('M E R E   C O U N T Y',192,31);
  ctx.font='bold 80px monospace';ctx.fillText('EW 417',192,105);
  for(const x of [23,361])for(const y of [22,110]){
    ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
  }
  const registration=new THREE.CanvasTexture(plate);
  registration.colorSpace=THREE.SRGBColorSpace;registration.anisotropy=4;
  return registration;
}
