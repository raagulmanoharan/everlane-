// Independent sample of the shipped binary grids against the live, graded
// terrain. Check water against every road station in each map sheet too.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {cinemaParking,summerField,townAddresses} from '../src/narrative/v6-route.js';
import {drivingStops} from '../src/map-destinations.js';
import {SURVEYS} from '../src/local-surveys.js';
import {sounding} from '../src/map-terrain.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  pictureField:cinemaParking(county),storyField:summerField(townAddresses(county).cinema)
});
const places=drivingStops(world,world.authored().all());
assert.deepEqual(SURVEYS.map(t=>t.id).sort(),places.map(t=>t.id).sort());
assert.equal(places.length,19);
let bytes=0,checks=0,roads=0,wet=0;
const pts=county.points,out={};
for(const info of SURVEYS){
  const {id,step,w,h,x,z}=info;
  const buf=readFileSync(new URL('../public/assets/relief/local/'+id+'.bin.gz',import.meta.url));
  bytes+=buf.length;
  const grid=gunzipSync(buf);
  assert.equal(grid.length,(2*w+1)*(2*h+1)*2);
  const sheet={...info,grid:new Uint16Array(grid.buffer,grid.byteOffset,grid.length/2)};
  const stop=places.find(t=>t.id===id);
  assert(sounding(sheet,stop.x,stop.z,out)&&out.weight===1,id+' parking outside detailed survey');
  assert(!sounding(sheet,x+(w+1)*step,z,out));
  for(let a=-w+3;a<w;a+=19)for(let b=-h+2;b<h;b+=17){
    const u=x+a*step,v=z+b*step,lake=world.waterLevelAt(u,v);
    assert(sounding(sheet,u,v,out));
    assert.equal(out.water,Number(lake!=null),id+' shore');
    if(lake!=null)wet++;
    assert(Math.abs(out.level-(lake??world.heightAt(u,v)))<=.125001,id+' height at '+[u,v]);
    checks++;
  }
  for(let i=0;i<pts.length;i+=8){
    if(Math.abs(pts[i]-x)>w*step||Math.abs(pts[i+2]-z)>h*step)continue;
    const water=world.waterLevelAt(pts[i],pts[i+2]);
    assert(water==null||water<pts[i+1],id+' road underwater at '+[pts[i],pts[i+2]]);
    roads++;
  }
}
assert(roads>0&&wet>0);
console.log({sheets:SURVEYS.length,checks,wet,roads,bytes});
