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
export function sadHillRelief(x,z){
 const r=Math.hypot(x,z),field=smooth(17,35,r);
 // Broad bowl and small settled hummocks. The arena stays level; route grading
 // subsequently cuts a supported shelf through this field using the same data.
 const undulation=.18*Math.sin(x*.14)*Math.sin(z*.11)+.11*Math.cos(x*.31+z*.19);
 return field*(Math.pow(r/145,1.75)*3.7+.52*Math.sin(x*.023)*Math.cos(z*.031)+undulation);
}
export function sadHillFieldWeight(x,z){return 1-smooth(270,700,Math.hypot(x,z));}
