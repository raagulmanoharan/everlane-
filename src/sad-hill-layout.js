import {mountainNoise} from './mountain-field.js';
const outerHillSample=new Float64Array(3);
// Authored proportions inferred from photographs, not a surveyed reconstruction.
// The historical/restored grave count is documented by the Sad Hill Association.
export const SAD_HILL={graves:5000,rings:33,innerRadius:22,ringSpacing:3.8,radius:145.5,arenaRadius:15,laneHalfWidth:6.1};
const TAU=Math.PI*2,clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export const hillHash=n=>{const v=Math.sin(n*127.1+67.3)*43758.5453;return v-Math.floor(v);};
let layout;
export function sadHillLayout(){
 if(layout)return layout;
 const rings=Array.from({length:SAD_HILL.rings},(_,i)=>{
  const radius=SAD_HILL.innerRadius+i*SAD_HILL.ringSpacing;
  const gap=Math.asin(SAD_HILL.laneHalfWidth/radius),walk=Math.asin(1.1/radius);
  const arcs=[[gap,Math.PI/2-walk],[Math.PI/2+walk,Math.PI-gap],[Math.PI+gap,Math.PI*1.5-walk],[Math.PI*1.5+walk,TAU-gap]];
  const span=arcs.reduce((n,[a,b])=>n+b-a,0);return{radius,arcs,span,length:radius*span,index:i,graves:[]};
 });
 const length=rings.reduce((n,r)=>n+r.length,0);
 for(const r of rings){const target=SAD_HILL.graves*r.length/length;r.count=Math.floor(target);r.fraction=target-r.count;}
 const extra=SAD_HILL.graves-rings.reduce((n,r)=>n+r.count,0);
 [...rings].sort((a,b)=>b.fraction-a.fraction).slice(0,extra).forEach(r=>r.count++);
 const graves=[];
 for(const r of rings)for(let i=0;i<r.count;i++){
  const id=graves.length;let distance=(i+.5+(hillHash(id+91)-.5)*.52)*r.span/r.count,angle;
  for(const [a,b]of r.arcs){if(distance<=b-a){angle=a+distance;break;}distance-=b-a;}
  const radius=r.radius+(hillHash(id+12)-.5)*.62,x=Math.sin(angle)*radius,z=Math.cos(angle)*radius;
  const growth=sadHillGrowth(x,z),exposed=hillHash(id+672)>growth*.65+.34;
  const grave={id,ring:r.index,angle,x,z,height:.52+Math.pow(hillHash(id+77),.8)*1.10,width:.72+hillHash(id+111)*.36,length:1.85+hillHash(id+141)*.58,stone:hillHash(id+403)>.89,broken:hillHash(id+233)<.16,fallen:hillHash(id+531)<.035,growth,exposed,markerWidth:.67+hillHash(id+19)*.85,lean:(hillHash(id+47)-.5)*.36,borderCount:Math.floor(hillHash(id+725)*5)+1};
  r.graves.push(grave);graves.push(grave);
 }
 const tribute=graves.filter(g=>!g.stone).reduce((best,g)=>Math.hypot(g.x+16,g.z+31)<Math.hypot(best.x+16,best.z+31)?g:best);
 tribute.tribute=true;tribute.broken=false;tribute.fallen=false;tribute.height=1.28;
 layout={rings,graves,tribute};return layout;
}
// Fast lookup for grass: binary search only the nearest concentric row.
export function sadHillGraveAt(x,z,margin=0){
 const radius=Math.hypot(x,z),i=Math.round((radius-SAD_HILL.innerRadius)/SAD_HILL.ringSpacing);
 if(i<0||i>=SAD_HILL.rings)return null;
 const ring=sadHillLayout().rings[i];if(Math.abs(radius-ring.radius)>1.55+margin)return null;
 const angle=(Math.atan2(x,z)+TAU)%TAU,a=ring.graves;let lo=0,hi=a.length;
 while(lo<hi){const m=(lo+hi)>>1;if(a[m].angle<angle)lo=m+1;else hi=m;}
 for(const j of [lo-1,lo]){const g=a[(j+a.length)%a.length],dx=x-g.x,dz=z-g.z,s=Math.sin(g.angle),c=Math.cos(g.angle);
  if(Math.abs(c*dx-s*dz)<g.width/2+margin&&Math.abs(s*dx+c*dz)<g.length/2+margin)return g;
 }return null;
}
// Shared broad growth patches, avoiding per-grave random speckle. Evaluated only
// while building static placement data, never in a frame loop.
export function sadHillGrowth(x,z){return clamp(.46+.23*Math.sin(x*.049+Math.sin(z*.027)*1.8)+.21*Math.cos(z*.063-x*.021));}
export function sadHillArenaWear(x,z){return clamp(.48+.26*Math.sin(x*.47+Math.cos(z*.3))+.24*Math.cos(z*.39+x*.18));}
// The old paving has an irregular, partly reclaimed perimeter. Keep large
// generic grass off its remaining stones; the renderer supplies only small
// tufts in actual missing edge cells. Shared with the physical stone layout.
export const sadHillArenaEdge=(x,z)=>15.1-sadHillArenaWear(x,z)*1.35;
export function sadHillArenaCell(x,z){
 const step=.82,ix=Math.round(x/step),iz=Math.round(z/step);let nearest=null,best=Infinity;
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
  const xx=ix+dx,zz=iz+dz,id=(xx+25)*59+zz+25,px=(xx+(hillHash(id)-.5)*.82)*step,pz=(zz+(hillHash(id+713)-.5)*.82)*step;
  const distance=(px-x)**2+(pz-z)**2;
  if(distance<best){best=distance;nearest={x:px,z:pz,id};}
 }
 const p=nearest,wear=sadHillArenaWear(p.x,p.z),r=Math.hypot(p.x,p.z);
 return {...p,stone:r<=sadHillArenaEdge(p.x,p.z)&&!(wear>.79&&hillHash(p.id+83)>.26)&&hillHash(p.id+29)>=.045};
}
export function sadHillRelief(x,z){
 const r=Math.hypot(x,z),field=smooth(17,35,r);
 // An open valley, not a radial bowl. Two unequal shoulders follow a gently
 // wandering drainage axis; there is a low saddle behind the grave field.
 // The fixed arena and vehicle network remain on their original datums.
 const cross=x+18*Math.sin(z*.006),side=cross<0?1.15:.79;
 const shoulders=side*Math.pow(Math.abs(cross)/145,1.62)*3.35;
 const along=.0019*z+.9*Math.sin(z*.008);
 const drainage=-.62*Math.exp(-(((cross-28)/29)**2))*smooth(40,150,r);
 const undulation=.18*Math.sin(x*.14)*Math.sin(z*.11)+.11*Math.cos(x*.31+z*.19);
 const original=field*(shoulders+along+drainage+.52*Math.sin(x*.023)*Math.cos(z*.031)+undulation);
 // Preserve every grave, the arena and the entire 170 m interior exactly.
 // Only perimeter terrain pays for the three coherent noise evaluations.
 if(r<=170)return original;
 mountainNoise(x/310+13.7,z/370-29.1,14993,outerHillSample);const warpX=outerHillSample[0]*55;
 mountainNoise(x/520-17.3,z/290+41.9,15013,outerHillSample);const warpZ=outerHillSample[0]*75;
 // Warped unequal spurs avoid the former smooth elliptical silhouette and
 // straight slope. Long cross-valley rills branch at a 110–150 m scale the
 // existing 16 m terrain grid can resolve; the entrance axis remains open.
 const hill=(cx,cz,rx,rz,h)=>h*(1-smooth(.05,1,Math.hypot((x+warpX-cx)/rx,(z+warpZ-cz)/rz))),
   mass=hill(-430,-80,360,620,105)+hill(420,230,350,530,76)+hill(-160,710,480,390,112)+hill(390,-540,400,380,69);
 mountainNoise((x+warpX)/470+7.1,(z+warpZ)/135-19.3,15031,outerHillSample);
 const rill=1-smooth(.035,.38,Math.abs(outerHillSample[0])),
   eroded=mass-Math.min(mass*.35,(15+mass*.13)*rill*smooth(0,35,mass)),
   protection=smooth(170,310,r)*smooth(70,180,Math.abs(cross));
 return original+eroded*protection;
}
export const SAD_HILL_LANDSCAPE_RADIUS=1250;
export function sadHillFieldWeight(x,z){
 // A long valley feather avoids the old 270–700 m circular excavation rim.
 // Different side lengths preserve an open back valley and asymmetric banks.
 const cross=x+18*Math.sin(z*.006),rx=cross<0?930:790;
 const radius=Math.hypot(cross/rx,z/(z>0?1250:960));
 return 1-smooth(.25,1,radius);
}
export function sadHillFootpath(x,z){
 const run=Math.abs(x),center=.24*Math.sin(x*.065),halfWidth=.72+.08*Math.sin(x*.073);
 return {distance:Math.abs(z-center),halfWidth,weight:smooth(14,18,run)*(1-smooth(142,151,run))};
}
export function sadHillExposedEarth(grave,x,z,margin=0){
 if(!grave?.exposed)return false;
 const dx=x-grave.x,dz=z-grave.z,c=Math.cos(grave.angle),s=Math.sin(grave.angle);
 const across=(c*dx-s*dz)/(grave.width*.49+margin),along=(s*dx+c*dz)/(grave.length*.48+margin);
 const edge=.79+.07*Math.sin(along*6+grave.id*.31)+.05*Math.cos(across*7-grave.id*.17);
 return Math.hypot(across,along)<edge;
}
