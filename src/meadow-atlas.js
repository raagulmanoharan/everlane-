import * as THREE from 'three';

// Four overlapping clump variants from the admitted EZ Tree grass photograph.
// Keep the source's folded blades and seed heads rather than drawing a uniform
// lattice of thin lines. One atlas is shared by every streamed chunk.
export function createMeadowAtlas(source){
 if(!source)throw new Error('Meadow atlas requires the admitted grass image');
 const cell=512,canvas=document.createElement('canvas');canvas.width=cell*4;canvas.height=cell;
 const ctx=canvas.getContext('2d');
 for(let variant=0;variant<4;variant++){
  ctx.save();ctx.beginPath();ctx.rect(variant*cell+2,0,cell-4,cell);ctx.clip();
  ctx.translate((variant+.5)*cell,cell);ctx.rotate([-.045,.035,-.018,.065][variant]);
  ctx.scale(variant%2?-1:1,[1,.88,.96,1.06][variant]);
  ctx.drawImage(source,-cell*.5,-cell,cell,cell);ctx.restore();
 }
 const map=new THREE.CanvasTexture(canvas);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}
