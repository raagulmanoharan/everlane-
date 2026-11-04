import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createWetRoadMask,WET_ROAD_MASK} from '../src/wet-road-mask.js';
import {collectLightFixtures} from '../src/light-fixtures.js';
import {createNightLighting} from '../src/night-lighting.js';
import {groundSurfaceParameters,roadSurfaceCoordinates} from '../src/surfaces.js';
import {authoredRoadCellsNear} from '../src/authored-road-surfaces.js';

let countyQueries=0;
const splitWorld={county:{cellsNear:()=>{countyQueries++;return [{id:'county-only'}];}},authored:()=>({near:()=>[]})};
assert.equal(authoredRoadCellsNear(splitWorld,0,0).length,1);
assert.deepEqual(authoredRoadCellsNear(splitWorld,0,0,128,{includeCounty:false}),[]);
assert.equal(countyQueries,1,'campus reflection query must not repeat the county profile build');

// A crossing away from x=0 has two crowned/graded physical surface levels and
// an unrelated unpaved track. The reflection mask must represent their actual
// plane at each point, not whichever road is nearest in world Z.
const ox=-8048,oz=-21136;
const quad=(id,x0,x1,z0,z1,y,surface='asphalt')=>({id,surface,points:[[x0,y(x0,z0),z0],[x1,y(x1,z0),z0],[x0,y(x0,z1),z1],[x1,y(x1,z1),z1]]});
const ground=(x,z)=>35+(x-ox)*.02+(z-oz)*.03,upper=(x,z)=>47+(x-ox)*.04;
const cells=[quad('bottom',ox-7,ox+7,oz-100,oz+100,ground),quad('top',ox-100,ox+100,oz-6,oz+6,upper),quad('dirt',ox+25,ox+32,oz-100,oz+100,()=>35,'dirt')];
let queries=0;
const world={county:{cellsNear(){queries++;return cells;}}};
const mask=createWetRoadMask(world),position=new THREE.Vector3(ox,37,oz);
const match=(x,y,z)=>{
 const {side,metres}=WET_ROAD_MASK,spacing=metres/side,[a,b]=mask.state.origin;
 const ix=Math.floor((x-a)/spacing-.5),iz=Math.floor((z-b)/spacing-.5),data=mask.texture.image.data;
 for(let layer=0;layer<2;layer++){
  let yes=true;
  for(const [dx,dz]of [[0,0],[1,0],[0,1],[1,1]]){
   const cx=ix+dx,cz=iz+dz;
   if(cx<0||cz<0||cx>=side||cz>=side){yes=false;break;}
   const k=((layer*side+cz)*side+cx)*4;
   const py=data[k]+data[k+1]*(x-(a+(cx+.5)*spacing))+data[k+2]*(z-(b+(cz+.5)*spacing));
   if(!data[k+3]||Math.abs(y-py)>=.13){yes=false;break;}
  }
  if(yes)return true;
 }
 return false;
};
try{
 mask.update(position,true);
 assert(match(ox,ground(ox,oz),oz),'ground road survives an overhead crossing');
 assert(match(ox,upper(ox,oz),oz),'upper road reflects at its own elevation');
 assert(!match(ox,41,oz),'empty air between decks cannot reflect');
 assert(match(ox+40,upper(ox+40,oz),oz),'transverse road works far from the old trunk');
 assert(match(ox,ground(ox,oz+40),oz+40),'longitudinal road retains its actual slope');
 assert(!match(ox+10,ground(ox+10,oz+40),oz+40),'roadside soil cannot enter the mask');
 assert(!match(ox+28,35,oz+40),'dirt track cannot acquire polished asphalt SSR');
 assert(!match(ox,ground(ox,oz)-1,oz),'soil below raised pavement does not reflect');
 const version=mask.texture.version,updates=mask.state.updates,count=queries;
 for(let i=0;i<120;i++)mask.update(position);
 assert.equal(mask.texture.version,version);assert.equal(mask.state.updates,updates);assert.equal(queries,count,'stationary frames do not resample the atlas');
 assert.equal(mask.state.bytes,2*1024*1024);assert.equal(mask.state.stagingBytes,2*1024*1024);
 position.x+=1000;mask.update(position);await mask.settle(position);
 assert(!match(ox,35,oz),'a distant jump publishes a fresh bounded mask');
 assert.equal(mask.state.updates,updates+1);
 let disposed=false;mask.texture.addEventListener('dispose',()=>disposed=true);mask.dispose();assert(disposed);
}finally{mask.dispose();}

