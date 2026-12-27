// The driver below has the same pedals, steering and Jolt steps as the game.
// No reset, kinematic path, position write or passenger pull-in after spawn.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Scene,MeshStandardMaterial} from 'three';
import {readAtlas} from '../tools/world/read-atlas.mjs';
import {World} from '../src/world.js';
import {createCountyRoute} from '../src/county-route.js';
import {sampleCountyRoad} from '../src/county-interchanges.js';
import {receivingCell} from '../src/authored-road-surfaces.js';
import {parkingDivider} from '../src/road-marking-geometry.js';
import {vergeWalls} from '../src/road-corridor.js';
import {preloadVehiclePhysics} from '../src/vehicle-jolt.js';
import {createPhysics} from '../src/physics.js';
import {roadSedanConfig} from '../src/vehicle-handling.js';
import {roadStation} from '../src/narrative/turnouts.js';
import {cinemaParking,TOWN_ROAD,townAddresses,FIELD} from '../src/narrative/v6-route.js';
import {createKnowledge} from '../src/narrative/knowledge.js';
import {createPlaces,createFreeField} from '../src/narrative/places.js';

await preloadVehiclePhysics();
const {vehicleConfig}=JSON.parse(readFileSync('public/assets/uploaded-car-surfaces.json'));
const county=readAtlas(),world=Object.assign(Object.create(World.prototype),{
  county,seed:county.manifest.seedNumber,route:createCountyRoute(county),size:64
});
const bay=cinemaParking(county),road=county.roads.get(TOWN_ROAD);
const panel=i=>receivingCell(world,county.roadCell(TOWN_ROAD,bay.index+i));
assert.equal(panel(0).turnout,undefined);
const story=createPlaces({world,flags:{v6:true}});

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const spot=(s,left)=>{
  const at=sampleCountyRoad(county,road,s);
  return {x:at.x+at.tz*left,z:at.z-at.tx*left};
};

// Jolt and the renderer use the exact same six panels. Inspect the
// shared edges, vegetation clearance and actual 4 m terrain triangles.
function checkSurface(){
  const survey=world.narrativeBays;
  const p=townAddresses(county).cinema,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  for(const [u,v] of [[8,FIELD.z-3.28],[15.5,FIELD.z+3.28],[18,FIELD.z],[19,-5]]){
    const x=p.x+u*c+v*s,z=p.z-u*s+v*c;
    const clearance=survey.growthClearance(Math.round(x/64)*64,Math.round(z/64)*64);
    assert(clearance(x,z)<0,'growth through the bench or the cross aisle');
  }
  assert(world.storyField.clearance(p.x+28*c-16*s,p.z-28*s-16*c)>3,'preserve wild bank');
  const shape=[];
  let dividers=0;
  for(let i=Math.round(bay.x/64)-1;i<=Math.round(bay.x/64)+1;i++){
    for(let j=Math.round(bay.z/64)-1;j<=Math.round(bay.z/64)+1;j++){
      for(const t of world.treesAt(i,j)){
        const q=county.nearest(t.wx,t.wz,{radius:12});
        if(q?.edge===bay.road&&Math.abs(q.s-bay.s)<26&&q.lateral<0)
          assert.ok(-q.lateral>9.3+.25*t.scale,'trunk in parking strip');
      }
    }
  }
  let prev,triangles=0,minimum=Infinity,checks=0;
  for(let i=-4;i<=3;i++){
    const cell=panel(i),wall=vergeWalls(world,cell).find(w=>w.side===1);
    assert.ok(wall);
    if(prev)assert.deepEqual(wall.face.slice(0,2),prev);
    prev=wall.face.slice(2);
    if(i===-4||i===3){
      assert.equal(cell.turnout,undefined);
      continue;
    }
    const {apron,side}=cell.turnout;
    assert.equal(side,1);
    assert.equal(cell.pavement.at(-1),apron);
    assert.ok(apron.includes(cell.points[1])&&apron.includes(cell.points[3]));
    const divider=parkingDivider(cell);
    if(divider){
      dividers++;
      for(const [x,y,z] of divider){
        const q=survey.parkingSurface(x,z);
        assert(q&&y>q.surfaceY&&y-q.surfaceY<.04,'parking paint left the graded apron');
      }
    }
    shape.push(apron);
    triangles+=apron.length-2;
    const mask=survey.growthClearance(Math.round(cell.center.x/64)*64,Math.round(cell.center.z/64)*64);
    for(let s=cell.fromS;s<cell.toS;s+=.25)for(let d=.05;d<5.33;d+=.1){
      const {x,z}=spot(s,-road.width/2-d);
      const q=survey.parkingSurface(x,z);
      if(!q)continue;
      assert.ok(mask(x,z)<.001,'unprotected apron');
      minimum=Math.min(minimum,q.surfaceY-world.groundHeightAt(x,z));
      checks++;
    }
  }
  assert.ok(minimum>.015&&checks>6200);
  assert.equal(triangles,10);
  assert.equal(dividers,2);
  const lip=spot(bay.s,-8.5);
  assert.equal(world.driveSurfaceAt(lip.x,lip.z).edge,TOWN_ROAD);
  for(const [offset,left] of [[0,6.15],[0,-9.5],[-25,-6.15],[25,-6.15]]){
    const {x,z}=spot(bay.s+offset,left);
    assert.equal(survey.parkingSurface(x,z),null);
  }
  assert.equal(survey.candidate(bay,road,1,bay.yaw),null);
  assert.equal(survey.candidate(bay,road,-1,bay.yaw+Math.PI),null);
  console.log('Viewing strip',{checks,minimum,triangles});
  return shape;
}

