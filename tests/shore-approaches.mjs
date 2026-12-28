import assert from 'node:assert/strict';
import {BufferAttribute,Group,Texture,Vector3} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sitePoint} from '../src/authored-sites.js';
import {nearestJourney} from '../src/authored-journeys.js';
import {shoreApproaches} from '../src/shore-approaches.js';
import {terrainGrassSample} from '../src/grass-cover.js';
import {finishBuild} from '../src/cooperative.js';
import {createBankDetails} from '../src/bank-details.js';
import {createSurfaceDetails,surfaceDetailsAt} from '../src/surface-details.js';
import {ROAD_SHOULDER} from '../src/road-corridor.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{county,seed:county.manifest.seedNumber,
  route:createCountyRoute(county),size:64});
const atlas=new Texture();
Object.assign(world,{undergrowth:{fernMap:atlas},rockTexture:null,mossMap:null,mossNormals:null,
  fernMap:null,surfaceUniforms:{surfaceWetness:{value:.3},surfaceSnow:{value:0}}});
const details=createSurfaceDetails(world);
const banks=createBankDetails({county,undergrowth:{fernMap:atlas},fernMap:null,mossMap:null,mossNormals:null});
const roots=new Set(),data=[];
const sample={normal:new Vector3()};
let maxTris=0,maxDraws=0,minGap=Infinity,skerries=0;
for(const id of ['keeper_pier','reservoir_steps','north_observatory','last_mile_overlook','blue_hour_lido','relay_garden']){
  const p=world.authored().plan(id),main=p.journey.edges.find(e=>e.id==='main');
  const original=structuredClone(main.points),tiles=new Set();
  for(const q of main.points){
    const {x,z}=sitePoint(p,q.x,q.z);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)tiles.add([Math.round(x/64)+i,Math.round(z/64)+j].join(','));
  }
  let count=0,rocks=0,ferns=0,tris=0,worst=0,peak;
  for(const key of tiles){
    const [cx,cz]=key.split(',').map(Number),ox=cx*64,oz=cz*64;
    // Resolve only queried vertices on the actual four-metre terrain lattice.
    const heights=[],position={count:289,getY(i){
      return heights[i]??=Math.fround(world.heightAt(ox+(i%17)*4-32,oz+Math.floor(i/17)*4-32));
    }};
    const terrain={attributes:{position,color:new BufferAttribute(new Float32Array(3*289).fill(1),3)}};
    function place(){
      const stones=[],cached=Object.freeze([]);
      const plants=finishBuild(shoreApproaches(world,new Group(),terrain,cx,cz,stones,cached))||cached;
      return {stones,plants};
    }
    const result=place(),{stones,plants}=result;
    if(!stones.length&&!plants.length)continue;
    assert.deepEqual(place(),result,'stable on re-entry');
    count++;rocks+=stones.length;ferns+=plants.length;
    const group=new Group();
    banks.populate(group,stones,plants,cx,cz,true);
    const triangles=group.children.reduce((n,o)=>n+o.count*o.geometry.index.count/3,0);
    tris+=triangles;
    if(triangles>worst){worst=triangles;peak={cx,cz,terrain};}
    maxTris=Math.max(maxTris,triangles);
    maxDraws=Math.max(maxDraws,group.children.length);
    for(const root of stones.concat(plants)){
      const {x,y,z,radius}=root,isRock=stones.includes(root);
      assert.equal(Math.round(x/64),cx);assert.equal(Math.round(z/64),cz);
      const loc=x+','+z;
      assert(!roots.has(loc),'duplicate tile instance');
      roots.add(loc);
      const lane=nearestJourney(p,x,z,{worldSpace:true});
      assert.equal(lane.edge,'main');
      const clearance=Math.min(lane.distance-lane.width*.5,world.roadClearance(x,z,2*radius))-1.42*radius;
      assert(clearance>=(isRock?ROAD_SHOULDER+2.8:1.3));
      if(isRock)minGap=Math.min(minGap,clearance);
      terrainGrassSample(terrain,64,x-ox,z-oz,sample);
      assert(y<sample.y&&sample.y-y<radius*.16);
      if(isRock&&world.waterAt(x,z)){
        assert.equal(id,'keeper_pier');
        skerries++;
      }
    }
    for(let i=0;i<289;i++)if(i%17===0||i%17===16||i<17||i>=272)assert.equal(terrain.attributes.color.getX(i),1);
    for(const m of group.children)m.dispose();
  }
  // Build the busiest tile against the existing physical rock list, then
  // with visual banks, and verify that neither collision nor roads changed.
  assert(peak,id);
  const {cx,cz,terrain}=peak;
  const cached=surfaceDetailsAt(world,cx,cz),originalDetails=structuredClone(cached);
  function measure(ground){
    const group=new Group();
    group.userData.ownedGeometries=[];
    group.userData.trees=world.treesAt(cx,cz).slice();
    group.position.set(cx*64,0,cz*64);
    finishBuild(details.build(group,cx,cz,ground));
    assert.deepEqual(cached,originalDetails);
    let triangles=0;
    for(const mesh of group.children){
      triangles+=(mesh.count||1)*(mesh.geometry.index||mesh.geometry.attributes.position).count/3;
      if(mesh.isInstancedMesh)mesh.dispose();
    }
    for(const g of group.userData.ownedGeometries)g.dispose();
    return {draws:group.children.length,triangles};
  }
  const a=measure(),b=measure(terrain);
  const addedTris=b.triangles-a.triangles,addedDraws=b.draws-a.draws;
  assert(addedDraws<=2&&addedTris<=3040);
  data.push({id,tiles:count,rocks,ferns,tris,addedDraws,addedTris});
  assert.deepEqual(main.points,original,'road, grade or collision sample changed');
}
console.table(data);
console.log({maxTris,maxDraws,minGap,skerries});
for(const r of data)assert(r.tiles>=4&&r.rocks>=3&&r.ferns>=5,r.id);
assert(skerries>=4);
assert(maxTris<=3040&&maxDraws<=2);
details.dispose();banks.dispose();atlas.dispose();
