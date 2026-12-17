import assert from 'node:assert/strict';
import {Vector4} from 'three';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {roadCells} from '../src/destination-road-network.js';
import {cloudBelts,sampleCloudBelt} from '../src/hill-weather.js';
import {retainingFace} from '../src/meridian-cuttings.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county)
});
const site=world.authored().plan('north_observatory');
const road=site.journey.edges.find(e=>e.id==='main');
const sample=s=>sampleJourney(site,'main',s/road.length);
const shelves=roadCells(site).map(cell=>({cell,wall:retainingFace(cell)})).filter(x=>x.wall);

// Test the face a few metres below the pavement from a driver's eye, through
// the actual triangulated ground. Vegetation and lighting still need captures.
for(const station of [1105,1425,1745]){
  const q=sample(station);
  const eye=sitePoint(site,q.x+q.tz*1.5,q.z-q.tx*1.5);
  const tx=site.c*q.tx+site.s*q.tz,tz=site.c*q.tz-site.s*q.tx;
  let visible=0,minimum=Infinity,maximum=0;
  for(const {cell,wall} of shelves){
    if(cell.station<station+190)continue;
    const [x,y,z]=wall.face[1];
    const dx=x-eye.x,dz=z-eye.z,d=Math.hypot(dx,dz);
    if(y-q.y<7||d>216||(dx*tx+dz*tz)/d<Math.cos(38*Math.PI/180))continue;
    let clear=true;
    for(let r=4;r<d-1;r+=2){
      const t=r/d;
      const ground=world.groundHeightAt(eye.x+dx*t,eye.z+dz*t);
      if(ground>=(q.y+1.3)*(1-t)+(y-4)*t){clear=false;break;}
    }
    if(!clear)continue;
    visible+=cell.toS-cell.fromS;
    minimum=Math.min(minimum,d);maximum=Math.max(maximum,d);
  }
  assert(visible>80,'upper road obscured at station '+station);
  console.log({station,visible,minimum,maximum});
}

const zones=cloudBelts(county),uniform=new Vector4();
assert.equal(zones.length,6);
assert.deepEqual(cloudBelts(null),[]);
const immersion=(eye,time=13158)=>sampleCloudBelt(zones,eye,time,.7,.4,uniform);
for(const zone of zones){
  const center={x:zone.x,z:zone.z,y:zone.level};
  assert(immersion(center)>.7);
  assert(uniform.z>.027&&uniform.z<.06);
  assert.equal(immersion({...center,y:center.y+60}),0);
  // A shoulder or chassis bounce cannot move the world-space cloud deck.
  immersion(center);
  const band=uniform.clone();
  immersion({...center,y:center.y+.23});
  assert.deepEqual(uniform,band);
  immersion(center,13159);
  assert(Math.abs(uniform.x-band.x)<.2);
  assert.equal(immersion({...center,x:center.x+zone.radius}),0);
}
assert.equal(immersion({x:0,y:0,z:0}),0);
assert.equal(uniform.z,0);
const at=s=>{
  const q=sample(s);
  return immersion({...sitePoint(site,q.x,q.z),y:q.y+1.2});
};
assert.equal(at(1105),0);
assert(at(2117)>.95);
assert.equal(at(road.length),0);
let last=0,inside=0;
for(let s=road.length-2140;s<road.length;s+=2){
  const fog=at(s);
  assert(Math.abs(fog-last)<.03,'abrupt change in cloud coverage');
  if(fog>.75)inside+=2;
  last=fog;
}
assert(inside>250&&inside<1000,'only part of the road should be in cloud');
console.log({inside,belts:zones.length});
