import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,MeshStandardMaterial} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {buildHill} from '../src/crosstown-renderer.js';
import {CT_LIMITS,crosstownStreet,worksSurface} from '../src/crosstown-street.js';

const county=readAtlas(),m=county.manifest,plan=crosstownStreet(county);
const world=Object.assign(Object.create(World.prototype),{county,seed:m.seedNumber,route:createCountyRoute(county),size:64});
const bytes=readFileSync('public/assets/crosstown/fixtures.glb');
const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const parts={};
gltf.scene.traverse(o=>{if(o.isMesh)parts[o.name]=o.geometry;});
world.hill={parts,plan,materials:{growth:new MeshStandardMaterial()}};
const tile=x=>64*Math.round(x/64);
const lots=m.districtLots.filter(l=>l.crosstown&&l.crosstown!=='side');
const localLots=(ox,oz)=>lots.filter(l=>tile(l.x)===ox&&tile(l.z)===oz);
function sample(ox,oz){
  const g=new Group();g.userData.ownedGeometries=[];
  for(const _ of buildHill(world,g,ox,oz,localLots(ox,oz))){/* consume cooperative builder */}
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
let gutters=0,trees=0,batches=0,triangles=0;
for(let x=tile(west);x<=east;x+=64)for(let z=tile(north);z<=south;z+=64){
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
console.log(JSON.stringify({gutters,trees,batches,triangles}));
