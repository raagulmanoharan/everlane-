// Exercise the shipped model through the live loader. The editable Blender
// scene and its intermediate survey are intentionally not required in CI.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene,Texture} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {deckRailQuads} from '../src/authored-road-surfaces.js';
import {createHeadlandModels} from '../src/headland-models.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {SAW_CREEK as site,creekDeck} from '../src/saw-creek.js';

const atlas=readAtlas(),road=atlas.roads.get(site.road),p=atlas.points;
const mid=(site.start+site.end)/2,k=(road.start+mid)*8;
const x=p[k],z=p[k+2];
const world={
  scene:new Scene(),county:{...atlas,sites:[]},rockTexture:new Texture(),
  architecture:{surfaces:{concrete:{color:new Texture()},metal:{color:new Texture()}}},
  surfaceUniforms:{surfaceWetness:{value:.94},surfaceSnow:{value:0}}
};
const start=scenicDriveStart(world,site.id);
assert.equal(start.id,site.id);
assert(Math.abs(Math.hypot(x-start.x,z-start.z)-205)<1);
const supports=atlas.supportsNear(x,z,230,()=>-8);
assert(supports.length>=2);
for(const support of supports){
  const i=Number(support.id.split(':')[1])-road.start;
  assert(i<site.towerA||i>=site.towerB);
}
for(let i=site.start-1;i<=site.end;i++){
  const c=atlas.roadCell(site.road,i);
  assert.equal(creekDeck(c),c.structure==='deck');
  if(!creekDeck(c))continue;
  const rails=deckRailQuads(c);
  assert.equal(rails.length,11);
  assert.equal(rails.filter(q=>q.steel).length,4);
  for(const q of rails){
    for(const [j,v] of q.entries()){
      const a=c.centers[j>>1];
      assert(Math.hypot(a[0]-v[0],a[2]-v[2])>=3.35);
    }
  }
}
const originalFetch=globalThis.fetch;
let requests=0,bytes=0,offline=false;
globalThis.fetch=async path=>{
  if(offline&&path.endsWith('saw-creek.glb.gz'))return new Response(null,{status:503});
  const data=readFileSync('public'+path);
  if(path.endsWith('saw-creek.glb.gz')){requests++;bytes=data.byteLength;}
  return new Response(data);
};
const owner=createHeadlandModels(world);
try{
  await owner.prepare({x:0,z:0});
  await owner.prepare({x:x+1420,z});
  assert.equal(requests,0);
  await owner.prepare({x:x+1100,z});
  const group=world.scene.getObjectByName('Blender / '+site.id);
  assert(group&&!group.visible);
  assert.equal(group.children.length,1);
  const mesh=group.children[0],g=mesh.geometry;
  assert(mesh.material.positionNode&&mesh.material.vertexColors);
  const {position,uv,color,normal}=g.attributes;
  assert(uv&&color&&normal);
  assert(Math.hypot(group.position.x-x,group.position.z-z)<.01);
  const ranges=[];
  for(const distance of [650,365,0]){
    await owner.prepare({x:x+distance,z});
    assert(group.visible);
    ranges.push(g.drawRange.count/3);
  }
  assert.equal(g.index.count/3,ranges.at(-1));
  assert(ranges[0]<13000&&ranges[0]<ranges[1]&&ranges[1]<26000&&ranges[1]<ranges[2]&&ranges[2]<37000);
  assert(bytes<512*1024);
  // Check all imported vertices against the nearest five-metre interval.
  // The drains are flush with the shoulder. Require full clearance for
  // the over-road frames, including where the grade changes at the piers.
  let margin=Infinity,headroom=Infinity,drains=0,ropes=0,shared=0;
  const wireNormals=new Map();
  for(let i=0;i<position.count;i++){
    const a=position.getX(i),b=position.getZ(i),height=position.getY(i);
    const index=mid+Math.floor((a*p[k+4]+b*p[k+5])/5);
    let dist=Infinity,h;
    for(let j=index-1;j<=index+1;j++){
      const u=(road.start+j)*8,dx=p[u+8]-p[u],dz=p[u+10]-p[u+2];
      const ax=a+x-p[u],az=b+z-p[u+2];
      const t=Math.min(1,Math.max(0,(ax*dx+az*dz)/(dx*dx+dz*dz)));
      const d=Math.hypot(ax-t*dx,az-t*dz);
      if(d>=dist)continue;
      dist=d;
      h=height-.055-(p[u+1]+t*(p[u+9]-p[u+1]));
    }
    assert(Number.isFinite(dist)&&Number.isFinite(h));
    if(uv.getX(i)>.01){
      ropes++;
      // Material/colour splits may duplicate a cable vertex. Its screen
      // coverage expansion must follow the same normal on both faces.
      const key=[a,height,b].join(','),other=wireNormals.get(key);
      if(other!==undefined){
        const dot=normal.getX(i)*normal.getX(other)+normal.getY(i)*normal.getY(other)+normal.getZ(i)*normal.getZ(other);
        assert(dot>.999,'Cable edge would open in the distance');
        shared++;
      }else wireNormals.set(key,i);
    }
    if(h>.1&&h<5)margin=Math.min(margin,dist);
    if(dist<3.15&&h>0)headroom=Math.min(headroom,h);
    if(dist<3.35&&dist>=3.15&&h>0&&h<.08)drains++;
  }
  assert(margin>3.6&&headroom>12&&headroom<18,JSON.stringify({margin,headroom}));
  assert(drains>100&&ropes>1000&&shared>100);
  await owner.prepare({x:0,z:0});
  assert(!group.visible);
  await owner.prepare(start);
  assert(group.visible&&requests===1);
  let disposed=0;
  g.addEventListener('dispose',()=>disposed++);
  owner.dispose();
  assert.equal(world.scene.children.length,0);
  assert.equal(disposed,1);
  offline=true;
  const fallback=createHeadlandModels(world);
  const warn=console.warn;
  let warning='';
  try{
    console.warn=msg=>{warning=msg;};
    await fallback.prepare(start);
  }finally{console.warn=warn;fallback.dispose();}
  assert.match(warning,/causeway piers/);
  const recovered=atlas.supportsNear(x,z,230,()=>-8);
  assert.equal(recovered.length-supports.length,5);
  console.log({bytes,requests,ranges,margin,headroom,drains,ropes,shared,restored:recovered.length-supports.length});
}finally{globalThis.fetch=originalFetch;}
