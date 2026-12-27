// Exercise real fitted rigs in Node. Texture decoding uses a stand-in.
// Compare both sides of the seat after restoring in the middle of a gesture.
import {Scene,PerspectiveCamera,Group,Vector3} from 'three';
import {createLifts} from '../src/narrative/v7/riders.js';
import {fresh,read,timeline} from '../src/narrative/v7/director.js';
import {readFileSync} from 'node:fs';
import {setTimeout as nap} from 'node:timers/promises';
import assert from 'node:assert/strict';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
const fetchBlob=globalThis.fetch;
globalThis.fetch=async url=>{
  if(url.startsWith('blob:nodedata:'))return fetchBlob(url);
  assert.match(url,/^\/assets\/(phone|narrative)\/people\/(teacher|fisherman)\.glb$/);
  const b=readFileSync(new URL('../public'+url,import.meta.url));
  return {ok:true,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
};
async function load(s,mobile) {
 const scene=new Scene(),camera=new PerspectiveCamera(76,16/9,.095,48000),cabin=new Group();
 const site={x:-2,y:0,z:-1,heading:0};
 scene.add(cabin);
 const f={dt:.05,active:true,mode:'cockpit',speed:0,grounded:true,position:cabin.position,heading:site.heading};
 const stage=createLifts({
   flags:{v7:true,passenger:true},world:{mobile,groundHeightAt(){return 0;}},
   scene,camera,cockpit:{cabin},places:{site:()=>site},sound:{fx(){}},
   physics:{vehicle:{setPassengerLoad(){}},drivetrain:{handling:{steer:0,forwardG:0}}}
 });
 function tick(t){
   stage.update(s,f,t,0,{quiet:true,stopped:true});
   scene.updateMatrixWorld(true);
 }
 tick(s.elapsed);
 for(let i=0;i<600&&stage.status.phase==='loading';i++)await nap(25);
 assert.equal(stage.status.phase,'riding');
 const bone=n=>cabin.getObjectByName('Bip01_'+n).getWorldPosition(new Vector3());
 return {at(t){tick(t);return ['L_Hand','R_Hand','R_Finger02','R_Finger22','R_Finger42'].map(bone);},free:stage.dispose};
}
for(const [who,at,mobile] of [['Clara',724.2,false],['Arthur',1112.69,true]]){
 const s=fresh(),clock=timeline(s);
 clock.advance(724.2,{accept:'B1',affinity:'Clara'});
 if(who==='Arthur')clock.advance(at-724.2,{accept:'B3'});
 const hold=who==='Clara'?48:55;
 clock.advance(hold-.2);
 const run=await load(s,mobile),before=run.at(s.elapsed);
 clock.advance(1.1);
 const middle=run.at(s.elapsed),midSave=read(JSON.stringify(s));
 clock.advance(1.9);
 const after=run.at(s.elapsed),saved=read(JSON.stringify(s));
 run.free();
 assert.ok(midSave&&saved);
 const reloaded=await load(midSave,mobile),during=reloaded.at(midSave.elapsed);
 const recovered=reloaded.at(saved.elapsed),later=reloaded.at(at+105);
 const max=(a,b)=>Math.max(...a.map((p,i)=>p.distanceTo(b[i])));
 assert.ok(before[0].distanceTo(after[0])<.00001);
 assert.ok(before[1].distanceTo(after[1])>.03);
 assert.ok(max(middle,during)<.00001);
 assert.ok(max(after,recovered)<.00001);
 assert.ok(max(after,later)<.00001);
 console.log(who,mobile?'phone':'desktop','gesture and mid-move save restored');
 reloaded.free();
}
