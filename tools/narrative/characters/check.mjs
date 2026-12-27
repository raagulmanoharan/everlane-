/** Renderer-free contract test for the five shipped rigged GLBs.
 * Run node tools/narrative/characters/check.mjs at the repository root.
 * This validates actual CPU-skinned positions and ownership of resources.
 * It does not decode photographs, upload a palette, or run any GPU pass.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {Box3,Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createPerformance} from '../../../src/passenger-performance.js';
import {bindCharacter} from '../../../src/narrative/character.js';
import {bucklePose} from '../../../src/narrative/passenger-cabin.js';
import {applyWindowPose,driverLook,faceDriver,signalDriver,windowOffset} from '../../../src/narrative/passenger-encounter.js';
import {ENTRY_SECONDS} from '../../../src/homecoming.js';

globalThis.self=globalThis;
let bitmaps=0;
globalThis.createImageBitmap=async()=>{bitmaps++;return {width:1,height:1,close(){bitmaps--;}};};

const v=new Vector3();
const ids=['photographer','fisherman','teacher','reluctant','hitchhiker'];
const directory='public/assets/narrative/people/';
const outputs={};
const site=new Vector3(-30383.1774,34.1031,-43337.1013);
const driver=new Vector3(-30395.2205,32.6376,-43298.8663);
const sourceHeading=-.44960852-Math.PI+.51;

function visibleGeometry(man){
  let triangles=0,draws=0;
  const box=new Box3().makeEmpty();
  man.traverseVisible(o=>{
    if(!o.isMesh)return;
    triangles+=o.geometry.index.count/3;
    draws++;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
      box.expandByPoint(v);
    }
  });
  return {triangles,draws,height:box.max.y-box.min.y,box};
}

// Phone skins must use exactly the same bind, weights and geometry as
// their desktop counterparts. Only the packed texture images may differ.
function pairedStreams(bytes) {
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20,end));
  const images = new Set(doc.images.map(i=>i.bufferView));
  assert.equal(doc.skins[0].joints.length,80);
  const {attributes} = doc.meshes[2].primitives[1];
  const tint = doc.accessors[attributes.COLOR_0];
  assert.ok(tint.normalized && tint.componentType===5121 && tint.type==='VEC4');
  assert.equal(tint.count,doc.accessors[attributes.POSITION].count);
  const hash = createHash('sha256');
  for (const [i,view] of doc.bufferViews.entries()) {
    const first = end+8+(view.byteOffset??0);
    assert.ok(first%4===0 && first+view.byteLength<=bytes.length);
    if (!images.has(i)) hash.update(bytes.subarray(first,first+view.byteLength));
  }
  return hash.digest('hex');
}

let shared;
for(const id of ids){
  const bytes=readFileSync(directory+id+'.glb');
  if(id==='photographer'||id==='hitchhiker'){
    const phone = readFileSync('public/assets/phone/people/'+id+'.glb');
    assert.equal(pairedStreams(bytes),pairedStreams(phone),id+' phone/body mismatch');
    assert.ok(bytes.length<(id==='photographer'?1900000:1350000));
    assert.ok(phone.length<(id==='photographer'?1400000:980000));
  }
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  const actions=gltf.animations.map(a=>a.name).sort();
  assert.deepEqual(actions,id==='photographer'?['Lower','Stow']:['teacher','fisherman'].includes(id)?['Stow']:[]);
  const actor=bindCharacter(id,gltf),{man}=actor;
  let bend=0;
  const performance=createPerformance(man,{
    warmHands:false,windowOffset,hailDuration:3.64,askUntil:id==='photographer'?4.15:1.61,
    pose(p,ctx){
      bend=ctx.ask;
      applyWindowPose(p,bend);
      signalDriver(p,ctx.hail);
      actor.pose(p,ctx);
      if(ctx.phase==='riding')bucklePose(p,ctx.t,ctx.internal);
      if(ctx.phase==='riding'&&ctx.t>3)faceDriver(p,1);
    }
  });
  const names=Object.keys(performance.rig.bones).sort();
  assert.equal(names.length,80);
  shared??=names;
  assert.deepEqual(names,shared);
  assert.ok(Math.abs(performance.rig.hip-.845)<.001);
  const pending=new Set();
  man.traverse(o=>{
    if(!o.isMesh)return;
    if(o.isSkinnedMesh){
      assert.equal(o.userData.localSkinAnchor,man.uuid);
      const w=o.geometry.attributes.skinWeight;
      for(let i=0;i<w.count;i++){
        const total=w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i);
        assert.ok(Math.abs(1-total)<.0001,id+' skin weights');
      }
    }
    for(const r of [o.geometry,o.material,o.skeleton,o.material.map,o.material.normalMap]){
      if(!r||pending.has(r))continue;
      pending.add(r);
      const dispose=r.dispose;
      r.dispose=function(){pending.delete(r);return dispose.call(this);};
    }
  });
  const stage=new Group();
  stage.add(man);
  const origin={heading:sourceHeading,point:site};
  const tick=(phase,t,distance)=>{
    const dt=1/30;
    performance.update(dt,phase,t,{origin,wave:phase==='waiting'?1:0,look:phase==='riding'&&t>3?driverLook:0,voice:.22});
    actor.update(dt,{phase,t,distance,ask:bend,smile:phase==='riding'?.6:0});
    stage.updateMatrixWorld(true);
  };
  const tiers=[];
  for(const [distance,min,max] of [[80,1000,2000],[site.distanceTo(driver),4000,8000],[17,12000,25000]]){
    for(let i=0;i<8;i++)tick('waiting',i/30,distance);
    const {box,height,draws,triangles}=visibleGeometry(man);
    assert.ok(height>1.50&&height<2.12,id+' actor height '+height);
    assert.ok(Math.abs(box.min.y-site.y)<.06,id+' sole height');
    assert.ok(box.distanceToPoint(site)<.06,id+' roadside world position');
    assert.ok(triangles>=min&&triangles<=max,id+' LOD '+distance+'m');
    tiers.push([triangles,draws,+height.toFixed(3)]);
  }
  stage.position.copy(driver);
  stage.rotation.y=-.442;
  const walk=performance.plan(new Vector3(-2.75,.038,.16),-2.63);
  for(let i=0;i<(walk+4.15)*30;i++)tick('approach',i/30,2);
  for(let i=0;i<ENTRY_SECONDS*30;i++)tick('entry',i/30,2);
  for(let i=0;i<145;i++)tick('riding',i/30,2);
  const point=name=>stage.worldToLocal(man.getObjectByName(name).getWorldPosition(new Vector3()));
  const head=point('Bip01_Head');
  assert.ok(head.x<-.35&&head.x>-.53&&head.y<1.16&&head.y>1.04);
  if(['photographer','fisherman','teacher'].includes(id)){
    assert.ok(point('Case').distanceTo(new Vector3(-.665,id==='photographer'?.3955:.475,-.59))<.002);
  }
  if(id==='photographer'){
    const position=point('Reflex');
    assert.ok(position.distanceTo(new Vector3(-.403,.769,-.288))<.002);
    const camera=man.getObjectByName('Reflex');
    const thumb=camera.worldToLocal(man.getObjectByName('Bip01_R_Finger02').getWorldPosition(v));
    assert.ok(thumb.distanceTo(new Vector3(.054,.044,.014))<.031,'Advance lever reach');
    for(let i=0;i<50;i++)tick('riding',5+i/30,2);
    assert.ok(position.distanceTo(point('Reflex'))<.0001,'The camera must stay down');
  }
  for(let i=Math.floor(ENTRY_SECONDS*30);i>=0;i--)tick('entry',i/30,2);
  actor.dispose();
  actor.dispose();
  assert.equal(man.parent,null);
  assert.equal(pending.size,0,id+' resources retained');
  assert.equal(bitmaps,0,id+' image retained');
  outputs[id+'.glb']={
    bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),actions,
    surfaces:Object.fromEntries(tiers.map(([triangles,draws],i)=>[['far','medium','near'][i],{triangles,draws}]))
  };
  console.log(id,bytes.length,'bytes · [triangles, draws, height (m)] far / medium / near',tiers);
}
const provenance={
  source:'microsoft/Microsoft-Rocketbox',
  revision:'0943055db6ec570bcef9f2c8b41c9e5467c808f9',
  license:'MIT',
  notice:directory+'LICENSE.txt',
  sources:{
    body_and_bind:'Male_Adult_03 (tools/homecoming/source.json)',
    teacher_head:'Female_Adult_07 (public/assets/june/provenance.json)',
    reluctant_and_hitchhiker_heads:'Male_Adult_07 (public/assets/anonymous-driver/provenance.json)',
    live_motion:'tools/homecoming/motion-sources.json'
  },
  authoring:'tools/narrative/characters/cast.py',
  changes:'Fitted skins, facial changes, cloth, hair, held objects, prop animation and distance meshes',
  v6Fit:{
    actors:['photographer.glb','hitchhiker.glb'],authoring:'tools/narrative/characters/fit_gnm.py',
    source:'google/gnm-v4',revision:'8d61589a34a9d2edbaf29a36bf280421f3aab632',
    license:'Apache-2.0',notice:directory+'CAST-NOTICE.txt',
    changes:'Rest-face fit, region tint, hairline and skinned collar. Phone shares the same geometry.'
  },
  outputs
};
if(process.argv.includes('--manifest')){
  writeFileSync('docs/elsewhere-narrative/progress/cast.json',JSON.stringify(provenance,null,2)+'\n');
}else{
  assert.deepEqual(JSON.parse(readFileSync('docs/elsewhere-narrative/progress/cast.json','utf8')),provenance,'Review and record any intentional cast change with --manifest');
}
