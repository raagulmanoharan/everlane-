import assert from 'node:assert/strict';
import * as THREE from 'three';
import {releaseChunk} from '../src/world-resources.js';
import {World} from '../src/world.js';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {createAuthoredDiscoveryRenderer} from '../src/authored-discovery-renderer.js';
import {isSurveyReference,surveyAddress,surveyDirections} from '../src/survey-wayfinding.js';

globalThis.document={createElement(){
 const canvas={width:0,height:0,printed:[]};
 const context=new Proxy({fillText:text=>canvas.printed.push(String(text))},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 canvas.getContext=()=>context;return canvas;
}};
const county=readAtlas(),texture=new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1);
const world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),seed:county.manifest.seedNumber,size:64,
 stoneTexture:texture,asphaltTexture:texture,gravelTexture:texture,surfaceUniforms:{surfaceSnow:{value:0}}});
const clues=county.manifest.clues.filter(c=>c.kind==='billboard');
const faces=group=>{const result=[];group.traverse(o=>{if(o.material?.userData.surveyPrint||o.material?.userData.surveyReference)result.push(o);});return result;};
const results=[];
for(const reverseOrder of [false,true]){
 const renderer=createAuthoredDiscoveryRenderer(world),order=reverseOrder?[...clues].reverse():clues;
 try{
  // Collision streaming can request any board first; it must not freeze print
  // text to that first location or allocate canvases that aren't visible.
  const coldTextures=renderer.state.sharedTextures;
  for(const c of order)renderer.billboardCollidersFor(c);
  assert.equal(renderer.state.sharedTextures,coldTextures);
  const rendered=new Map();let referenceTexture;
  for(const c of order){
   const group=renderer.buildBillboard(c),ff=faces(group),plan=world.authored().plan(c.siteId);rendered.set(c.id,group);
   assert.equal(ff.length,2);
   if(isSurveyReference(c)){
    for(const face of ff){
     assert(face.material.userData.surveyReference);
     referenceTexture??=face.material.map;assert.equal(face.material.map,referenceTexture);
     assert(face.material.map.image.printed.includes(surveyAddress(plan)));
     assert(!face.material.map.image.printed.some(t=>/AHEAD|BACK|TURN LEFT|TURN RIGHT|RETURN TOWARD/.test(t)));
     const uv=face.geometry.attributes.uv,index=county.manifest.siteIds.indexOf(c.siteId),row=Math.floor(index/2),col=index%2;
     for(let i=0;i<uv.count;i++){
      assert(uv.getX(i)>col*.5&&uv.getX(i)<(col+1)*.5,'reference must show its own atlas column');
      const y=1-uv.getY(i),cell=204.8/referenceTexture.image.height;
      assert(y>row*cell&&y<(row+1)*cell,'reference must show its own destination, not a neighbouring print');
     }
    }
   }else for(const face of ff){
    const direction=face.material.userData.surveyFace?1:-1,expected=surveyDirections(world,plan,c.z,direction);
    assert(face.material.map.image.printed.includes(expected.headline));assert(face.material.map.image.printed.includes(expected.instruction));
   }
  }
  const complete={...renderer.state};
  assert.equal(complete.localBillboardPrints,12,'one directional pair for each actual local clue');
  assert.equal(complete.sharedTextures-coldTextures,24,'distant clues must not add textures to the old 24-print budget');
  for(let trip=0;trip<4;trip++)for(const c of order){
   const again=faces(renderer.buildBillboard(c)),original=faces(rendered.get(c.id));
   assert(again.every((face,i)=>face.material===original[i].material&&face.geometry===original[i].geometry));
  }
  assert.deepEqual(renderer.state,complete,'repeated visits must not grow caches or build geometry');
  // A second local board for the same site still requires its own directions.
  const local=clues.find(c=>c.id==='keeper_pier:billboard'),extra={...local,id:local.id+':extra',z:local.z+500};
  const ff=faces(renderer.buildBillboard(extra)),old=faces(rendered.get(local.id));
  assert.notEqual(ff[0].material.map,old[0].material.map);
  assert(ff[0].material.map.image.printed.includes(surveyDirections(world,world.authored().plan(local.siteId),extra.z).headline));
  const owned=new Set([...rendered.values()].flatMap(faces).map(o=>o.material.map));
  let disposed=0;for(const t of owned)t.addEventListener('dispose',()=>disposed++);
  renderer.dispose();assert.equal(disposed,owned.size,'renderer owns and releases shared/local prints once');
  results.push({reverseOrder,boards:clues.length,localPrintPairs:complete.localBillboardPrints,referenceFaces:complete.referenceFaces,extraTextureCount:complete.sharedTextures-coldTextures,revisitTrips:4});
 }catch(error){renderer.dispose();throw error;}
}
// Drive past each local print twice, with an overlap while chunks turn over.
world.mobile=true;
world.scene=new THREE.Scene();
const mobile=world.authoredRenderer=createAuthoredDiscoveryRenderer(world);
const baseline=mobile.state;
for(let trip=0;trip<2;trip++)for(const clue of clues){
 const a=mobile.buildBillboard(clue),b=mobile.buildBillboard(clue);
 const material=faces(a)[0].material;
 const local=!isSurveyReference(clue);
 let releases=0;
 if(local)material.map.addEventListener('dispose',()=>releases++);
 assert.equal(faces(b)[0].material,material);
 releaseChunk(world,{group:new THREE.Group().add(a)});
 mobile.releaseBillboard(a);
 assert.equal(releases,0);
 assert(material.map.image.width>0);
 releaseChunk(world,{group:new THREE.Group().add(b)});
 assert.equal(releases,Number(local));
 assert.equal(material.map.image.width===0,local);
 assert.equal(mobile.state.sharedTextures,baseline.sharedTextures);
 assert.equal(mobile.state.sharedMaterials,baseline.sharedMaterials);
 assert.equal(mobile.state.localBillboardPrints,0);
}
mobile.dispose();
texture.dispose();console.log(JSON.stringify({passed:true,results}));
