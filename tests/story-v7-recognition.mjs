import assert from 'node:assert/strict';
import {practicalLightLevel} from '../src/night-lighting.js';
import {Group,PerspectiveCamera,Scene,Vector3} from 'three';
import {createShore} from '../src/narrative/v7/shore.js';
import {minute,mouth,tunnels,distance} from '../src/narrative/v7/minute.js';
import {fresh,timeline,read} from '../src/narrative/v7/director.js';

const circuits=countyClosing=>['quay','street','beacon'].map(group=>practicalLightLevel({daylight:0,countyClosing},group));
assert.deepEqual(circuits(3282),[.5,1,1]);
assert.deepEqual(circuits(3288),[0,.5,1]);
assert.deepEqual(circuits(3294),[0,0,.5]);
assert.deepEqual(circuits(3340),[0,0,0]);
assert.deepEqual(circuits(undefined),[1,1,1]);
assert.deepEqual(tunnels,[[420,648],[888,mouth]]);
for(let i=1;i<9000;i++){
  assert.ok(distance(i/60)>distance((i-1)/60));
}
for(const t of [36,52,75,89])assert.equal(minute(t).shelter,1);
for(const t of [33,56,73,92])assert.equal(minute(t).shelter,0);
assert.equal(minute(111.99).lamp,0);
assert.equal(minute(113).lamp,1);
assert.equal(minute(149.99).lamp,1);
assert.ok(minute(150).black>.999);
const scene=new Scene(),car=new Group(),cabin=new Group(),world=new Group(),hidden=new Group();
hidden.visible=false;
const camera=new PerspectiveCamera(65,16/9,.1,2000);
camera.position.set(.39,1.24,-.11);camera.rotation.x=-.16;
let wipes=0;
const glazing={wiperMode:'Low',setWiperMode(m){this.wiperMode=m;},recollect(){},control(){wipes++;}};
const film=createShore({scene,car,camera,cockpit:{cabin,glazing}});
scene.add(car,cabin,camera,world,hidden);
for(const t of [6,35,54,74,90,112,119,129,129.5,141,145]){
  const f=minute(t);
  film.update(f,t);
  film.render(()=>{
    scene.updateMatrixWorld();
    const root=scene.getObjectByName('Across the bay');
    assert.ok(root&&cabin.visible&&!world.visible&&!hidden.visible);
    const pt=root.children[0].localToWorld(new Vector3(33,17,-mouth-232)).project(camera);
    if(t>=90&&t<130)assert.ok(Math.abs(pt.x)<.33&&pt.y>.22&&pt.y<.7);
    assert.deepEqual(car.position.toArray(),[0,0,0]);
  });
  assert.ok(world.visible&&!hidden.visible&&!scene.getObjectByName('Across the bay'));
}
assert.equal(wipes,1);
assert.throws(()=>film.render(()=>{throw Error('frame failed');}));
assert.equal(scene.fog,null);
assert.ok(world.visible);
film.dispose();
assert.equal(glazing.wiperMode,'Low');
for(const t of [3449,3524,3560])for(const mode of ['cockpit','third-person']){
  const s=fresh();
  s.camera=mode;
  timeline(s).advance(t);
  const resumed=read(JSON.stringify(s));
  assert.ok(resumed);
  const d=timeline(resumed);let count=0;
  for(let n=0;n<4*(3601-t);n++){
    const line=d.advance(.25).line;
    if(line?.id==='E5-03'&&resumed.offset===0)count++;
  }
  assert.equal(count,1);assert.equal(resumed.camera,mode);assert.equal(resumed.phase,'continued');
}
console.log('Both tunnel mouths, lamp composition, one wipe, failed render and six resume paths passed.');
