// CPU geometry comparison on the same county road. The Web Worker stand-in
// executes the original EZ Tree builder, with the same packed WebGPU output.
// Geometry capacities and pre-frustum triangle counts do not measure FPS.
import assert from 'node:assert/strict';
import * as T from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {scenicDriveStart} from '../src/drive-starts.js';
import {SCENE_TIERS,PHONE_TIERS} from '../src/performance-policy.js';
import {isWorldReady} from '../src/world-streaming.js';
import {Vegetation,MOBILE_TREE_PAGE_RESIDENCY} from '../src/vegetation.js';
import {generateBotanical} from '../src/botanical-geometry.js';
import {botanicalAppearance} from '../src/botanical-plan.js';
import {buildGrassCover} from '../src/grass-cover.js';
import {tuftProfile} from '../src/groundcover-profile.js';
import {finishBuild} from '../src/cooperative.js';

const county=readAtlas(),seed=county.manifest.seedNumber;
const world=Object.assign(Object.create(World.prototype),{
  county,seed,size:64,route:createCountyRoute(county),greywaterPilot:true,
  matrix:new T.Matrix4(),treeCache:new Map(),buildingCache:new Map(),
  grass:{geometry:new T.PlaneGeometry(),material:new T.MeshBasicMaterial()}
});
const {x,z}=scenicDriveStart(world,'greywater');
const cx=Math.round(x/64),cz=Math.round(z/64),position=new T.Vector3(x,0,z);
const distance=t=>Math.hypot(t.wx-x,t.wz-z);
const roots=[];
for(let i=cx-3;i<=cx+3;i++)for(let j=cz-3;j<=cz+3;j++){
  for(const root of world.treesAt(i,j))if(!root.coverOnly)roots.push(root);
}
roots.sort((a,b)=>distance(a)-distance(b));
assert(roots.length>100&&distance(roots[0])<30);

const worker=globalThis.Worker;
globalThis.Worker=class {
  postMessage({id,detail,options}){
    queueMicrotask(()=>this.onmessage({data:{id,result:generateBotanical(options,detail,{webgpu:true})}}));
  }
  terminate(){}
};
const textureLoader={loadAsync:async()=>new T.Texture()};
async function measure(mobile){
  const scene=new T.Scene(),v=new Vegetation(scene,{seed,mobile,textureLoader});
  try{
    await v.ready;
    const flags=new Map(),range=mobile?PHONE_TIERS[0].trees:SCENE_TIERS[1].trees;
    v.impostors={state:{instances:roots.length},hasCoverage:()=>true,setReady:(id,state)=>flags.set(id,state)};
    v.anchor.copy(position);
    v.setDetailRange(range);
    v.setTrees(roots,{pairDetails:true});
    const jobs=v.pending.size;
    await v.settled();
    const state=v.state;
    assert.equal(state.trees,roots.length);
    assert.equal(state.error,null);
    if(mobile){
      const ready={mobile,size:64,radius:0,vegetation:v,chunks:new Map([[`${cx},${cz}`,{}]])};
      assert(isWorldReady(ready,position));
      assert(v.batches.bytes<=MOBILE_TREE_PAGE_RESIDENCY.limit);
      assert.equal(state.nearInstances,0);
      assert.equal(state.uploads.uncoveredAdmissions,0);
      for(const {t,plan,far,farBark} of v.records.values()){
        const canonical=botanicalAppearance(t,seed);
        assert.equal(plan.seed,canonical.seed);
        assert.equal(plan.height,canonical.height);
        if(distance(t)<32){
          assert(far?.visible&&farBark?.visible,'a roadside tree needs a real crown and trunk');
          assert.equal(flags.get(t.id),2,'the forest atlas knows the same crown is present');
        }
        if(distance(t)>range[3]+40)assert(!plan.options,'unrequested roots avoid cloning a complete genome');
      }
      // A pending upload delays recovery on the phone. A matching, covered
      // fallback is valid, but a card left behind at another site is not.
      const r=v.records.get(roots[0].id),mesh=r.far;
      r.far=null;
      assert(!isWorldReady(ready,position));
      r.budgetHolds={far:{distance:54}};
      assert(isWorldReady(ready,position));
      assert.equal(v.detailHeld(r,'far'),false,'reserve must admit a newly close root');
      v.impostors.hasCoverage=()=>false;
      assert(!isWorldReady(ready,position));
      r.far=mesh;
    }
    return {jobs,nativeTriangles:state.renderedTriangles,pageBytes:state.geometryBytes,visibleNative:state.nearInstances+state.middleInstances};
  }finally{
    v.dispose();
    assert.equal(scene.children.length,0);
  }
}

function grass(mobile){
  world.mobile=mobile;
  const g=world.terrainGeometry(cx*64,cz*64,64,16),batch=finishBuild(buildGrassCover(world,g,cx,cz));
  const data={count:batch.count,capacity:0,bytes:0,besideRoad:0};
  const matrix=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3();
  for(const m of [...batch.children]){
    data.capacity+=m.instanceMatrix.count;
    data.bytes+=m.instanceMatrix.array.byteLength+m.instanceColor.array.byteLength;
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,matrix);
      matrix.decompose(p,q,s);
      const gap=world.roadClearance(cx*64+p.x,cz*64+p.z);
      if(gap>=8)continue;
      const spread=.82*Math.max(s.x,s.z)+.73*s.y+1.40*Math.hypot(matrix.elements[4],matrix.elements[6]);
      assert(spread<=gap+.002,'scaled ribbons must clear the pavement even in wind');
      data.besideRoad++;
    }
    world.recycleGrass(m);
  }
  assert(data.besideRoad>30);
  assert.equal(world.grassPool.get(data.capacity/4).length,4);
  g.dispose();
  return data;
}

try{
  const desktop=await measure(false),phone=await measure(true);
  assert(phone.jobs<desktop.jobs*.6);
  assert(phone.pageBytes<desktop.pageBytes*.5);
  assert(phone.nativeTriangles<desktop.nativeTriangles*.5);
  const initial=grass(false),compact=grass(true);
  assert(compact.bytes<initial.bytes*.60);
  const tuft=tuftProfile(world);
  assert(tuft.start<tuft.end&&tuft.end<tuft.fade[0]&&tuft.fade[0]<tuft.fade[1]);
  assert.equal(tuftProfile({}).indices,18);
  assert.equal(tuftProfile({greywaterPilot:true}).indices,12);
  console.log(JSON.stringify({route:'greywater',roots:roots.length,desktop,phone,grass:{initial,compact}}));
}finally{
  if(worker)globalThis.Worker=worker;else delete globalThis.Worker;
  for(const meshes of world.grassPool?.values()||[])for(const mesh of meshes)mesh.dispose();
  world.grass.geometry.dispose();world.grass.material.dispose();
}
