// After-only road controls, derived from the admitted county geometry. These
// are not substituted for the ten immutable comparison cameras.
import fs from 'node:fs';
import * as THREE from 'three';
import {readAtlas} from './world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {countyInterchanges} from '../src/county-interchanges.js';
const directory='artifacts/fidelity-execution-2026-11-04';
const original=JSON.parse(fs.readFileSync(directory+'/replay-inputs.json'));
const atlas=readAtlas(),world=Object.assign(Object.create(World.prototype),{county:atlas,seed:atlas.manifest.seedNumber,size:64,route:createCountyRoute(atlas)});
const exit=original.inputs.find(s=>s.id==='03-highway-exit');
const night=original.inputs.find(s=>s.id==='01-city-night');
const inputs=[];
inputs.push({...structuredClone(exit),id:'03-exit-night',comparisonKind:'After-only night control at the original exit viewpoint',weather:{...exit.weather,solarElapsed:night.weather.solarElapsed}});
function roadPose(base,id,{x,y,z,tx,tz,grade=0,address,weather,description}){
  const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(),new THREE.Vector3(tx,grade,tz),new THREE.Vector3(0,1,0)));
  const vehicle=new THREE.Vector3(x,y+(base.vehicle.position[1]-base.baselineSurfaceY),z);
  const camera=new THREE.PerspectiveCamera();camera.position.copy(vehicle).add(new THREE.Vector3(0,3.5,9).applyQuaternion(q));
  camera.lookAt(vehicle.clone().add(new THREE.Vector3(tx*22,1.5,tz*22)));
  return {...structuredClone(base),id,comparisonKind:'After-only '+description,address,baselineSurfaceY:y,elevationMode:'road-relative',weather:weather||base.weather,
    vehicle:{...base.vehicle,position:vehicle.toArray(),quaternion:q.toArray()},
    camera:{...base.camera,position:camera.position.toArray(),quaternion:camera.quaternion.toArray()}};
}
const mouth=countyInterchanges(atlas).near(exit.vehicle.position[0],exit.vehicle.position[2],100).find(q=>q.exit);
const z=mouth.node.z-mouth.flow*80,t=atlas.trunkAt(z),a=atlas.trunkAt(z-2),b=atlas.trunkAt(z+2),length=Math.hypot(b.x-a.x,4);
const tx=(b.x-a.x)/length*mouth.flow,tz=4/length*mouth.flow,x=t.x+mouth.side*t.halfWidth*.48;
inputs.push(roadPose(exit,'03-exit-80m',{x,z,y:world.highwaySurfaceAt(x,z),tx,tz,grade:(b.y-a.y)/length*mouth.flow,address:{type:'trunk',roadId:'trunk',z},description:'incoming legal carriageway 80m before the physical exit split'}));
inputs.push({...structuredClone(inputs.at(-1)),id:'03-exit-80m-night',comparisonKind:'After-only incoming legal carriageway 80m before the physical exit split, at recorded night solar time',weather:{...exit.weather,solarElapsed:night.weather.solarElapsed}});
const road=atlas.roads.get('regional-80');
let index=road.start;
for(let i=road.start;i<road.start+road.count;i++)if(Math.hypot(atlas.points[i*8]-24672.43587,atlas.points[i*8+2]+26119.41018)<Math.hypot(atlas.points[index*8]-24672.43587,atlas.points[index*8+2]+26119.41018))index=i;
const k=index*8,p=atlas.points,surface=atlas.surfacesNear(p[k],p[k+2],64).find(q=>q.road.id===road.id);
const prior=Math.max(road.start,index-1)*8,next=Math.min(road.start+road.count-1,index+1)*8,run=Math.hypot(p[next]-p[prior],p[next+2]-p[prior+2]);
inputs.push(roadPose(exit,'remote-regional-80-cut',{x:p[k],z:p[k+2],y:surface.surfaceY,tx:p[k+4],tz:p[k+5],grade:(p[next+1]-p[prior+1])/run,address:{type:'county',roadId:road.id},description:'worst remaining county rock cutting, selected from the exhaustive earthworks audit'}));
fs.writeFileSync(directory+'/extra-road-inputs.json',JSON.stringify({...original,description:'After-only controls; no matched before image for these poses or night state',inputs},null,2));
console.log(JSON.stringify(inputs.map(s=>({id:s.id,position:s.vehicle.position,description:s.comparisonKind})),null,2));
