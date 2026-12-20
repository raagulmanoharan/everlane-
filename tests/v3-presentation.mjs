// Director + real variant meshes. The GPU/occlusion part is exercised separately
// in v3-presentation-browser.mjs. Here we supply successful or missing draws.
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Group} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {createCountyRoute} from '../src/county-route.js';
import {World} from '../src/world.js';
import {sitePoint} from '../src/authored-sites.js';
import {createDirector,readNarrativeState,STORY_KEY} from '../src/narrative/director.js';
import {createVariants} from '../src/narrative/variants.js';
import {createPlaces} from '../src/narrative/places.js';
import {roadView} from '../src/narrative/recollections.js';

const county=readAtlas();
const world=Object.assign(Object.create(World.prototype),{county,route:createCountyRoute(county),
  seed:county.manifest.seedNumber,size:64,buildingKit:{}});
const flags={radio:false,passenger:false,memory:false,ending:false,variants:true};
const authored=world.authored(), camera=new PerspectiveCamera(), scene=new Scene();
const places=createPlaces({world,camera});
const bay=places.site('greywater'), road={...bay.stop,road:bay.road,direction:1,seconds:22,
  changes:0,riders:0,visits:1,stops:0};
const ghost={...road,road:'retired-road'};
assert.equal(roadView(county,[ghost]),null,'Do not substitute an adjacent road for missing history');
const sounds=[], sound={foley(id){sounds.push(id);return true;},setSignal(){},cancel(){}};
const labels={pool:'Blue Hour · afternoon in the rain',film:'Orchard · passenger side'};
const setup=()=>({...readNarrativeState(),elapsed:3300,evidence:{observed:true,relationship:true}});
function open(initial){
  const data=typeof initial==='string'?initial:JSON.stringify(initial);
  const store=new Map([[STORY_KEY,data]]);
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  const director=createDirector({flags,storage,sound});
  const variants=createVariants({world,scene,sound,flags,camera,places});
  const state=director.state;
  function run(elapsed,id,context,draw=false){
    const plan=authored.plan(id);
    const f={dt:.1,position:sitePoint(plan,0,-70),speed:2,heading:plan.angle+Math.PI,
      places:context,wetness:.8,active:true,grounded:true,input:true};
    for(let i=0;i<Math.round(elapsed*10);i++){
      director.update(f);
      variants.update(f,state,director.witness);
      if(draw)for(const key of Object.values(labels)){
        const m=scene.getObjectByName(key);
        if(m?.visible)m.onAfterRender({isOccluded:()=>draw==='blocked'},scene,camera,m.geometry,m.material);
      }
    }
  }
  function close(){
    variants.dispose();director.dispose();
    assert.equal(scene.children.length,0);
    return store.get(STORY_KEY);
  }
  return {state,run,variants,close};
}

const lido='blue_hour_lido',cinema='orchard_screen',summit='north_observatory';
const pool={baths:true,road:road.road,direction:1},screen={cinema:true,screenFacing:true};
{
  const a=open(setup());
  a.run(1,lido,pool,'blocked');
  a.variants.interrupt();
  a.run(5,lido,pool);
  assert(a.state.variants.pool&&!a.state.evidence.inconsistent);
  assert.equal(a.state.memories.roads[0].changes,0);
  assert(a.state.evidence.heardStroke);
  const b=open(a.close());
  b.run(2,lido,pool,true);
  assert(b.state.evidence.inconsistent&&b.state.evidence.sawPool);
  assert.equal(b.state.memories.roads[0].changes,1);
  assert(b.state.quietUntil>b.state.elapsed);
  b.run(1,cinema,{});
  b.run(2,lido,pool,true);
  assert(b.variants.state.pool<0);
  const c=open(b.close());
  c.state.elapsed+=600;
  c.run(2,lido,pool,true);
  assert(c.variants.state.pool<0&&!scene.getObjectByName(labels.pool));
  assert.equal(c.state.memories.roads[0].changes,1);
  assert.equal(sounds.filter(x=>x==='stroke').length,1);
  c.close();
}
{
  const initial=setup();
  initial.heard.bakery=true;initial.variants.bakery=true;initial.evidence.leftCinema=true;
  initial.memories.roads.push(ghost);
  const a=open(initial);
  a.run(3,cinema,screen);
  assert(a.state.variants.projection&&!a.state.evidence.inconsistent);
  assert.equal(a.variants.state.film,-1);
  assert(a.state.evidence.heardScreen);
  a.state.memories.roads.push(road);
  // A lightweight 2D canvas stand-in. No visual acceptance is inferred.
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(o,key)=>o[key]??(()=>{})})})};
  try{
    a.run(4,cinema,screen,true);
    assert.equal(a.variants.state.route,road.road);
    assert(a.state.evidence.sawFilm);
  }finally{delete globalThis.document;}
  const b=open(a.close());
  b.state.elapsed+=600;
  b.run(3,cinema,screen,true);
  assert.equal(b.variants.state.film,-1);
  assert.equal(sounds.filter(x=>x==='crackle').length,1);
  b.close();
}
{
  const a=open(setup());
  world.authoredSiteInstances=new Map([[summit,{group:new Group()}]]);
  a.run(3,summit,{dome:true},true);
  assert(a.state.variants.amber&&!a.variants.state.amber);
  assert(!a.state.evidence.inconsistent&&!a.state.evidence.sawAmber);
  a.close();
}
places.dispose();
console.log('Witnessed events, delayed projection, missing dome, hidden frames and reload silence passed.');
