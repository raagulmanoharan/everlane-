// Broad red research bays follow the inspected 2026-11-02 ImageGen reference
// exec-de954f02-bc83-4cc3-810d-17f5d7b474fb.png. These are actual panel fittings
// and diffuse area-light proxies, never a screen tint or an added light pool.
const RED=0xff1408;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};

export function buildCampusRedFill(spec,t){
 const h=spec.campus?.hall;
 if(!h||!['north_observatory','relay_garden'].includes(spec.id))return;
 const {root,box,metal,dark,warning}=t;
 const north=spec.id==='north_observatory',centerZ=north?14:10;
 const zone={id:`${spec.id}:red-research-bay`,name:north?'Red instrumentation bay':'Red process bay',center:[h.x,9,centerZ],halfExtents:[h.width/2-4,10,30],angle:0,fade:12,lateralFade:4,verticalFade:4,fills:[]};
 for(const [i,side]of [-1,1].entries()){
  // Existing structural columns carry the large caged panel. The emitter is
  // in front of its housing, facing across the room rather than at the lane.
  const x=h.x+side*(h.width/2-1.69),y=9.2,z=north?(side<0?4:28):(side<0?1:25),inward=-side;
  box(x,y,z,.24,1.36,2.6,metal);
  box(x+inward*.15,y,z,.045,1.10,2.34,warning);
  for(const dz of [-.90,-.30,.30,.90])box(x+inward*.19,y,z+dz,.04,1.18,.045,dark);
  for(const dy of [-.72,.72])box(x-side*.04,y+dy,z,.38,.10,.40,metal);
  zone.fills.push({position:[x+inward*.23,y,z],target:[h.x-side*6,8.6,centerZ],color:RED,intensity:32,range:54,angle:1.38,penumbra:.65});
 }
 (root.userData.redFillZones||=[]).push(zone);
}

/** The same rigid transform used by authored fixtures, including base height. */
export function transformRedFillZone(zone,origin,index=0){
 const angle=origin.angle||0,c=Math.cos(angle),s=Math.sin(angle);
 const point=([x,y,z])=>[origin.x+x*c+z*s,origin.y+y,origin.z-x*s+z*c];
 const id=`${origin.id}:red-fill:${index}`;
 return {...zone,id,center:point(zone.center),halfExtents:[...zone.halfExtents],angle:angle+(zone.angle||0),fills:zone.fills.map((fill,i)=>({...fill,id:`${id}:panel:${i}`,position:point(fill.position),target:point(fill.target)}))};
}

/** A room-local, smooth activation boundary keeps red fill out of ordinary
 * campus driving. The vertical boundary is shorter than the approach fade,
 * so a camera above the roof or a car below a structure cannot activate it. */
export function redFillWeight(zone,position){
 const dx=position.x-zone.center[0],dy=position.y-zone.center[1],dz=position.z-zone.center[2],c=Math.cos(zone.angle||0),s=Math.sin(zone.angle||0);
 const x=c*dx-s*dz,z=s*dx+c*dz;
 const lateral=Math.max(Math.abs(x)-zone.halfExtents[0],0),longitudinal=Math.max(Math.abs(z)-zone.halfExtents[2],0);
 const vertical=Math.max(Math.abs(dy)-zone.halfExtents[1],0);
 return (1-smooth(0,zone.lateralFade||4,lateral))*(1-smooth(0,zone.fade||12,longitudinal))*(1-smooth(0,zone.verticalFade||4,vertical));
}

export function redFillReceivers(zones,position){
 let best=null;
 for(const zone of zones){const weight=redFillWeight(zone,position);if(weight>0&&(!best||weight>best.weight||weight===best.weight&&zone.id<best.zone.id))best={zone,weight};}
 if(!best)return[];
 return best.zone.fills.map((fill,i)=>({...fill,role:'area-fill',zone:best.zone,zoneId:best.zone.id,weight:best.weight,score:-100-best.weight*10+i*.001}));
}
