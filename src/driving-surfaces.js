import {worksSurface} from './crosstown-street.js';
import {nearestJourney} from './authored-journeys.js';
import {roadContactSurface} from './road-endings.js';

import {CONTACT_MATERIALS} from './vehicle-contacts.js';
export {CONTACT_MATERIALS,createVehicleContacts} from './vehicle-contacts.js';
export const contactMaterialId = name => Math.max(0, CONTACT_MATERIALS.indexOf(name));

/** Acoustic surface at an actual wheel contact. Reuses road/lot/journey bounds;
 * never guesses road contact solely from the chassis position (or from a bridge
 * overhead). Called at 20 Hz, only for the four wheels touching the ground. */
export function drivingSurfaceAt(world, point, normalY=1, colliderMaterial='terrain') {
  if(colliderMaterial!=='terrain')return colliderMaterial==='metal'?'concrete':colliderMaterial;
  const {x,y,z}=point,center=world.roadCenter(z),distance=Math.abs(x-center);
  const half=world.roadHalfWidth?.(z)??8.1,roadY=world.roadHeight?.(z)??world.heightAt(center,z);
  if((!world.highwayActive||world.highwayActive(z))&&distance<=half&&Math.abs(y-roadY)<.8)return 'asphalt';
  const countyRoad=world.county?.candidates(x,z).find(q=>Math.abs(y-q.surfaceY)<.8);
  if(countyRoad)return countyRoad.road.surface||'asphalt';
  if(worksSurface(world.county,x,z))return 'concrete';
  const branch=world.branchAt?.(z);
  if(branch&&Math.abs(x-center-branch.signedOffset)<branch.halfWidth&&Math.abs(y-roadY-branch.rise)<.8)return 'asphalt';
  for(const site of world.authored?.().near(z,64)||[]) {
    const dx=x-site.x,dz=z-site.z,lx=site.c*dx-site.s*dz,lz=site.s*dx+site.c*dz;
    const lane=nearestJourney(site,lx,lz);
    if(lane&&lane.distance<lane.width/2&&Math.abs(y-lane.y)<1)return roadContactSurface(site.journey.edges.find(e=>e.id===lane.edge),lane.s);
    // The arrival court is paved; the surrounding estate remains soft ground.
    if(Math.abs(lx)<site.width/2&&Math.abs(lz)<site.depth/2&&Math.abs(y-site.y)<1)return 'concrete';
  }
  if(world.neighborhoodLaneAt?.(x,z)>.5)return 'asphalt';
  const cellZ=Math.floor(z/2)*2,side=x<center?-1:1;
  if(distance>=half+.53&&distance<=half+1.90&&world.regionAt?.(cellZ+1).weights?.village>.85&&
    ![cellZ,cellZ+1,cellZ+2].some(q=>world.buildingAccess?.(side,q)))return 'concrete';
  if(distance<220)for(const lot of world.nearbyLotsAt?.(z)||[]) {
    const c=Math.cos(lot.angle),s=Math.sin(lot.angle),dx=x-lot.x,dz=z-lot.z;
    const lx=c*dx-s*dz,lz=s*dx+c*dz;
    if(Math.abs(z-lot.routeZ)<(lot.accessHalfWidth??6)&&distance>=half&&distance<(lot.near??10))return 'asphalt';
    if(!lot.housing&&Math.abs(lx)<lot.lotHalfWidth&&lz+lot.offset>lot.near&&lz+lot.offset<lot.far&&Math.abs(y-lot.y)<1)return 'asphalt';
  }
  if(distance>=half&&Math.abs(y-roadY)<1){
    if(distance<half+.55)return 'gravel';
    if(distance<half+2.5)return 'dirt';
  }
  if(normalY<.90)return 'rock';
  return 'grass';
}
