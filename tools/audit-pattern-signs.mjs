// Read-only reproduction of navigation content at two different clue addresses.
// Records the historical defect or its repair; never overwrites dated evidence.
// This is not a rendering or human-readable-at-speed test.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {World} from '../src/world.js';
import {readAtlas} from './world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {surveyDirections,surveyAddress} from '../src/survey-wayfinding.js';

globalThis.document={createElement(){
  const canvas={width:0,height:0,printed:[]};
  const context=new Proxy({fillText:text=>canvas.printed.push(String(text))}, {
    get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true),
  });
  canvas.getContext=()=>context;return canvas;
}};
const atlas=readAtlas();
const texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{
  county:atlas,route:createCountyRoute(atlas),seed:atlas.manifest.seedNumber,size:64,
  stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,
  surfaceUniforms:{surfaceSnow:{value:0}},
});
const local=atlas.manifest.clues.find(c=>c.id==='keeper_pier:billboard');
const remote=atlas.manifest.clues.find(c=>c.id==='county-reference:keeper_pier');
const plan=world.authored().plan('keeper_pier');
function printedFaces(group){
  const faces=[];
  group.traverse(o=>{if(o.material?.userData?.surveyPrint||o.material?.userData?.surveyReference)faces.push(o.material.map);});
  return faces;
}
const results=[];
for(const order of [[local,remote],[remote,local]]){
  const renderer=createAuthoredDiscoveryRenderer(world);
  try{
    const first=printedFaces(renderer.buildBillboard(order[0]));
    const second=printedFaces(renderer.buildBillboard(order[1]));
    assert.equal(first.length,2);assert.equal(second.length,2);
    results.push({first:order[0].id,second:order[1].id,
      samePrintedTextureObjects:first.every((t,i)=>t===second[i]),
      firstPrint:first.map(t=>t.image.printed),secondPrint:second.map(t=>t.image.printed),
      distanceForFirstLocation:surveyDirections(world,plan,order[0].z).distance,
      distanceForSecondLocation:surveyDirections(world,plan,order[1].z).distance,
    });
  }finally{renderer.dispose();}
}
const report={
  kind:'Actual production template/content reproduction with recording Canvas context; not a screenshot',
  local:{id:local.id,x:local.x,z:local.z},remote:{id:remote.id,x:remote.x,z:remote.z},
  clueSeparationMetres:Math.hypot(local.x-remote.x,local.z-remote.z),
  remoteDistanceFromTrunkAtSameZ:Math.abs(remote.x-world.roadCenter(remote.z)),
  distanceAlgorithm:'surveyDirections -> routeDistance(world, fromZ, entrance.routeZ); integrates the trunk, not the host highway graph',
  templateKey:'billboard:' + plan.id,
  reproducedSharedPrintDefect:results.every(r=>r.samePrintedTextureObjects&&Math.abs(r.distanceForFirstLocation-r.distanceForSecondLocation)>1000),
  referenceAddress:surveyAddress(plan),
  fixed:results.every(r=>!r.samePrintedTextureObjects&&
    (r.first===remote.id?r.firstPrint:r.secondPrint).every(print=>print.includes(surveyAddress(plan))&&!print.some(s=>/AHEAD|TURN LEFT|TURN RIGHT|RETURN TOWARD/.test(s)))),
  results,
};
texture.dispose();
const out=process.env.SIGN_AUDIT_OUTPUT||'artifacts/pattern-sign-review';
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/billboard-reproduction.json`,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({reproduced:report.reproducedSharedPrintDefect,fixed:report.fixed,separationMetres:report.clueSeparationMetres,results:results.map(({first,second,samePrintedTextureObjects,distanceForFirstLocation,distanceForSecondLocation})=>({first,second,samePrintedTextureObjects,distanceForFirstLocation,distanceForSecondLocation}))},null,2));
