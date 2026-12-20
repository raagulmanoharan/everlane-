import {ecologyUniform,meadowPatchAt} from './ground-ecology.js';
import {sampleBadlandsEcology} from './badlands-ecology.js';

// Construction-time planning only. Geometry, wind and distance LODs stay shared.
export const UNDERGROWTH_LIMIT=192;
export const plantRandom=(n,s)=>{const v=Math.sin(n*127.1+s*311.7)*43758.5453;return v-Math.floor(v);};
const lotMasks=new WeakMap();
function lotMask(lot){
 if(lotMasks.has(lot))return lotMasks.get(lot);
 const boxes=[],rect=(x,z,w,d,angle=0)=>boxes.push({x,z,w:w/2,d:d/2,c:Math.cos(angle),s:Math.sin(angle)});
 for(const b of lot.colliders||[])if(b.center[1]-b.halfExtents[1]<1.1)rect(b.center[0],b.center[2],b.halfExtents[0]*2,b.halfExtents[2]*2,b.rotationY||0);
 if(lot.housing){
  for(const p of lot.housing.parts)if(/path|driveway|terrace|walk|pool/.test(p.role))rect(p.x,p.z,p.w,p.d);
 }else if(lot.landmark){
  for(const s of lot.landmark.grounds.surfaces)rect(s.x,s.z,s.w,s.d);
  const front=-lot.depth/2,entry=lot.landmark.entrance,start=lot.landmark.campus?lot.landmark.campus.courtZ+6:front-4;
  rect(0,front-2.2,lot.width+3,3.4);
  rect(entry.x,(start+entry.z)/2,3.6,Math.abs(entry.z-start));
 }else{
  rect(0,0,lot.width+.5,lot.depth+.5);
  const min=lot.near-lot.offset,max=lot.far-lot.offset,front=-lot.depth/2;
  if(['cafe','service','lodge'].includes(lot.type))rect(0,(min+max)/2,lot.lotHalfWidth*2,max-min);
  else if(!lot.countyDistrict){rect(0,(min+front)/2,lot.type==='shop'?5.8:1.3,front-min+.8);if(lot.type==='shop')rect(0,front-1.5,lot.width+1,3.2);}
 }
 const mask={c:Math.cos(lot.angle||0),s:Math.sin(lot.angle||0),boxes};lotMasks.set(lot,mask);return mask;
}

/** Grading feathers are soil, not buildings. Keep actual solids and paths clear. */
export function lotVegetationExcludes(lot,x,z,margin=.15){
 const mask=lotMask(lot),dx=x-lot.x,dz=z-lot.z,u=mask.c*dx-mask.s*dz,v=mask.s*dx+mask.c*dz;
 for(const b of mask.boxes){const bx=u-b.x,bz=v-b.z;if(Math.abs(b.c*bx-b.s*bz)<b.w+margin&&Math.abs(b.s*bx+b.c*bz)<b.d+margin)return true;}
 return false;
}
export function buildingVegetationExcludes(world,x,z,margin=.15){
 for(const lot of world.county?.districts.localLots(x,z)||[])if(lotVegetationExcludes(lot,x,z,margin))return true;
 // Procedural parcels are bounded to the highway corridor. Farther out, the
 // finite discovery-site masks already own structures and access surfaces.
 if(Math.abs(x-world.roadCenter(z))>220)return false;
 for(const lot of world.nearbyLotsAt(z)){
  // Same world-space driveway used by buildRoad, before the rotated lot begins.
  const radial=lot.side*(x-world.roadCenter(z));
  if(radial>world.roadHalfWidth(z)&&radial<(lot.near??10)+margin&&Math.abs(z-lot.routeZ)<(lot.accessHalfWidth??6)+margin)return true;
  if(lotVegetationExcludes(lot,x,z,margin))return true;
 }
 return false;
}
export function undergrowthAllowed(world,x,z,kind='grass',footprint){
 const margin=kind==='shrub'?1.2:.5,d=Math.abs(x-world.roadCenter(z));
 const gap=world.county?world.roadClearance(x,z,kind==='shrub'?2.2:1):d-(world.roadHalfWidth?.(z)??8.1);
 if(gap<=1.1+margin||!world.county&&d>150&&!world.authored?.().detailAllowed(x,z,-12))return false;
 if(footprint)footprint.clearance=gap;
 return !world.waterAt?.(x,z)&&!(world.groundcoverExcludes?.(x,z,margin,world.county?gap:undefined,undefined,footprint)??world.authoredExcludes?.(x,z))
  &&!buildingVegetationExcludes(world,x,z,margin)&&!world.liminalExcludes?.(x,z)
  &&!world.branchExcludes?.(x,z,margin)&&!world.neighborhoodLaneAt?.(x,z);
}

/** World-space colonies cross chunk borders without a grid of isolated bushes.
 * Each tile owns its roots, with a fixed instance cap and cooperative yields. */
