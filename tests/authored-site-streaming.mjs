import assert from 'node:assert/strict';
import * as THREE from 'three';
import {updateAuthoredSites,advanceAuthoredSites,authoredSitesReady,cancelAuthoredSitePreparation} from '../src/authored-site-streaming.js';
import {preloadWorld} from '../src/world-streaming.js';

const plan={id:'test',x:0,y:12,z:0,c:1,s:0,angle:0,width:100,depth:100};
const at=distance=>new THREE.Vector3(50+distance,12,0);
function fixture(plans=[plan]){
 const log={slices:0,gardens:0,released:[],cancelled:[],closed:0};
 const world={scene:new THREE.Scene(),streamRevision:0,authored:()=>({near:()=>plans}),
  authoredRenderer:{
   *buildSteps(p){try{for(let i=0;i<5;i++){log.slices++;yield;}const g=new THREE.Group();g.userData.authoredPlants=[{x:2,z:3,size:1}];return g;}finally{log.closed++;}},
   cancelBuild(p){log.cancelled.push(p.id);}
  },
  undergrowth:{*buildGarden(w,group,points){assert.equal(group.parent,null,'partial garden never renders');assert.deepEqual(points,[{x:group.position.x+2,z:3,size:1}]);log.gardens++;yield;}},
  release(instance){log.released.push(instance);instance.group.removeFromParent();}};
 return{world,log};
}

// Start in the existing retention band, finish privately, then publish at the
// unchanged visual distance. The silhouette continues to own the pending site.
{
 const {world,log}=fixture();
 updateAuthoredSites(world,at(381));assert.equal(world.authoredSitePreparation,undefined);
 updateAuthoredSites(world,at(370));assert(world.authoredSitePreparation);assert.equal(log.slices,0);
 assert.equal(authoredSitesReady(world,at(370)),true);
 advanceAuthoredSites(world,at(370),Infinity);
 assert.equal(world.authoredSitePreparation.ready,true);assert.equal(world.scene.children.length,0);
 assert.equal(log.gardens,1);assert.equal(world.streamRevision,0);
 updateAuthoredSites(world,at(250));assert.equal(world.authoredSitePreparation,null);
 assert(world.authoredSiteInstances.has('test'));assert.equal(world.scene.children.length,1);assert.equal(world.streamRevision,1);
 assert.equal(authoredSitesReady(world,at(250)),true);
 updateAuthoredSites(world,at(379));assert.equal(world.scene.children.length,1);
 updateAuthoredSites(world,at(381));assert.equal(world.scene.children.length,0);assert.equal(log.released.length,1);assert.equal(world.streamRevision,2);
}

// A finite deadline cannot drain the whole template, and a return from recovery
// waits for the detailed site that would previously have been built instantly.
{
 const {world,log}=fixture(),original=globalThis.performance;
 updateAuthoredSites(world,at(200));assert.equal(authoredSitesReady(world,at(200)),false);
 let clock=0;
 try{globalThis.performance={now:()=>clock++};advanceAuthoredSites(world,at(200),3);}
 finally{globalThis.performance=original;}
 assert(log.slices>0&&log.slices<5);assert.equal(world.scene.children.length,0);
 cancelAuthoredSitePreparation(world);assert.equal(log.closed,1);assert.equal(log.released.length,1);
 assert.deepEqual(log.cancelled,['test']);assert.equal(world.authoredSitePreparation,null);
}

// Cancellation also releases a fully prepared private group, and a distant
// ready neighbour cannot starve a new site after the player changes direction.
{
 const neighbour={...plan,id:'neighbour',x:600};
 const {world,log}=fixture([plan,neighbour]);
 const initial=new THREE.Vector3(350,12,300),turned=new THREE.Vector3(250,12,100);
 updateAuthoredSites(world,initial);advanceAuthoredSites(world,initial,Infinity);
 assert.equal(world.authoredSitePreparation.plan.id,'neighbour');
 updateAuthoredSites(world,turned);assert.equal(world.authoredSitePreparation.plan.id,'test');
 assert.equal(log.released.length,1);assert.equal(world.scene.children.length,0);
 updateAuthoredSites(world,at(1200));assert.equal(world.authoredSitePreparation,null);
}

// Garden failures cannot leave a half-built object or pooled plant membership
// resident. The next update can retry without retaining its cancelled task.
{
 const {world,log}=fixture();world.undergrowth.buildGarden=function*(){yield;throw Error('garden failed');};
 updateAuthoredSites(world,at(200));
 assert.throws(()=>advanceAuthoredSites(world,at(200),Infinity),/garden failed/);
 assert.equal(world.authoredSitePreparation,null);assert.equal(world.scene.children.length,0);
 assert.equal(log.released.length,1);assert.deepEqual(log.cancelled,['test']);
}

// The preload loop drains authored work even when there are no terrain or
// distant jobs. This fixture deliberately resumes only one step per update.
{
 const {world}=fixture();Object.assign(world,{boundary:()=>({outside:()=>false}),pendingChunks:[],streamCursor:0});
 let updates=0;
 world.update=position=>{
  updates++;updateAuthoredSites(world,position);
  const p=world.authoredSitePreparation;if(!p||p.ready)return;
  const r=p.task.next();if(r.done){p.instance=r.value;p.ready=true;p.task=null;updateAuthoredSites(world,position);}
 };
 preloadWorld(world,at(200));assert(updates>5);assert(world.authoredSiteInstances.has('test'));
 assert.equal(world.preloading,false);
}

// Finishing one destination may leave the preparation slot empty while another
// destination is still required at the same viewer position. Preload checks
// complete visible-site coverage as well as the currently active task.
{
 const neighbour={...plan,id:'neighbour',x:600},position=new THREE.Vector3(300,12,0);
 const {world}=fixture([plan,neighbour]);Object.assign(world,{boundary:()=>({outside:()=>false}),pendingChunks:[],streamCursor:0});
 let updates=0;
 world.update=p=>{updates++;assert(updates<=2,'preload must terminate after both jobs');updateAuthoredSites(world,p);advanceAuthoredSites(world,p,Infinity);};
 preloadWorld(world,position);
 assert.equal(updates,2);assert.equal(world.authoredSiteInstances.size,2);
 assert.equal(authoredSitesReady(world,position),true);assert.equal(world.preloading,false);
}

// A private site outside the admission range may be prepared and retained
// without keeping preload alive. Out-of-bounds preloads do no work.
{
 const {world}=fixture();Object.assign(world,{boundary:()=>({outside:()=>false}),pendingChunks:[],streamCursor:0});
 let updates=0;
 world.update=p=>{updates++;assert.equal(updates,1);updateAuthoredSites(world,p);advanceAuthoredSites(world,p,Infinity);};
 preloadWorld(world,at(370));assert.equal(updates,1);assert.equal(world.authoredSitePreparation.ready,true);
 assert.equal(authoredSitesReady(world,at(370)),true);cancelAuthoredSitePreparation(world);
 world.boundary=()=>({outside:()=>true});preloadWorld(world,at(200));assert.equal(updates,1);
}
console.log('Authored site streaming: private preparation, unchanged admission, bounded slices, cancellation, readiness and preload passed.');
