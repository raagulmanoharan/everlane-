import assert from 'node:assert/strict';
import {Box3,Group,Matrix4,Mesh,OrthographicCamera,PerspectiveCamera,Scene,Vector3} from 'three';
import {registerWalls,streetVisibility,streetOcclusion} from '../src/render/street-occlusion.js';

const ox=-8256,oz=-21376,scene=new Scene(),group=new Group(),mesh=new Mesh();
scene.add(group);group.add(mesh);group.position.set(ox,0,oz);
const chunks=new Map([[42,{group}]]),c=new PerspectiveCamera(70,1.7,.045,48000);
const occ=streetOcclusion(),translation=new Matrix4().makeTranslation(ox,0,oz).elements;
const box=(x,y,z,s=.3)=>new Box3().setFromCenterAndSize(new Vector3(x,y,z),new Vector3(s,s,s));
function update(z=-10){
  c.position.set(ox,3,oz+z);c.updateMatrixWorld();
  occ.update(c,chunks);
  return streetVisibility(c);
}
registerWalls(group,mesh,[[4,0,0,-4,6,0]],ox,oz);
const test=update();
assert(test(box(0,3,10),translation));
assert(!test(box(0,3,-4),translation),'foreground');
assert(!test(box(0,3,0),translation),'crosses plane');
assert(!test(box(7.9,3,10),translation),'edge');
assert(!test(box(0,9,10),translation),'above');
assert(!test(box(0,3,10),new Matrix4().makeRotationY(.2).elements),'rotated');
assert(!streetVisibility(new PerspectiveCamera()),'mirror');
assert(!streetVisibility(new OrthographicCamera()),'sun');
// Independently project the eight corners onto the plane of the facade.
let rejected=0;
for(let x=-24;x<=24;x+=.5)for(let y=-10;y<=14;y+=1)for(const z of [1,5,20,50]){
  const b=box(x,y,z,1.5);
  if(!test(b,translation))continue;
  rejected++;
  for(const i of [b.min.x,b.max.x])for(const j of [b.min.y,b.max.y])for(const k of [b.min.z,b.max.z]){
    const t=10/(k+10);
    assert(t>0&&t<1&&Math.abs(i*t)<4&&Math.abs((j-3)*t)<3);
  }
}
assert(rejected>100);
occ.clear(c);assert(!streetVisibility(c));
assert(!update(.1),'back face');
assert(!update(-.035),'inside near plane');
for(const [obj,key,bad] of [[group,'visible',false],[mesh,'visible',false],[mesh.material,'depthWrite',false],
  [mesh.material,'transparent',true],[mesh.material,'alphaTest',.3],[mesh.material,'maskNode',{}],
  [group.position,'x',0],[group.scale,'y',2]]){
  const prev=obj[key];obj[key]=bad;assert(!update());obj[key]=prev;
}
group.remove(mesh);assert(!update());
const wings=new Mesh();group.add(wings);
registerWalls(group,wings,[[4,0,0,1,6,0],[-1,0,0,-4,6,0]],ox,oz);
assert(!update()(box(0,3,10),translation),'entrance gap');
assert(update()(box(6,3,10),translation));
group.removeFromParent();assert(!update(),'retired tile');
console.log({rejected});
