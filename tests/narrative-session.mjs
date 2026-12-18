import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {BufferAttribute,Vector3} from 'three';
import {narrativeFlags,firstLaunch,INTRO_KEY} from '../src/narrative/flags.js';
import {createWindowMemory} from '../src/narrative/window.js';
import {createEnding} from '../src/narrative/ending.js';
import {frontDoor} from '../src/homecoming-door.js';

const save=new Map([['everwild.distance','8025']]);
const storage={getItem:key=>save.get(key),setItem:(key,v)=>save.set(key,v)};
const start=query=>{
  const params=new URLSearchParams(query);
  return firstLaunch(narrativeFlags(params),params,storage);
};
for(const q of ['intro=0','opening=0','narrative=0','encounter=homecoming','route=sound','qa=1','destination=meridian'])
  assert.equal(start(q).play,false,q);
const off=narrativeFlags(new URLSearchParams('narrative=0&intro=1'));
assert.equal(Object.values(off).some(Boolean),false);
for(const flag of ['passenger','variants','memory','radio','intro','ending']){
  assert.deepEqual(Object.values(narrativeFlags(new URLSearchParams(flag+'=0'))).filter(v=>!v),[false]);
}
start('qa=1&opening=1').finish();
assert.equal(save.has(INTRO_KEY),false);
assert.equal(start('').play,true);
start('').finish();
assert.equal(start('').play,false);
assert.equal(start('opening=replay').play,true);
assert.equal(save.get('everwild.distance'),'8025');

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const bytes=readFileSync('public/assets/uploaded-car.glb');
const {scene:cabin}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
cabin.updateMatrixWorld(true);
const glass=cabin.getObjectByName('Weather_Glass');
const g=glass.geometry;
const raw=g.attributes.position;
const points=Array.from({length:raw.count},(_,i)=>new Vector3().fromBufferAttribute(raw,i)
  .applyMatrix4(glass.matrixWorld).toArray()).flat();
g.setAttribute('position',new BufferAttribute(new Float32Array(points),3));
g.setAttribute('glassPosition',g.attributes.position.clone());
const initial=g.attributes.position.array.slice(),index=g.index;
let mix;
const foley=[];
const sound={mix:v=>mix=v,foley:name=>foley.push(name)};
const memory=createWindowMemory({cockpit:{cabin},sound});
const tick=(count,waiting=false)=>{for(let i=0;i<count;i++)memory.update({dt:1/60,rain:.8,speed:-16},waiting,0);};
memory.play({physical:false});tick(30);assert.equal(memory.state.open,0);
memory.play({physical:true});tick(53);const stuck=memory.state.open;
tick(25);assert.ok(memory.state.open<stuck);
tick(150);
assert.ok(memory.state.glass&&memory.state.open===1&&mix.sea===1&&mix.speed===57.6);
const onDoor=new Set(index.array.slice(210,222));
for(let i=0;i<raw.count;i++){
  if(onDoor.has(i)&&initial[i*3+1]>1.1)assert.ok(Math.abs(g.attributes.position.getY(i)-initial[i*3+1]+.116)<1e-6);
  else assert.deepEqual(g.attributes.position.array.slice(i*3,i*3+3),initial.slice(i*3,i*3+3));
}
const lip=cabin.getObjectByName('Polished glass edge');
assert.ok(lip.visible&&lip.scale.y>.63&&lip.scale.y<.8);
assert.ok(g.attributes.glassPosition.getY(90)>initial[271]+.1);
tick(60,true);assert.deepEqual(initial,g.attributes.position.array);
assert.deepEqual(initial,g.attributes.glassPosition.array);
assert.equal(lip.visible,false);
const door=frontDoor(cabin);door.set(.85);assert.equal(g.index.count,74*3);
door.dispose();assert.equal(g.index,index);
memory.play({physical:true,final:true});tick(2600);
assert.equal(memory.state.open,0);
assert.deepEqual(foley,['window','window']);
for(const offset of [5,26,41,44]){
  assert.equal(memory.play({physical:true,final:true,offset}),true);
  tick(1);
  if(offset<40)assert.ok(memory.state.open===1&&mix.sea===1&&lip.visible);
  if(offset===41)assert.ok(memory.state.open>.56&&memory.state.open<.59);
  if(offset===44)assert.equal(memory.state.open,0);
  memory.reset();
}
assert.deepEqual(foley,['window','window'],'restored pane should not restart its motor');
memory.play({physical:true});tick(210);memory.reset();
assert.deepEqual(initial,g.attributes.position.array);
assert.equal(memory.state.open,0);assert.equal(lip.visible,false);
memory.dispose();
assert.equal(lip.parent,null);

const btn={addEventListener(){},hidden:false},layer={style:{},firstElementChild:btn,lastElementChild:{classList:{toggle(){}},style:{}},remove(){}};
globalThis.document={createElement:()=>layer};
let rest=0;
const ending=createEnding({sound,app:{append(){}},rest(){rest++;}});
const run=(n,change={},phase='disconnection')=>{
  for(let i=0;i<n;i++)ending.update({active:true,dt:.05,speed:0,grounded:true,...change},{phase});
};
for(const bad of [{speed:8},{active:false},{driving:true},{hazard:true},{grounded:false}])run(140,bad);
assert.equal(rest,0);
run(40);assert.equal(rest,1);assert.ok(ending.locked&&!ending.ready);
run(120);assert.ok(ending.ready&&!btn.hidden);
ending.restore();run(100,{},'reversal');
assert.ok(layer.hidden&&!ending.locked);
ending.titles(7);
ending.update({active:true,dt:.05},{phase:'reversal',finale:{stage:'credits',age:7}});
assert.equal(layer.lastElementChild.textContent,'Mere County');
assert.ok(!layer.hidden&&!ending.locked);
run(350,{},'continued');
assert.ok(layer.hidden&&!ending.locked);
ending.titles();run(540,{},'continued');
assert.ok(layer.hidden&&!ending.locked);
ending.dispose();
console.log('First launch, flags, original glass and hinge, acoustic envelope, parked key and continued play passed.');
