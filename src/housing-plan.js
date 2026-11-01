import Alea from 'alea';
import {dressProperty} from './property-dressing.js';
import {buildingHeight} from './building-height.js';

export const HOUSING_KINDS=Object.freeze(['detached','row_houses','apartments','courtyard_condos']);
const pick=(random,values)=>values[Math.floor(random()*values.length)];

/** One compact property recipe drives footprint preparation, solids and detail. */
export function planHousing(lot,seed){
  const random=Alea('everwild-property-v1',String(seed),lot.id);
  const kind=lot.housingKind||pick(random,lot.fogTown?['row_houses','apartments','courtyard_condos','row_houses']:['detached','detached','row_houses','courtyard_condos','apartments']);
  const entrancesCount=kind==='row_houses'?(lot.width>12?3:2):1;
  let units=kind==='detached'?1:kind==='row_houses'?entrancesCount:6;
  // Consume the legacy choice so new heights do not reshuffle garden histories.
  if(kind!=='row_houses')random();
  const profile=buildingHeight(lot,seed,kind),{floors,floorHeight,height}=profile;
  if(kind==='apartments'||kind==='courtyard_condos')units=floors*2;
  const roof=kind==='apartments'||kind==='courtyard_condos'?'flat':pick(random,['hipped','gable','flat','shed']);
  const front=-lot.depth/2;
  const halfWidth=lot.lotHalfWidth-.4,rearDepth=kind==='detached'?13+random()*5:kind==='row_houses'?11+random()*4:16+random()*3;
  const back=lot.depth/2+rearDepth,entry=lot.near-lot.offset;
  const parts=[],bodies=[],roofs=[];
  const part=(role,x,y,z,w,h,d,material,solid=false)=>parts.push({role,x,y,z,w,h,d,material,solid});
  const body=(x,z,w,d,h,role='residence',floorsHere=floors,roofHere=roof,base=0)=>{
    const b={x,z,w,d,h,base,role,floors:floorsHere,floorHeight,roof:roofHere};bodies.push(b);
    part(role,x,base+h/2,z,w,h,d,role==='garage'?'wood':'wall',true);
    if(base===0)part('foundation',x,.02,z,w+.22,.22,d+.22,'brick',true);
    roofs.push({...b,h:base+h,rise:roofHere==='flat'?.16:roofHere==='shed'?.65:1.05+random()*.55});
    return b;
  };
  const garage=kind==='detached'&&random()>.42;
  const width=kind==='detached'?lot.width*(garage?.60+random()*.06:.70+random()*.16):lot.width;
  if(kind==='apartments'&&profile.setbackFloors){
    const base=profile.setbackFloors*floorHeight;
    body(0,0,width,lot.depth,base,'residence',profile.setbackFloors,'flat');
    body(0,.2,width-1.6,lot.depth-1.6,height-base,'residence',floors-profile.setbackFloors,'flat',base);
  }else body(garage?-lot.width*.12:0,0,width,lot.depth,height);
  if(kind==='courtyard_condos')body(-width/2+1.8,lot.depth/2+2.6,3.6,5.2,profile.wingFloors*floorHeight+.25,'residence',profile.wingFloors,'flat');
  // Entrances and paths align with actual units rather than one universal door.
  const entrances=Array.from({length:entrancesCount},(_,i)=>kind==='detached'?bodies[0].x:-width/2+width*(i+.5)/entrancesCount);
  for(const x of entrances){part('doorstep',x,.04,front-.4,1.18,.18,.8,'brick',true);part('entry_path',x,-.09,(entry+front)/2,1.15,.04,front-entry,'paving');}
  const gardenStart=lot.depth/2+.8;
  if(kind==='courtyard_condos')part('courtyard_walk',-width/2+4.3,-.08,gardenStart+3,1.2,.045,6,'paving');
  if(kind==='row_houses')for(let i=1;i<units;i++)part('garden_divider',-width/2+width*i/units,.30,(gardenStart+back)/2,.08,.84,back-gardenStart,'wood',true);
  // Service access belongs beside/behind the home, never in the main carriageway.
  if(garage){const gx=halfWidth-1.7,gz=gardenStart+2.5;body(gx,gz,3,4.8,2.3,'garage',1,'shed');part('driveway',gx,-.09,(entry+gz)/2,2.7,.035,gz-entry,'paving');}
  let amenity=kind==='row_houses'?'private_gardens':kind==='apartments'||kind==='courtyard_condos'?pick(random,['play_area','shared_court','garden','open_lawn','overgrown']):pick(random,['garden','garden','patio','open_lawn','overgrown','play_area','pool']);
  const amenityZ=back-4.3-random()*1.5,amenityX=kind==='courtyard_condos'?width*.23:garage?-1.1:0;
  for(const x of entrances){const end=kind==='row_houses'?back-2.8:amenityZ-2.3;if(end>gardenStart)part('garden_path',x,-.09,(gardenStart+end)/2,.72,.04,end-gardenStart,'paving');}
  if(amenity==='pool'){
    // A raised garden pool keeps the existing continuous terrain/collision mesh.
    // Solid coping prevents vehicles crossing a visual water surface as flat lawn.
    const w=Math.min(4.4,halfWidth*1.2),d=5.9;
    part('pool_base',amenityX,0,amenityZ,w+.5,.24,d+.5,'paving',true);
    for(const x of [amenityX-w/2,amenityX+w/2])part('pool_coping',x,.36,amenityZ,.25,.65,d+.25,'brick',true);
    for(const z of [amenityZ-d/2,amenityZ+d/2])part('pool_coping',amenityX,.36,z,w,.65,.25,'brick',true);
    part('pool_water',amenityX,.43,amenityZ,w-.25,.025,d-.25,'pool');
  }else if(amenity==='play_area'){
    part('play_surface',amenityX,-.085,amenityZ,4,.025,4.3,'soil');
    for(const x of [amenityX-1.35,amenityX+1.35])part('swing_post',x,1.19,amenityZ,.12,2.62,.12,'metal',true);
    part('swing_beam',amenityX,2.5,amenityZ,2.85,.12,.12,'metal');
    for(const x of [amenityX-.3,amenityX+.3])part('swing_chain',x,1.55,amenityZ,.025,1.8,.025,'metal');
    part('swing_seat',amenityX,.65,amenityZ,.8,.10,.36,'wood');
    part('sandbox',amenityX+.45,.02,amenityZ+1.4,1.6,.24,1.2,'wood',true);part('sand',amenityX+.45,.15,amenityZ+1.4,1.4,.02,1.0,'soil');
  }else if(amenity==='patio'||amenity==='shared_court'||amenity==='garden'){
    if(amenity!=='garden'){
    part('garden_table',amenityX,.65,amenityZ,1.6,.12,.9,'wood');
    for(const x of [-.55,.55])part('table_leg',amenityX+x,.24,amenityZ,.10,.72,.65,'metal');
    for(const z of [amenityZ-.85,amenityZ+.85]){part('bench',amenityX,.43,z,1.8,.16,.35,'wood',true);for(const dx of [-.6,.6])part('bench_leg',amenityX+dx,.13,z,.12,.5,.3,'metal');}
    }
    if(amenity==='garden')for(const x of [-halfWidth+1.4,halfWidth-1.4]){part('garden_bed',x,.07,back-2,1.6,.38,2.5,'wood',true);part('soil',x,.27,back-2,1.4,.02,2.3,'soil');}
  }
  return dressProperty(lot,{kind,units,floors,floorHeight,height,roof,entrances,back,halfWidth,amenity,garage,parts,bodies,roofs},seed);
}

export function housingColliders(plan){
  return [...plan.parts.filter(p=>p.solid).map(p=>({center:[p.x,p.y,p.z],halfExtents:[p.w/2,p.h/2,p.d/2]})),...plan.trees.map(t=>({center:[t.x,t.scale*1.5-.12,t.z],halfExtents:[t.scale*.23,t.scale*1.5,t.scale*.23]}))];
}
