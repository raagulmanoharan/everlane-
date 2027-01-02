import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,Group,MeshStandardMaterial,Texture,Matrix4,Quaternion,Euler} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {avenueAt} from '../src/crosstown.js';
import {createPreRainDust,GUST_DUST_BUDGET} from '../src/pre-rain-dust.js';
import {LITTER_CAPACITY} from '../src/windfall.js';
import {buildHill} from '../src/crosstown-renderer.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {botanicalPlan} from '../src/botanical-plan.js';
import {botanicalGeometry} from '../src/botanical-runtime.js';
import {createShrubStandin} from '../src/shrub-standins.js';
import shrubAtlas from '../src/shrub-standin-atlas.json' with {type:'json'};
import {buildStreetPlants,streetPlants,streetBushOptions} from '../src/undergrowth.js';
import {civicWorld} from '../src/civic-spaces.js';
import {countyStreetExcludes,buildCountyStreetExcludes} from '../src/county-street-plan.js';
import {CT_LIMITS,crosstownStreet,worksSurface,avenueTrees,alderApron,onAlderApron} from '../src/crosstown-street.js';

const county=readAtlas(),m=county.manifest,plan=crosstownStreet(county);
const world=Object.assign(Object.create(World.prototype),{county,seed:m.seedNumber,route:createCountyRoute(county),size:64});
const bytes=readFileSync('public/assets/crosstown/fixtures.glb');
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const parts={};
gltf.scene.traverse(o=>{if(o.isMesh)parts[o.name]=o.geometry;});
world.hill={parts,plan,materials:{growth:new MeshStandardMaterial()}};
const bush=generateBotanical(streetBushOptions(),'understory').far;
assert((bush.foliage.index.length+bush.bark.index.length)/3<=200,'street bushes stay below 200 triangles per near instance');
const shrub={kind:'shrub',variant:6,stages:[
  {high:true,parts:[bush.foliage,bush.bark].map(g=>({geometry:botanicalGeometry(g)}))},
  {high:false,parts:[{geometry:createShrubStandin(shrubAtlas.entries[2])}]}
]};
const plants=streetPlants(shrub,(_,oats)=>new MeshStandardMaterial({map:oats?new Texture():null}));
const leaf=plants[0].stages[0].parts[0].geometry;
assert(leaf.attributes.color&&leaf.index.count>200,'native tapered blade geometry');
const far=plants[0].stages[1].parts[0].geometry;
assert.equal(far.index.count/3,6,'only the shared tuft survives in the distance');
assert(far.attributes.uv.array.every((v,i)=>i%2?v>.5:v<.5),'only the wild oat tile');
const counts={grass:0,shrub:0},seen=new Map(),v=new Vector3();
let margin=Infinity;
const batchesForTest={
  add(group,prototype,roots,matrices){
    // Include both detail levels, wind deflection and the vehicle brush.
    for(const [n,root] of roots.entries()){
      const transform=matrices[n],key=root.x+':'+root.z;
      if(seen.has(key)){
        assert.deepEqual(transform.elements,seen.get(key),'reloaded roots retain their placement');continue;
      }
      seen.set(key,transform.elements);counts[prototype.kind]++;
      let r=0,h=0;
      for(const stage of prototype.stages)for(const part of stage.parts){
        const pos=part.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i).applyMatrix4(transform);
          r=Math.max(r,Math.hypot(v.x-root.x,v.z-root.z));h=Math.max(h,v.y-root.y);
        }
      }
      for(const road of county.candidates(root.x,root.z))if(road.structure==='ground'){
        const space=road.distance-road.width*.5-r-h*.45-.12;
        assert(space>=.04,'the plant can move without overhanging the asphalt');margin=Math.min(margin,space);
      }
    }
  }
};
world.undergrowth={buildStreet:(world,group,points)=>buildStreetPlants(world,group,points,plants,batchesForTest)};
const tile=x=>64*Math.round(x/64);
const lots=m.districtLots.filter(l=>l.crosstown&&l.crosstown!=='side');
const aprons=lots.map(alderApron).filter(Boolean);
assert.equal(aprons.length,2);
for(const a of aprons){
  for(const u of [a.lo+.01,0,a.hi-.01])for(const v of [a.back+.01,-3,a.front-.01]){
    const {x,z}=civicWorld(a,u,v);
    assert(countyStreetExcludes(world,x,z,.02,80),'no weeds inside apron, even with cached pavement clearance');
    assert.deepEqual(buildCountyStreetExcludes(world,x,z,.02,80).next(),{value:true,done:true});
  }
  const {x,z}=civicWorld(a,0,a.back-1);
  assert(!onAlderApron(county,x,z,.1),'keep exposed planting beyond paving');
}
const localLots=(ox,oz)=>lots.filter(l=>tile(l.x)===ox&&tile(l.z)===oz);
function sample(ox,oz){
  const g=new Group();g.userData.ownedGeometries=[];
  for(const _ of buildHill(world,g,ox,oz,localLots(ox,oz))){/* consume cooperative builder */}
  const lotsHere=localLots(ox,oz);
  if(lotsHere.length){
    const {position,uv}=g.children.find(o=>o.name==='Crosstown brick').geometry.attributes;
    let cursor=0;
    for(const lot of lotsHere){
      for(const side of [-1,1]){
        const opening=(lot.id==='mere-city:lot:10248'&&side===1)||(lot.id==='mere-city:lot:10247'&&side===-1);
        const upper=cursor+(opening?8:4);
        const corner=j=>new Vector3().fromBufferAttribute(position,j);
        assert(corner(cursor+3).equals(corner(upper))&&corner(upper-2).equals(corner(upper+1)),'continuous return at shop lintel');
        assert(Math.abs(corner(cursor+3).y-corner(cursor).y-4.05)<.0001);
        if(opening){
          const gap=corner(cursor+1).distanceTo(corner(cursor+4));
          assert(Math.abs(gap-lot.depth*.6)<.001,'centre three bays clear for loading or service');
          const pavement=g.children.find(o=>o.name==='Crosstown concrete').geometry.attributes.position;
          assert(pavement.count>=48&&pavement.array.every(Number.isFinite));
        }
        assert.equal((uv.getX(upper+1)-uv.getX(upper))*4,5,'five upper end bays');
        assert.equal(uv.getY(cursor+3),uv.getY(upper));
        assert.equal(uv.getY(upper+2)*4,lot.floors,'one sash per storey');
        cursor=upper+4;
      }
      cursor+=8;
    }
    assert.equal(position.count,cursor,'two returns and front and rear walls');
  }
  const growth=g.children.filter(o=>o.name==='Crosstown growth');
  assert(growth.length<=1,'at most one vegetation batch per tile');
  const geo=growth[0]?.geometry;
  if(geo){
    assert.equal(geo.attributes.position.count,geo.attributes.uv.count);
    assert.equal(geo.attributes.position.count,geo.attributes.color.count);
    for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite));
    assert(geo.attributes.uv.array.every(x=>x>0&&x<1));
  }
  for(const mesh of g.userData.ownedGeometries)mesh.dispose();
  return geo;
}

