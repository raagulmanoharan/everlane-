// A bare atlas survey misses obstacles that appear as the car approaches.
// Install the actual near-tree placements and building metadata used by
// safeDoorPath, without paying for a renderer, textures or a second atlas.
import assert from 'node:assert/strict';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createTurnouts,roadStation} from '../src/narrative/turnouts.js';
import {safeDoorPath} from '../src/narrative/places.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{
  county,size:64,seed:county.manifest.seedNumber,route:createCountyRoute(county),
  chunks:new Map(),streamRevision:0
});

function stream({x,z}){
  world.chunks.clear();
  // The obstacle query looks 15 m each way from the car. Include the
  // 6 m between the lane and the person at the outer edge of the apron.
  for(let i=Math.round((x-21)/64);i<=Math.round((x+21)/64);i++){
    for(let j=Math.round((z-21)/64);j<=Math.round((z+21)/64);j++){
      const trees=world.treesAt(i,j);
      const buildings=world.buildingLotsNear(j*64,64,i*64).filter(lot=>
        Math.floor((lot.x+32)/64)===i&&Math.floor((lot.z+32)/64)===j);
      world.chunks.set(i+','+j,{group:{userData:{trees,buildings}}});
    }
  }
  world.streamRevision++;
}

// The first rendered circuit stalled here despite passing the unloaded
// survey. Greyhaven lot 6662 covers the approach when the chunk arrives.
const old=createTurnouts(world,true,false),ebb=old.entry('ebb');
const parked={...ebb.stop,heading:ebb.heading};
assert.ok(safeDoorPath(world,parked,ebb));
stream(ebb);
assert.ok([...world.chunks.values()].some(chunk=>
  chunk.group.userData.buildings.some(lot=>lot.id==='greyhaven:lot:6662')));
assert.equal(safeDoorPath(world,parked,ebb),false);
old.dispose();

const survey=createTurnouts(world,true,true);
assert.equal(survey.entry('ebb'),undefined);
const counts={photographer:0,stranger:0};
let checks=0;
for(const site of survey.sites.values()){
  const {id,road,index,direction,heading}=site;
  stream(site);
  const role=site.roles.find(role=>Object.hasOwn(counts,role));
  assert.ok(role,id);
  counts[role]++;
  for(const left of [2.25,3.37,null]){
    const p=left===null?site.stop:roadStation(county,road,index,direction,left);
    for(const back of [-1.1,0,.8]){
      const x=p.x+Math.sin(heading)*back,z=p.z+Math.cos(heading)*back;
      const pose={x,y:p.y,z,heading};
      assert.ok(safeDoorPath(world,pose,site),
        `${id} at ${road} #${index} blocked at left=${left??'bay'}, back=${back}`);
      checks++;
    }
  }
  if(['afterglow','greyhaven-bluff','harbour-outlook'].includes(id)||role==='stranger'){
    console.log(id,road,index);
  }
}
assert.ok(counts.photographer>=52&&counts.stranger>=5,'survey lost a planned stop');
survey.dispose();
console.log('Streamed turnout clearance passed',counts,checks,'door paths');
