import assert from 'node:assert/strict';
import {createDiscoveryPlanner,districtCampaign,DISCOVERY_LIMITS} from '../src/discovery-plan.js';
const fixtures=[];
for(let i=-80;i<80;i++)for(const [j,type]of ['viewpoint','roadside_cafe','village'].entries()){
 const z=(i+.5)*2400+(j-1)*600,id=`host:${i}:${j}`;
 fixtures.push({id,type,z,elements:[{id:id+':fixture',kind:j===0?'overlook':j===1?'cafe':'bus_shelter',z:z+8,side:1,offset:j===2?13:24},...(j===0?[{id:id+':pad',kind:'pull_off',z,side:1,offset:24,length:30}]:[])]});
}
const options={placesNear:(z,r)=>fixtures.filter(p=>Math.abs(p.z-z)<=r+100),buildingLotsNear:(z,r)=>fixtures.filter(p=>p.type==='roadside_cafe'&&Math.abs(p.z-z)<=r).map(p=>({id:p.id+':lot',index:p.id,routeZ:p.z,type:'cafe',x:27,z:p.z,width:12,depth:8,angle:Math.PI/2,colliders:[{center:[0,2,0],halfExtents:[6,2,4]}]})),groundHeightAt:(x)=>10-Math.max(0,x-34)*.12};
const a=createDiscoveryPlanner('care-and-return',options),b=createDiscoveryPlanner('care-and-return',options),expected=[];
for(let i=-70;i<70;i++){const e=a.cell(i);if(e)expected.push(e);}
assert(expected.length>25&&expected.length<110);assert.equal(new Set(expected.map(e=>e.family)).size,3);assert.equal(new Set(expected.map(e=>e.kind)).size,3);
for(const e of expected){assert.equal(e.y,10);if(e.kind==='survey_rest')assert(e.outlook.y<e.y-3);assert(e.x>12);assert(e.radius<=DISCOVERY_LIMITS.maxRadius);const campaign=districtCampaign('care-and-return',fixtures.find(p=>p.id===e.placeId).z);assert.equal(e.districtId,campaign.id);assert.equal(Math.floor(e.posterIndex/8),['survey','hospitality','lost_found'].indexOf(e.family));if(e.hostType!=='viewpoint')assert.equal(e.family,campaign.family);assert(a.near(e.z,2).some(q=>q.id===e.id));}
for(let i=1;i<expected.length;i++)assert(expected[i].z-expected[i-1].z>=DISCOVERY_LIMITS.minSeparation);
for(const e of [...expected].reverse())assert.deepEqual(b.cell(e.cellId),e);
for(let i=200;i<500;i++)a.cell(i);assert(a.cacheSize<=DISCOVERY_LIMITS.cache);for(const e of expected)assert.deepEqual(a.cell(e.cellId),e);
for(const change of [{waterAt:()=>true},{groundHeightAt:(x,z)=>x*3},{regionAt:()=>({grassland:1})}]){
 const denied=createDiscoveryPlanner('care-and-return',{...options,...change});assert.equal(denied.near(0,100000).length,0,'unsafe or deliberately empty contexts must not get props');
}
const viewpoint=fixtures.find(p=>p.type==='viewpoint');
assert(a.candidate(viewpoint),'flat pull-off beside descending terrain has a genuine vista');
const blockedViewpoint={...viewpoint,elements:[...viewpoint.elements,...[0,.34,-.34,.16,-.16].map((f,i)=>({id:`board:${i}`,kind:'notice_board',z:viewpoint.z+f*30,side:1,offset:26}))]};
assert.equal(a.candidate(blockedViewpoint),null,'survey props must not hide behind existing noticeboards');
const cafe=fixtures.find(p=>p.type==='roadside_cafe'&&districtCampaign('care-and-return',p.z).family==='hospitality'),table=a.candidate(cafe);
assert(table);assert.equal(table.rotation,Math.PI*1.5,'table presentation faces out from its host facade');assert(table.x<27-4,'hospitality composition belongs to the front window apron, not the blank rear wall');
assert(Math.abs(table.z-cafe.z)>1.8,'central entrance stays clear');
assert.equal(createDiscoveryPlanner('care-and-return',{...options,groundHeightAt:x=>10+Math.max(0,x-30)*.4}).candidate(viewpoint),null,'cliff-facing viewpoint is rejected');
assert.equal(createDiscoveryPlanner('care-and-return',{...options,groundHeightAt:()=>10}).candidate(viewpoint),null,'flat enclosed viewpoint is not a survey vista');
assert.notDeepEqual(createDiscoveryPlanner('different',options).near(0,30000),a.near(0,30000));assert.throws(()=>a.near(NaN),RangeError);assert.throws(()=>a.near(0,-1),RangeError);assert.throws(()=>a.cell(.5),RangeError);
console.log(JSON.stringify({passed:true,encounters:expected.length,families:[...new Set(expected.map(e=>e.family))],minimumSeparation:DISCOVERY_LIMITS.minSeparation,cacheLimit:DISCOVERY_LIMITS.cache}));