const districtWorld={surfaceContext:()=>({clearance:(x,z,options)=>{assert.equal(options.height,0);assert.equal(options.includeSupports,false);return 2.3;}}),regionAt:(z,x)=>({weights:{mountain:x>0?.7:0}})};
const east=groundSurfaceParameters(districtWorld,20,300),west=groundSurfaceParameters(districtWorld,-20,300);
assert(Math.abs(east[0]-10.4)<1e-9);assert.equal(east[1],.7);
assert(Math.abs(west[0]-10.4)<1e-9);assert.equal(west[1],0);

// Two curved road cells share an angled cross-section. Centre-chord projection
// disagrees at this edge; every clipped road/shoulder vertex must instead keep
// the same material lane coordinate on both sides, including extrapolation.
const a={width:6.4,points:[[3.2,0,0],[-3.2,0,0],[4.5,0,8],[-1.5,0,10]]};
const b={width:6.4,points:[a.points[2],a.points[3],[8.2,0,15],[3.2,0,19]]};
for(const u of [-.15,0,.07,.25,.5,.79,1,1.15]){
 const x=a.points[2][0]*(1-u)+a.points[3][0]*u,z=a.points[2][2]*(1-u)+a.points[3][2]*u;
 const left=roadSurfaceCoordinates(a,x,z),right=roadSurfaceCoordinates(b,x,z);
 assert(Math.abs(left[0]-right[0])<1e-8,'material lane coordinate is continuous across a curved join');
 assert(Math.abs(left[0]-(1-2*u)*3.2)<1e-8);assert.equal(left[1],3.2);
}
for(const u of [.12,.4,.88])for(const t of [.09,.52,.93]){
 const x=(1-t)*(a.points[0][0]*(1-u)+a.points[1][0]*u)+t*(a.points[2][0]*(1-u)+a.points[3][0]*u);
 const z=(1-t)*(a.points[0][2]*(1-u)+a.points[1][2]*u)+t*(a.points[2][2]*(1-u)+a.points[3][2]*u);
 assert(Math.abs(roadSurfaceCoordinates(a,x,z)[0]-(1-2*u)*3.2)<1e-8,'clipped interior vertices retain their road-relative lane coordinate');
}

// Existing bounce allocation must include county city and village facades.
const city={id:'city',fogTown:true,countyDistrict:'mere',type:'apartment',x:0,y:0,z:14,width:12,depth:8,height:40,angle:0};
const group=new THREE.Group();group.userData.buildings=[city];group.userData.streetLamps=[{id:'street',headX:0,headY:6,z:2,y:0}];
const w={streamRevision:1,chunks:new Map([['0,0',{group}]])};
assert.equal(collectLightFixtures(w).homes[0],city,'city slabs enter the same facade receiver list as homes');
const scene=new THREE.Scene(),lights=createNightLighting(scene,w);
try{
 lights.update(0,new THREE.Vector3(0,1,0),{daylight:0,mist:.8,cloudCover:.95,elapsed:100});
 assert(lights.state.frontageSources.some(s=>s.role==='bounce'&&s.intensity>0),'nearby lit city wall receives reflected fill');
 assert.equal(lights.state.totalCapacity,12);assert.equal(lights.state.shadowMaps,0);
 assert.equal(scene.children.filter(o=>o.isLight).length,12,'no light is added for a new facade');
}finally{lights.dispose();}
console.log('County material/light checks passed: local multilevel masks, actual slopes, unpaved/air/soil exclusions, cached uploads, county ground attributes, city bounce and fixed light pool.');
