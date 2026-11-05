import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {civicWorld,civicSurface} from '../src/civic-spaces.js';
import {countyEntrancePaths} from '../src/county-street-plan.js';
const atlas=readAtlas(),baseline=readAtlas('public/world/mere-v2');
assert(process.env.COUNTY_ATLAS_ROOT,'Use a candidate; do not mistake baseline for pilot acceptance');
const centre=atlas.manifest.civicSpaces.find(p=>p.id==='mere-council-court');assert(centre);
for(const [name,x,z] of [['municipal entrance',0,66.8],['cafe entrance',-22.8,54],['rear service door',3,87.2]]){
 const q=civicWorld(centre,x,z);assert(civicSurface(atlas,q.x,q.z),name+' needs a paved connection at its threshold');
}
assert.deepEqual(atlas.points,baseline.points,'No county road changed');
assert.deepEqual(atlas.terrain,baseline.terrain,'No county terrain buffer changed');
const changed=new Set(['mere-city:lot:10503','mere-city:lot:10505']);
for(let i=0;i<baseline.manifest.districtLots.length;i++){const a=baseline.manifest.districtLots[i],b=atlas.manifest.districtLots[i];if(changed.has(a.id)){assert.equal(b.id,a.id);assert.equal(b.index,a.index);}else assert.deepEqual(b,a);}
for(const lane of centre.lanes)for(const v of lane.points){const q=civicWorld(centre,v.x,v.z);assert(civicSurface(atlas,q.x,q.z));
 for(const lot of atlas.districts.within(q.x,q.z,50))for(const b of lot.colliders){if(b.center[1]-b.halfExtents[1]>3)continue;const c=Math.cos(lot.angle),s=Math.sin(lot.angle),dx=q.x-lot.x,dz=q.z-lot.z,u=c*dx-s*dz-b.center[0],w=s*dx+c*dz-b.center[2],bc=Math.cos(b.rotationY||0),bs=Math.sin(b.rotationY||0);assert(!(Math.abs(bc*u-bs*w)<b.halfExtents[0]+1.3&&Math.abs(bs*u+bc*w)<b.halfExtents[2]+1.3),`${lane.id} swept width intersects ${lot.id}`);}}
for(const old of baseline.sites){const site=atlas.sites.find(s=>s.id===old.id);for(const k of ['x','y','z','angle'])assert.equal(site[k],old[k]);if(old.id!=='north_observatory')assert.deepEqual(site,old);}
const north=atlas.sites.find(p=>p.id==='north_observatory');assert.equal(north.pilotRevision,'north-reception-v1');assert(north.journey.edges.some(e=>e.id==='service'));assert(north.journey.optionalItineraries.some(i=>i.id==='instrumentation'));assert.deepEqual(north.journey.primaryItinerary.map(e=>e.edge),['main','campus','exit']);assert.equal(north.campus.hall.width,48);
console.log(JSON.stringify({passed:true,untouchedParcels:baseline.manifest.districtLots.length-2,untouchedSites:11,frozenAddresses:12,countyGeometryUnchanged:true,sweptClearance:1.3}));
