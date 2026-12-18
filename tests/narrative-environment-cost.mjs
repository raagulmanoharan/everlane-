// Isolated CPU diagnostics. Run separately from route comparisons and
// browser captures. No renderer, no WebGPU timings, no frame cap claims.
import {Scene,PerspectiveCamera,MeshStandardMaterial} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {createPlaces,safeDoorPath} from '../src/narrative/places.js';
import {createVariants} from '../src/narrative/variants.js';
import {roadStation} from '../src/narrative/turnouts.js';

const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
// Distinct material handles preserve production batch counts without
// creating the browser's texture library.
world.buildingKit=Object.fromEntries(['roof','brick','limewash','townGlass'].map(
  name=>[name,new MeshStandardMaterial({name})]));
const scene=new Scene(),camera=new PerspectiveCamera();
const state={elapsed:300,variants:{},phase:'solitude',memories:{roads:[]},evidence:{}};
const frame={dt:1/60,speed:18,wetness:.8,daylight:.6,position:{}};
// In play these plans already exist when the geography adapter is constructed.
world.authored().plan('north_observatory');
const start=performance.now(),places=createPlaces({world,camera});
const variants=createVariants({world,scene,places});
console.log('Setup ms',performance.now()-start);
let costs=[],surveys=0;
function update(){
  const previous=frame.places;
  frame.places=places.update(frame);
  variants.update(frame,state);
  if(frame.places!==previous)surveys++;
}
function sample(f=update){
  const t=performance.now();
  f();
  costs.push(performance.now()-t);
}
function report(name){
  costs.sort((a,b)=>a-b);
  const percentile=p=>costs[Math.min(costs.length-1,Math.floor(p*costs.length))];
  const mean=costs.reduce((total,n)=>n+total,0)/costs.length;
  console.log(JSON.stringify({name,frames:costs.length,surveys,mean,p50:percentile(.50),
    p95:percentile(.95),p99:percentile(.99),max:percentile(1)}));
  costs=[];surveys=0;
}
for(let run=0;run<3;run++){
  for(let j=765;j>1;j--){
    const station=i=>roadStation(county,'coast-feeder-88',i,-1,1.7);
    const a=station(j),b=station(j-1);
    frame.heading=a.yaw;
    for(let k=0;k<26;k++){
      const t=k/26;
      frame.position={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),y:a.y};
      sample();
    }
  }
  report('coast-feeder-88 '+run);
}
const rider=places.site('greywater'),p=rider.stop;
frame.position=p;frame.heading=p.yaw;frame.speed=0;
// Simulate existing collision patch preparation at the driver's location.
world.placeCollidersNear(p.z,96);
camera.position.set(p.x,p.y+1.4,p.z);
camera.lookAt(p.x-90,p.y-5,p.z);
for(let i=0;i<3600;i++)sample();
report('looking seaward');
const pose={...p,heading:p.yaw};
for(let i=0;i<240;i++)sample(()=>safeDoorPath(world,pose,rider));
report('boarding checks');
for(const [key,x,z] of [['house',17817,-48060],['bakery',-10660,-6869],['court',13579,-55130]]){
  frame.position={x,y:1,z};camera.position.set(x,2,z);
  camera.lookAt(x,2,z-1);
  state.variants[key]=true;
  for(let i=0;i<30;i++)sample();
  report(key);
  const visible=scene.children.filter(m=>m.visible);
  let triangles=0,meshes=0;
  for(const root of visible)root.traverse(m=>{
    if(m.isMesh){meshes++;triangles+=m.geometry.index.count/3;}
  });
  console.log({key,triangles,meshes});
}
variants.dispose();places.dispose();
for(const m of Object.values(world.buildingKit))m.dispose();
