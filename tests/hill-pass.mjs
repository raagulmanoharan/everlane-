import assert from 'node:assert/strict';
import {Vector4} from 'three';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {sampleJourney} from '../src/authored-journeys.js';
import {roadCells,nearestRoadSurface,vergeClearance} from '../src/destination-road-network.js';
import {journeyFixtures} from '../src/journey-fixtures.js';
import {wireAnchor,wireCurve} from '../src/authored-approaches.js';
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

// Compare both pavement triangles against the independently triangulated
// terrain, including the edges of the carriageway on the inside of bends.
let pavementSamples=0,minGap=Infinity;
for(const cell of roadCells(site)){
  if(cell.edge!=='main'||cell.toS<road.length-2140)continue;
  const [a,b,c,d]=cell.points;
  for(let i=0;i<6;i++)for(let j=0;j<=16;j++){
    const u=i/6,v=j/16;
    const at=k=>u+v<=1?a[k]*(1-u-v)+c[k]*u+b[k]*v:d[k]*(u+v-1)+b[k]*(1-u)+c[k]*(1-v);
    minGap=Math.min(minGap,at(1)-world.groundHeightAt(at(0),at(2)));
    pavementSamples++;
  }
}
assert(pavementSamples>70000&&minGap>.03,'terrain rises through the Meridian road');

// Cache collisions, signed cell boundaries, both shoulders and intersections.
const authored=world.authored();
let checkedRoots=0;
for(let s=road.length-2140;s<road.length;s+=4){
  const q=sample(s);
  for(const offset of [-16,-8,-5,-4,-3,0,3,4,5,8,16]){
    const x=q.x+offset*q.tz,z=q.z-offset*q.tx;
    const full=nearestRoadSurface(site,x,z),gap=full.distance-full.width/2;
    assert(Math.abs(Math.min(8,vergeClearance(site,x,z))-Math.min(8,gap))<1e-6);
    const w=sitePoint(site,x,z),footprint={clearance:Infinity};
    if(authored.groundcoverExcludes(w.x,w.z,.15,footprint)||gap>6)continue;
    assert(gap>=.25&&Math.abs(gap-footprint.clearance)<1e-6,'missing grass envelope');
    checkedRoots++;
  }
}
assert(checkedRoots>500);

let wires=0,minWire=Infinity;
for(const {a,b} of journeyFixtures(site).wires){
  const from=wireAnchor(world,site,a),to=wireAnchor(world,site,b);
  for(const offset of [-.95,0,.95]){
    const curve=wireCurve(from,to,offset,site.x,site.z);
    for(const [t,pole] of [[0,a],[1,b]]){
      const p=curve.getPoint(t);
      const tip=sitePoint(site,pole.x+offset*Math.cos(pole.angle),pole.z-offset*Math.sin(pole.angle));
      assert(Math.hypot(p.x+site.x-tip.x,p.z+site.z-tip.z)<1e-5,'loose span at a rotated crossarm');
    }
    for(let k=0;k<=24;k++){
      const p=curve.getPoint(k/24),x=p.x+site.x,z=p.z+site.z;
      const lane=nearestRoadSurface(site,x,z,{worldSpace:true});
      assert(p.y-world.groundHeightAt(x,z)>4,'wire intersects the hillside');
      if(lane&&lane.distance<lane.width/2+.4)minWire=Math.min(minWire,p.y-lane.surfaceY);
    }
    wires++;
  }
}
assert(wires>100&&Number.isFinite(minWire)&&minWire>5,'wire too low across a bend');
console.log({pavementSamples,minGap,checkedRoots,wires,minWire});
