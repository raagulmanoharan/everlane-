import assert from 'node:assert/strict';
import * as THREE from 'three';
import fs from 'node:fs';
import {World} from '../src/world.js';
import {getBarrierCells} from '../src/roadside.js';
import {createRecoveryTransition} from '../src/recovery-transition.js';
import {createPhysics} from '../src/physics.js';
const make=seed=>Object.assign(Object.create(World.prototype),{seed,size:64});
let worstAbove=0,worstBelow=0,bridgeCells=0;
for(const seed of [1,42,-379914100]){
 const w=make(seed);
 for(let z=-12000;z<1500;z+=12){const half=w.roadHalfWidth(z);if(w.bridgeAt(z))continue;for(const d of [-half,0,half]){const x=w.roadCenter(z)+d,delta=w.groundHeightAt(x,z)-w.roadSurfaceAt(x,z);worstAbove=Math.max(worstAbove,delta);worstBelow=Math.min(worstBelow,delta);assert(Math.abs(delta)<.055,`ground must support asphalt: ${JSON.stringify({seed,z,d,delta})}`);}}
 const bridge=w.bridgeAt(seed===42?-6200:seed===1?1400:-6926);assert(bridge);
 const cells=getBarrierCells(w,bridge.start-20,bridge.end+20).filter(c=>!c.branch);
 for(const side of [-1,1]){const run=cells.filter(c=>c.side===side);for(let i=1;i<run.length;i++){const a=run[i-1],b=run[i];assert.equal(a.z1,b.z0);assert(Math.abs(a.x1-b.x0)<1e-7,'rail must not jump at bridge landing');assert(Math.abs(a.y1-b.y0)<1e-7,'rail bases must join');}for(const c of run){assert(Math.abs(c.x0-w.roadCenter(c.z0))<w.roadHalfWidth(c.z0)+1.5);assert(c.y0>=w.roadHeight(c.z0)-.06);}bridgeCells+=run.length;}
 const group=new THREE.Group();group.userData.ownedGeometries=[];w.concreteMaterial=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});w.createLakeBridge(0,(bridge.start+bridge.end)/2,group);
 for(const mesh of group.children){const n=mesh.geometry.attributes.normal;for(let i=0;i<n.count;i++){const length=Math.hypot(n.getX(i),n.getY(i),n.getZ(i));assert(length>.99&&length<1.01,'bridge faces require finite unit normals, never cancelling double-wound triangles');}mesh.geometry.dispose();}w.concreteMaterial.dispose();
}
let moved=0,opacity=0,ready=false;
const fade=createRecoveryTransition({relocate(){assert.equal(opacity,1);moved++;},ready:()=>ready,onOpacity:v=>opacity=v});
assert(fade.request('water'));assert(!fade.request('manual'));
for(let i=0;i<4;i++)fade.update(.1);assert.equal(moved,0);assert(opacity>0&&opacity<1);
fade.update(.1);assert.equal(opacity,1);assert.equal(moved,0,'black frame precedes relocation');fade.update(.1);assert.equal(moved,1);
for(let i=0;i<20;i++)fade.update(.1);assert.equal(fade.state.phase,'hold');assert.equal(opacity,1,'unready scenery remains concealed');
ready=true;for(let i=0;i<12;i++)fade.update(.1);assert(!fade.active);assert.equal(opacity,0);assert.equal(moved,1);
const cfg=JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig;
const flat={heightAt:()=>0,roadCenter:()=>0,roadSurfaceAt:()=>0,roadHalfWidth:()=>8};
const car=await createPhysics(flat,0,0,cfg,{deferRecovery:true});for(let i=0;i<120;i++)car.step(1/60,new Set());
car.body.setRotation({x:0,y:0,z:1,w:0},true);
// Time the existing 1.2 s grounded rollover threshold from chassis contact,
// rather than including the fall from the upright suspension height.
let roofContact=false,airborneFall=false,rolloverFrames=0;
for(;rolloverFrames<180&&!car.recovery.pending;rolloverFrames++){
 car.step(1/60,new Set());
 if(car.vehicle.hasGroundContact()&&car.drivetrain.handling.groundedWheels===0)roofContact=true;
 if(!car.vehicle.hasGroundContact()){airborneFall=true;assert(!car.recovery.pending,'the short airborne fall must not trigger recovery');}
 if(car.recovery.tiltSeconds<=1.2)assert(!car.recovery.pending,'rollover delay must not be shortened');
}
assert(airborneFall&&roofContact,'exercise roof contact after an airborne fall');
assert(car.recovery.pending);assert(car.recovery.tiltSeconds>1.2&&car.recovery.tiltSeconds<1.2+1/30,'recover promptly after grounded delay');assert.equal(car.recovery.reason,'rollover');assert.equal(car.recovery.count,0);car.completeRecovery();assert.equal(car.recovery.count,1);
for(let i=0;i<120;i++)car.step(1/60,new Set());
// A severe swerve must not overturn a grounded car; the wheels retain suspension.
car.body.setLinvel({x:0,y:0,z:-22},true);let minimumUp=1;
for(let i=0;i<360;i++){car.step(1/60,new Set(i<150?['left']:['right']));const q=car.body.rotation();minimumUp=Math.min(minimumUp,1-2*(q.x*q.x+q.z*q.z));assert(!car.recovery.pending);}
assert(minimumUp>.7);car.requestRecovery('manual');assert(car.recovery.pending);car.completeRecovery();assert.equal(car.recovery.count,2);car.dispose();
const result={passed:true,worstAbove,worstBelow,bridgeCells,minimumUp,fade:'out / black hold / in',blackBridgeNormals:'unit normals'};fs.writeFileSync('artifacts/road-safety-tests.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
