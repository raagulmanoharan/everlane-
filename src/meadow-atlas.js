import * as THREE from 'three';

// Four fine-strand colonies from the admitted EZ Tree photograph. Several
// narrower, differently leaning tufts share each cell: a metre-wide stand-in
// must not enlarge a single photographed blade into a broad repeated leaf.
export function createMeadowAtlas(source){
 if(!source)throw new Error('Meadow atlas requires the admitted grass image');
 const cell=512,canvas=document.createElement('canvas');canvas.width=cell*4;canvas.height=cell;
 const ctx=canvas.getContext('2d');
 for(let variant=0;variant<4;variant++){
  ctx.save();ctx.beginPath();ctx.rect(variant*cell+2,0,cell-4,cell);ctx.clip();
  for(let tuft=0;tuft<4;tuft++){
   ctx.save();
   const spread=[-.23,.24,-.07,.09][tuft],height=[.64,.79,1,.86][(tuft+variant)%4];
   ctx.translate((variant+.5+spread)*cell,cell*(1.02+(tuft%2)*.025));
   ctx.rotate((tuft%2?1:-1)*(.07+variant*.025));
   ctx.scale((tuft+variant)%2?-1:1,1);
   ctx.drawImage(source,-cell*.29,-cell*height,cell*.58,cell*height);
   ctx.restore();
  }
  ctx.restore();
 }
 const map=new THREE.CanvasTexture(canvas);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}
