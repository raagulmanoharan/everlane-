import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {PASSES,HIGH_PASS} from '../src/upland-passes.js';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {surfaceDetailsAt} from '../src/surface-details.js';
import {chooseDriveStart} from '../src/drive-starts.js';
import scans from '../src/bank-scans.json' with {type:'json'};

const county=readAtlas(),p=county.points;
const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64});
const starts=[];
for(const {road,index,radius} of PASSES){
  const k=8*(county.roads.get(road).start+index);
  assert.equal(county.passHabitat(p[k]+radius+2,p[k+2]),0);
  const heights=[];
  for(let d=-400;d<=400;d+=8)heights.push(county.terrainAt(p[k]+d,p[k+2]));
  const range=Math.max(...heights)-Math.min(...heights);
  assert(range>110&&range<650,'a valley, with a bounded crest');
  let grade=0,yaw=0;
  for(let i=k;i<=k+26*8;i+=8){
    const length=Math.hypot(p[i+8]-p[i],p[i+10]-p[i+2]);
    const turn=Math.asin(p[i+4]*p[i+13]-p[i+5]*p[i+12]);
    yaw=Math.max(yaw,Math.abs(turn));
    grade=Math.max(grade,Math.abs((p[i+9]-p[i+1])/length));
    assert(Math.abs(Math.hypot(p[i+4],p[i+5])-1)<.002);
    assert(Math.abs(county.nearest(p[i],p[i+2],{radius:8,ground:true}).y-p[i+1])<.2);
  }
  assert(grade<.11&&yaw<.18,'no sudden grade or heading change at the joins');
  starts.push({road,range,grade,yaw});
}
const start=chooseDriveStart(county,new URLSearchParams('route=high-pass&view=chase'));
assert.equal(start.id,HIGH_PASS.id);
let roots=0,stones=0,ferns=0;
const k=8*(county.roads.get(HIGH_PASS.road).start+HIGH_PASS.index);
for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const x=Math.round(p[k]/64)+i,z=Math.round(p[k+2]/64)+j;
  const tile=surfaceDetailsAt(world,x,z);
  assert(tile.ferns.length<=14);
  assert(tile.rocks.filter(r=>r.outcrop).length<=48);
  for(const tree of world.treesAt(x,z)){
    assert(world.groundNormalAt(tree.wx,tree.wz).y>=.79);
    roots++;
  }
  for(const stone of tile.rocks.filter(r=>r.outcrop)){
    assert(world.roadClearance(stone.x,stone.z,2*stone.radius)>stone.radius+2);
    assert(stone.y<world.groundHeightAt(stone.x,stone.z));
    stones++;
  }
  ferns+=tile.ferns.length;
  world.detailCache.clear();
  assert.deepEqual(surfaceDetailsAt(world,x,z),tile,'stable placement on revisit');
}
assert(roots>20&&stones>20&&ferns>5);
for(const mesh of Object.values(scans)){
  assert(mesh.indices.length<=400*3);
  assert(mesh.vertices.length%8===0&&Math.max(...mesh.indices)<mesh.vertices.length/8);
}
console.log({starts,roots,stones,ferns});
