// Exercise the same compressed assets, material and streaming owner as the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {Group,Scene,Texture} from 'three';
import {createSiteDetails} from '../src/site-details.js';
import {ROAD_SITE_ANCHORS} from '../src/road-site-anchors.js';
import {AUTHORED_DISCOVERIES} from '../src/authored-discovery-plans.js';
import {FIELD} from '../src/narrative/v6-route.js';
import {storyPrints} from '../src/narrative/v6-clues.js';

const models=JSON.parse(readFileSync(new URL('../docs/art-direction/site-design/measurements.json',import.meta.url)));
const ids=[...AUTHORED_DISCOVERIES,...ROAD_SITE_ANCHORS,...storyPrints].map(p=>p.id)
  .concat(['cinema','photograph','recruitment','meridian','house']);
assert.equal(ids.length,25);
assert.deepEqual(new Set(Object.keys(models)),new Set(ids));
const scene=new Scene();
const skin=new Texture();
const manager=createSiteDetails({scene,architecture:{surfaces:{metal:{color:skin},concrete:{color:skin}}},
  surfaceUniforms:{surfaceWetness:{value:.81},surfaceSnow:{value:0}}});
const original=globalThis.fetch;
let requests=0,retired=0,finishDisposed=0,shared,packedBytes=0,biggestGeometry=0;
try{
  globalThis.fetch=async(url,{signal})=>{
    requests++;
    assert.match(url,/^\/assets\/site-design\/[a-z_-]+\.glb\.gz$/);
    const file=readFileSync(new URL('../public'+url,import.meta.url));
    assert.equal(file.length,models[url.split('/').pop().split('.')[0]].bytes);
    if(requests<=ids.length)packedBytes+=file.length;
    assert.ok(file.length<100000);
    return new Response(requests%2?file:gunzipSync(file));
  };
  const home={x:0,z:0};
  manager.update(home);
  assert.equal(requests,0,'no eager asset traffic');
  for(const id of ids){
    const root=new Group();
    manager.prepare(id);
    assert.deepEqual(await manager.ready(),[],'preparation must stay private');
    const leave=manager.attach(root,id);
    assert.deepEqual(await manager.ready(),[id]);
    assert.equal(root.children.length,1);
    const [model]=root.children;
    if(!shared){
      shared=model.material;
      shared.addEventListener('dispose',()=>finishDisposed++);
    }
    assert.equal(model.material,shared);
    assert.ok(shared.vertexColors);
    assert.equal(model.isMesh,true);
    const g=model.geometry;
    assert.equal(g.index.count,3*models[id].triangles);
    assert.ok(models[id].triangles<8000);
    assert.equal(g.groups.length,0);
    const {position,normal,uv,color}=g.attributes;
    assert.equal(position.count,models[id].vertices);
    const bytes=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,g.index.array.byteLength);
    biggestGeometry=Math.max(biggestGeometry,bytes);
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      assert.ok(Number.isFinite(x+y+z));
      assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<.001,id+' normal');
      assert.ok(uv.getX(i)>=0&&uv.getX(i)<=1&&uv.getY(i)>=.2&&uv.getY(i)<=1,id+' alloy/wear');
      assert.ok(color.getX(i)+color.getY(i)+color.getZ(i)>0,id+' vertex colour');
      // The projectionist's room and stair must be outside the sight
      // fan from the upper bays. Test the actual shipped Blender mesh.
      if(id==='cinema'&&x>17)assert(z < FIELD.z-FIELD.width/2-.062*x,'booth intersects viewing cone');
      // Reject the first review's catwalk crossing the projected image.
      if(id==='cinema'&&Math.abs(z-FIELD.z)<FIELD.width/2&&Math.abs(y-FIELD.y+FIELD.signY)<FIELD.height/2){
        assert(x<0||x>17,'structure across screen');
      }
    }
    g.addEventListener('dispose',()=>retired++);
    leave();leave();
    assert.equal(root.children.length,0);
  }
  assert.equal(requests,ids.length);
  assert.equal(retired,ids.length);
  assert.equal(finishDisposed,0);
  for(const a of ROAD_SITE_ANCHORS){
    manager.update(a);
    for(let i=0;i<100;i++)manager.update(a);
    assert.deepEqual(await manager.ready(),[a.id]);
    assert.equal(scene.children.length,1);
    assert.deepEqual(scene.children[0].position.toArray(),[a.x,a.y,a.z]);
    assert.equal(scene.children[0].rotation.y,a.yaw);
    manager.update({...a,x:a.x+575});
    assert.deepEqual(await manager.ready(),[a.id]);
    manager.update(home);
    assert.equal(scene.children.length,0);
  }
  assert.equal(requests,ids.length+6);
  // A late download must never leave trim on the empty cottage plot.
  let reply;
  const deferred=new Promise(done=>{reply=done;});
  globalThis.fetch=()=>deferred;
  const release=manager.attach(scene,'house');
  const pending=manager.ready();
  release();
  reply(new Response(readFileSync('public/assets/site-design/house.glb.gz')));
  await pending;
  assert.equal(scene.children.length,0);
  manager.dispose();
  assert.equal(finishDisposed,1);
  console.log(JSON.stringify({models:ids.length,requests,packedBytes,biggestGeometry,retired,finishDisposed}));
}finally{
  globalThis.fetch=original;
  skin.dispose();
}