async function drive(dir){
  const save=new Map(),storage={getItem:k=>save.get(k),setItem:(k,v)=>save.set(k,v),removeItem:k=>save.delete(k)};
  const journey={version:6};
  const memory=world.pictureField?null:createKnowledge({world,story:journey,storage});
  const lane=1.8*dir,spawn=roadStation(county,bay.road,bay.index-dir*10,dir,1.8);
  const physics=await createPhysics(world,spawn.x,spawn.z,roadSedanConfig(vehicleConfig),{deferRecovery:true});
  const driver={gas:0,brake:0,steering:0,has(name){return this[name]>0;}};
  const brake=new Set(['brake','handbrake']),dt=1/60;
  try{
    physics.body.setRotation({x:0,y:Math.sin(spawn.yaw/2),z:0,w:Math.cos(spawn.yaw/2)},true);
    for(let i=0;i<120;i++)physics.step(dt,brake);
    physics.audioState();
    let stopped=0,departed=false;
    for(let tick=0;tick<35*60;tick++){
      const pos=physics.body.translation(),r=physics.body.rotation(),speed=-physics.speed();
      const yaw=Math.atan2(2*(r.x*r.z+r.w*r.y),1-2*(r.x*r.x+r.y*r.y));
      const q=county.nearest(pos.x,pos.z,{radius:10});
      assert.equal(q?.edge,bay.road);
      const remaining=dir*(bay.s-q.s);
      memory?.update({position:pos,heading:yaw,speed,dt});
      if(memory&&remaining>12&&remaining<20)assert.equal(memory.level(bay.id),2);
      if(remaining< -46){
        assert.ok(stopped>=180&&Math.abs(q.lateral-lane)<.5&&speed>5);
        departed=true;break;
      }
      // Cross the opposing lane on the uphill approach. Downhill, stay
      // parallel to the nearside wall until it actually opens.
      const ahead=7,park=clamp(((dir<0?24:30)-Math.abs(remaining-ahead))/(dir<0?17:22),0,1);
      const aim=spot(q.s+dir*ahead,lane+park*(-6.15-lane));
      const dx=aim.x-pos.x,dz=aim.z-pos.z;
      driver.steering=clamp(2*(dx*Math.cos(yaw)-dz*Math.sin(yaw))*104/(9*(dx*dx+dz*dz)),-.8,.8);
      const target=stopped>=180?7:Math.min(7,Math.sqrt(4*Math.max(0,remaining-.6)));
      driver.gas=clamp((target-speed)*.4+.08,0,.82);
      driver.brake=clamp((speed-target)*.32,0,.8);
      const holding=stopped<180&&remaining<=1.1;
      if(holding&&Math.abs(speed)<.12){
        if(memory)assert.ok(memory.visited(bay.id));
        stopped++;
        if(stopped===180)console.log({dir,remaining,lateral:q.lateral,heldSeconds:stopped*dt});
        assert.ok(Math.abs(remaining)<2&&Math.abs(q.lateral+6.15)<.55);
        assert.ok(world.narrativeBays.parkingSurface(pos.x,pos.z));
      }
      physics.step(dt,holding?brake:driver);
      assert.ok(!physics.damage.wrecked&&!physics.recovery.pending&&!physics.recovery.count);
      const audio=physics.audioState();
      assert.equal(audio.impacts.length,0);
      if(Math.abs(remaining)<24){
        assert.equal(audio.wheels.length,4);
        assert.ok(audio.wheels.every(w=>w.contact&&w.surface==='asphalt'));
      }
    }
    assert.ok(departed);
    if(memory){
      memory.save();
      assert.equal(memory.persistenceError,null);
      const resumed=createKnowledge({world,story:{version:6,reversed:true},storage});
      assert.ok(resumed.visited(bay.id));
      assert.ok(resumed.chartPlaces([]).some(site=>site.id===bay.id));
    }
  }finally{physics.dispose();}
}

const shape=checkSurface();
for(const dir of [1,-1])await drive(dir);
story.dispose();

// Free Roam streams the physical cinema, with no narrative signs or
// passenger offers. Use real billboard geometry and a stub canvas.
const scene=new Scene(),prints=[];
const paint=new Proxy({fillText:text=>prints.push(text)},{get:(o,k)=>o[k]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>paint})};
world.utilityMaterial=new MeshStandardMaterial({vertexColors:true});
const free=createFreeField(world,scene);
assert.deepEqual(world.pictureField,bay);
assert.equal(world.storySigns,undefined);
assert.deepEqual(checkSurface(),shape);
free.update(bay);
assert.equal(scene.children.length,1);
assert.ok(prints.includes('THE LONG AFTERNOON'));
assert.ok(prints.includes('CINEMA')&&prints.includes('Last showing 8:30'));
for(const dir of [1,-1])await drive(dir);
free.update({x:bay.x+610,z:bay.z});
assert.equal(scene.children.length,0);
free.dispose();
assert.equal(world.pictureField,undefined);
assert.equal(world.narrativeBays,undefined);
assert.equal(world.storyGate,undefined);
assert.equal(world.storyField,undefined);
assert.equal(panel(0).turnout,undefined);
console.log('Cinema bay, both approaches and exits passed.');
