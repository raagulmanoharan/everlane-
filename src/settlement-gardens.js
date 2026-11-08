import Alea from 'alea';
import {buildCountyStreetExcludes} from './county-street-plan.js';
import {finishBuild} from './cooperative.js';

const rectangleNear=(x,z,cx,cz,w,d,r)=>Math.hypot(Math.max(0,Math.abs(x-cx)-w/2),Math.max(0,Math.abs(z-cz)-d/2))<=r;

/** Native shrubs belong in soil beside a property, never through its paving. */
export function gardenLotObstructs(lot,x,z,radius){
 if(!lot)return false;
 const dx=x-lot.x,dz=z-lot.z,c=Math.cos(lot.angle||0),s=Math.sin(lot.angle||0),lx=c*dx-s*dz,lz=s*dx+c*dz;
 if(lot.housing){
  for(const p of lot.housing.parts||[])if(p.material==='paving'||p.material==='pool'||p.role==='doorstep')if(rectangleNear(lx,lz,p.x,p.z,p.w,p.d,radius))return true;
  for(const b of lot.housing.bodies||[])if((b.base||0)<.05&&rectangleNear(lx,lz,b.x,b.z,b.w,b.d,radius))return true;
 }else if(lot.landmark){
  for(const p of lot.landmark.grounds?.surfaces||[])if(rectangleNear(lx,lz,p.x,p.z,p.w,p.d,radius))return true;
 }else if(rectangleNear(lx,lz,0,0,lot.width,lot.depth,radius))return true;
 return false;
}

export function sparseFoundationCandidate(p,lot,seed){
 const random=Alea('sparse-native-foundation-v1',seed,lot.id??lot.index,p.x,p.z);
 if(random()>.28)return null;
 return {...p,size:p.size*(.64+random()*.20),zone:'sparse-foundation',sourceLot:lot};
}

export function nativeGardenFits(world,p,footprint){return finishBuild(buildNativeGardenFits(world,p,footprint));}
export function* buildNativeGardenFits(world,p,footprint){
 if(!footprint||!Number.isFinite(footprint.radius)||footprint.radius<=0)return false;
 const radius=footprint.radius+.06,height=footprint.height,surface=world.surfaceContext();
 const road=surface?surface.excludes(p.x,p.z,{height,margin:radius}):(world.roadClearance?.(p.x,p.z,height)??Infinity)<=radius;
 if(road||(yield* buildCountyStreetExcludes(world,p.x,p.z,radius))||gardenLotObstructs(p.sourceLot,p.x,p.z,radius))return false;
 if((!p.sourceLot?.landmark&&world.discoveryExcludes(p.x,p.z,radius))||(world.buildSignTreeExcludes?yield* world.buildSignTreeExcludes(p.x,p.z):world.signTreeExcludes(p.x,p.z)))return false;
 // Test the complete supporting patch, including sloping water boundaries.
 for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]])if(world.waterAt(p.x+dx,p.z+dz))return false;
 return world.groundNormalAt(p.x,p.z).y>.92;
}