export function* planUndergrowth(world,ox,oz,trees=[],badlandsEcology=null){
 const points=[],random=plantRandom,seed=world.seed,offset=ecologyUniform(world).value,habitat=[0,0];let shrubs=0;
 const footprint={clearance:Infinity};
 const add=(x,z,size,kind)=>{
  const district=world.county?.districts.at(x,z);if(district?.kind==='desert'){
   if(random(x,z+seed)<district.weight*.28)return;
   kind=kind==='shrub'?'shrub':'grass';size*=.54;
   if(badlandsEcology){
    const [runoff,shelter]=sampleBadlandsEcology(badlandsEcology,x,z,habitat);
    // Keep the same candidate roots, shrub count and clearance radii. Wet
    // channels hold taller grass/occasional ferns; lee shrubs stay compact.
    if(kind==='shrub')size*=.66+.52*shelter+.22*runoff;
    else{
     size*=.82+.34*runoff+.12*shelter;
     if(runoff>.28&&random(x+41,z+seed+97)<(runoff-.18)*(.36+.35*shelter))kind='fern';
    }
   }
  }
  if(kind==='shrub'&&shrubs>=6){if(district?.kind==='desert')return;kind='fern';}
  if(points.length>=UNDERGROWTH_LIMIT||x<ox-32||x>=ox+32||z<oz-32||z>=oz+32||!undergrowthAllowed(world,x,z,kind,footprint))return;
  points.push({x,z,size,kind,clearance:footprint.clearance});if(kind==='shrub')shrubs++;
 };
 for(let i=0;i<trees.length;i++){
  if(i%4===0)yield;
  const tree=trees[i];for(let j=0;j<3;j++){const a=random(tree.wx+j*29,tree.wz+seed)*6.28,r=1+random(tree.wz+j*17,tree.wx)*1.9;add(tree.wx+Math.cos(a)*r,tree.wz+Math.sin(a)*r,.75+random(a,r),j===0?'shrub':'fern');}
 }
 // Low growth also belongs in open meadows and around monumental buildings.
 // Unlike tree crowns, it does not erase the long views of those landmarks.
 for(let cz=Math.floor((oz-40)/16);cz<=Math.floor((oz+40)/16);cz++)for(let cx=Math.floor((ox-40)/16);cx<=Math.floor((ox+40)/16);cx++){
  yield;const n=cx*73+cz*193,centerX=(cx+.18+random(n,seed+31)*.64)*16,centerZ=(cz+.18+random(n,seed+37)*.64)*16;
  const patch=meadowPatchAt(centerX,centerZ,offset),woods=world.forestAt(centerX,centerZ);
  // Fold existing roots into thickets, not an evenly scattered extra layer.
  // The same candidate count, six-shrub cap and soil masks still apply.
  const thicket=Math.max(0,Math.min(1,(patch-.48)*2.5))*Math.max(.35,woods);
  const radius=(3.5+patch*4.5)*(1-thicket*.24);
  if(random(n,seed+41)>.72+patch*.27)continue;
  const count=10+Math.floor(patch*9),shrubColony=random(n,seed+55)<(woods>.3?.38:.24);
  for(let j=0;j<count;j++){
   if(j%8===0)yield;
   const a=random(n+j*17,seed+43)*Math.PI*2,r=Math.sqrt(random(n+j*31,seed+47))*radius,x=centerX+Math.cos(a)*r,z=centerZ+Math.sin(a)*r;
   const k=random(n+j*19,seed+53),kind=shrubColony&&j<3?'shrub':k<(woods>.3?.45:.22)?'fern':'grass';
   add(x,z,(kind==='shrub'?1.15+patch*1.8:.9+patch*.85+random(x,z)*.45)*(1+thicket*(kind==='shrub'?.10:.24)),kind);
  }
 }
 // Concentrate a small remaining budget at road edges, including open country.
 for(let i=0;i<72;i++){
  if(i%8===0)yield;const cluster=Math.floor(i/12),side=cluster%2?1:-1,centerZ=oz-25+random(cluster+oz,seed+201)*50;
  const z=centerZ+(random(i+oz,seed+203)-.5)*9,depth=2.8+random(cluster+oz,seed+207)*5;
  const x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+depth+(random(i+oz,seed+211)-.5)*3);
  add(x,z,.9+random(x,z)*1.2,i%12<2?'shrub':i%4===0?'fern':'grass');
 }
 // Reserve the worn verge after planning so the seeded colony cap and
 // species outside a lay-by are identical with the passenger feature off.
 const bay=world.narrativeBays?.growthClearance(ox,oz);
 if(!bay)return points;
 return points.filter(p=>{
  const gap=bay(p.x,p.z);
  p.clearance=Math.min(p.clearance,gap);
  return gap>Math.min(2.1,p.size);
 });
}
