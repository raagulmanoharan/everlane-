import Alea from 'alea';
const pick=(r,a)=>a[Math.floor(r()*a.length)];

/** Stable domestic histories: ownership, maintenance and ground use vary per unit. */
export function dressProperty(lot,plan,seed){
 const r=Alea('property-history-v2',String(seed),lot.id),{parts,bodies,halfWidth,back,entrances}=plan,start=lot.depth/2+.9;
 const history=pick(r,['cultivated','overgrown','patchwork','open_lawn','gravel_court']);
 const boundary=pick(r,['timber','low_wall','hedge','open','broken_fence']);
 const patches=[],plantings=[],trees=[],details=[];
 const blocked=(x,z,margin=.5)=>parts.some(p=>p.solid&&p.h>.2&&Math.abs(p.x-x)<p.w/2+margin&&Math.abs(p.z-z)<p.d/2+margin);
 const pathAt=(x,z)=>parts.some(p=>/path|driveway|terrace|walk/.test(p.role)&&Math.abs(p.x-x)<p.w/2+.35&&Math.abs(p.z-z)<p.d/2+.35);
 const add=(role,x,y,z,w,h,d,material,solid=false)=>parts.push({role,x,y,z,w,h,d,material,solid});
 if(plan.amenity==='play_area'){
  const equipment=pick(r,['swing','sandbox','both']);
  for(let i=parts.length-1;i>=0;i--)if((equipment==='sandbox'&&parts[i].role.startsWith('swing'))||(equipment==='swing'&&['sandbox','sand'].includes(parts[i].role)))parts.splice(i,1);
 }
 const fenceH=.55+r()*.9;
 if(boundary!=='open'&&boundary!=='hedge'){
  const material=boundary==='low_wall'?'brick':'wood',h=boundary==='low_wall'?.45+r()*.35:fenceH;
  for(const side of [-1,1]){const length=back-start-(boundary==='broken_fence'?2+r()*3:0);add('boundary',side*halfWidth,h/2-.12,back-length/2,.10,h,length,material,true);}
  // A service opening in the rear boundary; it varies in side and width.
  const gate=1+r()*.8,split=(r()-.5)*halfWidth;
  for(const [a,b]of [[-halfWidth,split-gate/2],[split+gate/2,halfWidth]])if(b>a)add('boundary',(a+b)/2,h/2-.12,back,b-a,h,.12,material,true);
 }
 const surface=pick(r,['slabs','gravel','brick','earth']);
 const ownerSurfaces=entrances.map(()=>pick(r,['slabs','gravel','brick','earth']));
 for(const p of parts){if(/path|driveway|terrace|walk/.test(p.role)){const owner=entrances.reduce((best,x,i)=>Math.abs(p.x-x)<Math.abs(p.x-entrances[best])?i:best,0),finish=plan.kind==='row_houses'?ownerSurfaces[owner]:surface;p.material=finish==='brick'?'brick':finish==='slabs'?'paving':finish==='gravel'?'gravel':'earth';}}
 const patch=(x,z,w,d,type)=>{if(w>0&&d>0)patches.push({x,z,w,d,type,rotation:r()*Math.PI,seed:r()});};
 // Each row-house owner has an independent plot treatment, not one repeated yard.
 const units=plan.kind==='row_houses'?plan.units:1,span=(halfWidth*2-1)/units;
 const treatments=[];
 for(let unit=0;unit<units;unit++){
  const treatment=units===1?history:pick(r,['cultivated','overgrown','patchwork','open_lawn','gravel_court']);treatments.push(treatment);
  const x=-halfWidth+.5+span*(unit+.5),z=start+2+r()*Math.max(1,back-start-5);
  if(treatment==='gravel_court')patch(x,z,span*.38,2+r()*2.3,'gravel');
  if(treatment==='patchwork'||treatment==='overgrown')for(let j=0;j<4;j++)patch(x+(r()-.5)*span*.6,start+2+r()*(back-start-4),.4+r()*span*.25,.4+r()*1.5,j%2?'mud':'earth');
  if(treatment==='cultivated')for(let j=0;j<2;j++){
    const bx=x+(j-.5)*Math.min(span*.43,2),bz=back-2.8-r();
    if(!blocked(bx,bz,.65)&&Math.abs(bx)+.6<halfWidth){patch(bx,bz,.6,1.3,'earth');for(const dx of [-.62,.62])add('bed_edging',bx+dx,-.02,bz,.06,.19,2.6,'wood');for(let k=0;k<4;k++)plantings.push({x:bx+(r()-.5)*.5,z:bz-.8+k*.5,size:.65+r()*.5,kind:'fern'});}
  }
  const clumps=treatment==='overgrown'?8:treatment==='open_lawn'?2:4;
  for(let j=0;j<clumps;j++){
    const cx=x+(r()-.5)*span*.85,cz=start+1+r()*(back-start-2);
    for(let k=0;k<3;k++){const px=cx+(r()-.5)*1.4,pz=cz+(r()-.5)*1.4;
      if(Math.abs(px)<halfWidth-.4&&pz>start+.4&&pz<back-.5&&!blocked(px,pz,.65)&&!pathAt(px,pz))plantings.push({x:px,z:pz,size:(treatment==='overgrown'?1.8:1.1)+r()*1.6,kind:r()<.22?'fern':'shrub'});}
  }
 }
 // Dense irregular boundary planting, with deliberate open gaps.
 if(boundary==='hedge'||history==='overgrown')for(let i=0;i<14;i++){
  const x=(i%2?1:-1)*(halfWidth-.7-r()*.5),z=start+1+r()*(back-start-2);
  if(!blocked(x,z,.7)&&!pathAt(x,z))plantings.push({x,z,size:2.3+r()*1.2,kind:'shrub'});
 }
 // Front gardens interrupt the hard edge without blocking doors or driveways.
 const entry=lot.near-lot.offset,frontEdge=-lot.depth/2;
 if(frontEdge-entry>1.4)for(const side of [-1,1])for(let i=0;i<3;i++){
  const x=side*(halfWidth-.7-r()*.45),z=entry+.6+r()*Math.max(.1,frontEdge-entry-1.3);
  if(!blocked(x,z,.6)&&!pathAt(x,z))plantings.push({x,z,size:1.3+r()*.9,kind:'shrub'});
 }
 // Foundation beds and side strips connect the facade to its planted parcel.
 for(const side of [-1,1])for(let i=0;i<5;i++){
  const x=side*(halfWidth-.65),z=entry+.7+(frontEdge-entry-.9)*(i+.5)/5;
  if(z>entry+.4&&!blocked(x,z,.55)&&!pathAt(x,z))plantings.push({x,z,size:.85+r()*.65,kind:i%3===0?'grass':'shrub'});
 }
 // Small companion groups instead of isolated specimens. If a garden cannot
 // fit both trees safely, retain its existing shrubs and lawn instead.
 const tr=Alea('yard-groves-v1',String(seed),lot.id);
 if(history!=='open_lawn'||tr()<.7)for(let attempt=0;attempt<24;attempt++){
  const cx=(tr()-.5)*(halfWidth*2-3),cz=start+2+tr()*Math.max(.1,back-start-4),angle=tr()*Math.PI*2,spacing=3.2+tr()*1.1;
  const pair=[-1,1].map(side=>({x:cx+Math.cos(angle)*spacing*side*.5,z:cz+Math.sin(angle)*spacing*side*.5,scale:.45+tr()*.27,rotation:tr()*Math.PI*2,conifers:tr()<.16?1:0}));
  if(pair.some(t=>{const radius=t.scale*3.2;return Math.abs(t.x)+radius>halfWidth||t.z-radius<start||t.z+radius>back||blocked(t.x,t.z,radius)||pathAt(t.x,t.z);}))continue;
  trees.push(...pair);for(const t of pair)patch(t.x,t.z,t.scale*2.08,t.scale*1.92,'mulch');break;
 }
 // Repairs and dirt follow the access lines, not a uniform tiled overlay.
 for(const p of parts.filter(p=>/path|driveway/.test(p.role)))if(r()<.75){patch(p.x+(r()-.5)*p.w*.4,p.z+(r()-.5)*p.d*.6,p.w*.35,.35+r()*.8,'mud');}
 // Household service clutter at the facade edge; all solids share collision data.
 const front=-lot.depth/2-.65,serviceX=halfWidth-.8;
 if(r()<.85){const count=1+Math.floor(r()*2);for(let i=0;i<count;i++){const x=serviceX-i*.62;add('refuse_bin',x,.3,front,.47,.84,.48,'metal',true);add('bin_lid',x,.74,front,.52,.06,.53,'wood');}}
 for(let i=0;i<3+Math.floor(r()*7);i++)details.push({kind:r()<.55?'paper':'bag',x:serviceX-1+r()*1.5,z:front-.3-r()*.8,scale:.14+r()*.14,angle:r()*6.28});
 if(r()<.65){const x=-halfWidth+.8,z=back-1.4;if(!blocked(x,z,.7)){add('stored_boards',x,.02,z,1.15,.28,.6,'wood',true);}}
 // A wall utility box and conduit create destinations for street service wires.
 add('meter_box',bodies[0].x+bodies[0].w/2-.35,1.1,-lot.depth/2-.16,.3,.45,.16,'metal');
 plan.history=history;plan.boundary=boundary;plan.surface=surface;plan.treatments=treatments;plan.patches=patches;plan.details=details;plan.plantings=plantings;plan.trees=trees;
 return plan;
}
