import {worksSurface} from './crosstown-street.js';
import {nearestJourney} from './authored-journeys.js';
import {roadContactSurface} from './road-endings.js';

export const CONTACT_MATERIALS = ['terrain','asphalt','concrete','metal','rock','wood','dirt','gravel','grass','mud','snow'];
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

/** A fixed-size event queue. Normal approach speed excites impacts; tangential
 * speed excites sustained friction. Persistent contact and streamed mesh swaps
 * cannot trigger one hit per triangle. Teleports suppress landing/reset thumps. */
export function createVehicleContacts() {
  let time=0,suppressUntil=.65,epoch=0,serial=0,scrapeUntil=0;
  const cooldown=new Map(),pending=[],scrape={material:'metal',speed:0,pan:0};
  return {
    // Preserve a one-step scrape across a render with several physics
    // substeps. The mixer samples contact at 30 Hz and fades after release.
    beginStep(dt){time+=dt;if(time>=scrapeUntil)scrape.speed=0;},
    observe({material='concrete',normalSpeed=0,tangentSpeed=0,pan=0,normalY=0,kind='body'}) {
      if(time<suppressUntil)return;
      if(Math.abs(normalY)<.75&&tangentSpeed>scrape.speed&&tangentSpeed>.35){
        Object.assign(scrape,{material,speed:Math.min(25,tangentSpeed),pan});
        scrapeUntil=time+.085;
      }
      if(normalSpeed<.85||time-(cooldown.get(material)??-Infinity)<.18)return;
      cooldown.set(material,time);
      if(pending.length===6)pending.shift();
      pending.push({id:++serial,time,material,kind:kind==='tyre'?'tyre':'body',normalSpeed,tangentSpeed,strength:Math.min(1,Math.pow((normalSpeed-.5)/12,.65)),pan});
    },
    reset(){epoch++;suppressUntil=time+.65;pending.length=0;cooldown.clear();scrape.speed=0;scrapeUntil=0;},
    drain(){const events=pending.filter(e=>time-e.time<.18);pending.length=0;return events;},
    get suppressed(){return time<suppressUntil;},
    get state(){return {epoch,time,scrape:{...scrape},suppressed:time<suppressUntil};},
  };
}
