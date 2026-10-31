import * as THREE from 'three';

// A compact, shared alpha atlas: fine bent blades with open spaces between
// them, without the solid root silhouette of a cut-out photographic tussock.
// Reference: artifacts/dense-grass-reference.png. No texture per instance.
export function createMeadowAtlas(){
 const cell=256,canvas=document.createElement('canvas');canvas.width=cell*4;canvas.height=cell;
 const ctx=canvas.getContext('2d');
 for(let variant=0;variant<4;variant++){
  let state=17011+variant*7919;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  ctx.save();ctx.translate(variant*cell,0);ctx.beginPath();ctx.rect(2,0,cell-4,cell);ctx.clip();
  const blades=[126,144,112,132][variant];
  for(let i=0;i<blades;i++){
   const x=6+random()*(cell-12),base=cell+1,tipY=cell*(.08+random()*.58),h=base-tipY;
   const width=.55+random()*(variant===2?.78:.56),lean=(random()-.5)*cell*.46;
   const curl=(random()-.5)*cell*.20,tipX=x+lean,shade=Math.round(174+random()*65);
   const gradient=ctx.createLinearGradient(0,base,0,tipY);gradient.addColorStop(0,`rgb(${shade*.63},${shade*.63},${shade*.63})`);gradient.addColorStop(.5,`rgb(${shade},${shade},${shade})`);gradient.addColorStop(1,`rgb(${shade*.88},${shade*.88},${shade*.88})`);
   // Both edges follow exactly the same centreline: independently displaced
   // control points would balloon the narrow blade into a broad paper ribbon.
   const c1x=x+lean*.10,c1y=base-h*.42,c2x=x+lean*.60+curl,c2y=tipY+h*.12;
   ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(x-width*.5,base);
   ctx.bezierCurveTo(c1x-width*.5,c1y,c2x-width*.24,c2y,tipX,tipY);
   ctx.bezierCurveTo(c2x+width*.24,c2y,c1x+width*.5,c1y,x+width*.5,base);ctx.closePath();ctx.fill();
   if(i%3===0){ctx.strokeStyle=`rgba(244,244,244,.22)`;ctx.lineWidth=.24;ctx.beginPath();ctx.moveTo(x,base);ctx.bezierCurveTo(c1x,c1y,c2x,c2y,tipX,tipY);ctx.stroke();}
   // Sparse, fine seed panicles on one variant, never bulky flowers/fern leaves.
   if(variant===3&&i%13===0){ctx.strokeStyle=`rgb(${shade},${shade},${shade})`;ctx.lineWidth=.65;ctx.beginPath();for(let j=0;j<4;j++){const y=tipY+j*3;ctx.moveTo(tipX,y+3);ctx.lineTo(tipX+(j%2?1:-1)*(2+j*.4),y);}ctx.stroke();}
  }
  ctx.restore();
 }
 const map=new THREE.CanvasTexture(canvas);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;return map;
}