const {west,east,north,south}=CT_LIMITS;
let gutters=0,trees=0,batches=0,triangles=0,canopies=0,clearance=Infinity;
// Inspect the actual EZ Tree vertices in both detail levels. A clear root
// position does not stop a low branch appearing to grow out of the road.
function checkCanopy(tree){
  const p=botanicalPlan(tree,m.seedNumber),scale=p.height/10;
  const transform=new Matrix4().compose(new Vector3(tree.wx,tree.y,tree.wz),
    new Quaternion().setFromEuler(new Euler(p.lean,tree.rotation,0)),
    new Vector3(scale*p.width,scale,scale*p.width));
  const levels=generateBotanical(p.options,'both');
  for(const level of Object.values(levels))for(const {position} of [level.bark,level.foliage]){
    for(let i=0;i<position.length;i+=3){
      v.fromArray(position,i).applyMatrix4(transform);
      if(v.y-tree.y>6.6)continue;
      for(const q of county.candidates(v.x,v.z)){
        if(!q.road.crosstown||q.distance>=q.width*.5+.06)continue;
        const height=v.y-q.surfaceY;
        assert(height>=4.2,tree.id+' has only '+height+' m above the road');
        clearance=Math.min(clearance,height);
      }
    }
  }
  canopies++;
}
for(let x=tile(west);x<=east;x+=64)for(let z=tile(north);z<=south;z+=64){
  for(const tree of avenueTrees(county,x,z))checkCanopy(tree);
  for(const p of plan.at(x,z)){
    if(p.kind==='tree')trees++;
    if(p.kind!=='gutter')continue;
    assert(!plan.solids.some(s=>s.id===p.id));
    assert(m.crosstown.centres.every(c=>Math.abs(c.x-p.x)>17));
    assert(!worksSurface(county,p.x,p.z,2));
    assert(p.setback>p.road.width*.5);
    gutters++;
  }
  const geo=sample(x,z);
  if(geo){
    if(!batches)assert.deepEqual(geo.attributes.position.array,sample(x,z).attributes.position.array,'stable after streaming back in');
    batches++;triangles+=geo.index.count/3;
  }
}
assert(trees>100&&gutters>250&&triangles>0);
assert(counts.grass>800&&counts.shrub>400,'mixed street understory');
assert.equal(canopies,trees);assert(Number.isFinite(clearance));
// Sweep the actual avenue at 15 m/s. A mock road alone cannot catch the
// county's broad pavement exclusion swallowing every moving leaf.
world.windAtlas=new Texture();
const scene=new Group(),field=createPreRainDust(scene,world),weather={wind:.83,daylight:1,wetness:.62};
const litter=scene.getObjectByName('Windblown litter'),poses=litter.instanceMatrix.array;
let pieces=0,airborne=0,peak=0,frames=0;
for(let i=-80;i<=4000;i++){
  const r=avenueAt(county,Math.max(i,0)*.25);
  v.set(r.x+r.tz*1.925,r.y,r.z-r.tx*1.925);
  field.update((80+i)/60,v,weather);
  const state=field.state;
  assert(state.queries<=GUST_DUST_BUDGET.queries&&state.drawCalls<=2);
  if(i<0)continue;
  assert.equal(litter.instanceMatrix.array,poses);
  assert(poses.subarray(0,litter.count*16).every(Number.isFinite));
  pieces+=litter.count;airborne+=state.litter.airborne;
  peak=Math.max(peak,litter.count);frames++;
}
assert(peak<=LITTER_CAPACITY&&airborne>frames,'the wind moves debris across the avenue');
const wind={frames,peak,meanPieces:pieces/frames,meanAirborne:airborne/frames,maxQueries:field.state.maxQueries};
field.dispose();world.windAtlas.dispose();assert.equal(scene.children.length,0);
console.log(JSON.stringify({gutters,trees,batches,triangles,...counts,margin,clearance,wind}));
