// Node workload census, no renderer or timing assumptions. Can also be copied
// into tools/world on the previous release to measure identical starting poses.
import fs from 'node:fs';
import {readAtlas} from './read-atlas.mjs';
import {World} from '../../src/world.js';
import {createCountyRoute} from '../../src/county-route.js';
import {createPhysics} from '../../src/physics.js';
import {ColliderDesc} from '../../src/vehicle-jolt.js';
import {DRIVE_STARTS,driveStartPose} from '../../src/drive-starts.js';
import {roadSedanConfig} from '../../src/vehicle-handling.js';
let calls=0,triangles=0,patches=0;
const trimesh=ColliderDesc.trimesh;
ColliderDesc.trimesh=(v,i,t)=>{patches++;triangles+=i.length/3;return trimesh(v,i,t);};
if(process.argv.includes('--drive')){
  // Use the full control-driven test without changing its time slicing.
  await import('../../tests/peninsula-driving.mjs');
  console.log(JSON.stringify({patches,triangles,mean:triangles/patches}));
}else{
  await census();
}
async function census(){
  const county=readAtlas(),world=Object.assign(Object.create(World.prototype),
    {county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64});
  const config=roadSedanConfig(JSON.parse(fs.readFileSync('public/assets/uploaded-car-surfaces.json')).vehicleConfig);
  const detail=fs.existsSync(new URL('../../src/road-corridor.js',import.meta.url))
    ?(await import('../../src/road-corridor.js')).needsGroundDetail:()=>true;
  world.heightAt=(...args)=>{calls++;return World.prototype.heightAt.apply(world,args);};
  const rows=[];
  for(const start of DRIVE_STARTS){
    const {x,z}=driveStartPose(county,start,1);
    calls=triangles=0;
    const physics=await createPhysics(world,x,z,config,{deferRecovery:true});
    const row={start:start.id,heightQueries:calls,meshTriangles:triangles,
      terrainTriangles:physics.collisionStreaming.terrainTriangles??2048,detailTiles:0};
    physics.dispose();
    for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
      if(detail(world,(Math.round(x/64)+i)*64,(Math.round(z/64)+j)*64))row.detailTiles++;
    }
    rows.push(row);
  }
  console.table(rows);
  const total={},median={};
  for(const key of Object.keys(rows[0]).slice(1)){
    const a=rows.map(r=>r[key]).sort((a,b)=>a-b),n=a.length;
    total[key]=a.reduce((sum,x)=>sum+x,0);
    median[key]=(a[(n-1)>>1]+a[n>>1])/2;
  }
  console.log(JSON.stringify({total,median}));
}
