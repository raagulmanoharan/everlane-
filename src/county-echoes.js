import {AdditiveBlending,MathUtils,Mesh,MeshBasicMaterial,PlaneGeometry} from 'three';
import {localPoint,sitePoint} from './authored-sites.js';
import {journeyFixtures} from './journey-fixtures.js';
import {createCourtReflection} from './render/court-reflection.js';

// Seconds visible or audible. The screen shares the speaker's one chance
// per visit. No part of the patrol depends on experiencing any of these.
const events={
  reflection:{site:'north_observatory',seconds:7},
  cinema:{site:'orchard_screen',seconds:3},
  screen:{site:'orchard_screen',seconds:4.6},
  baths:{site:'blue_hour_lido',seconds:4.6},
  radio:{site:'relay_garden',seconds:4.75},
  window:{site:'departure_court',seconds:8},
  road:{site:'echo_underpass',seconds:6},
  calm:{site:'hollow_grove',seconds:14},
};
const locations=[...new Set(Object.values(events).map(e=>e.site))];
const {smoothstep}=MathUtils;

// The wet projection screen, a single window in an existing apartment and
// one section of old paint each get a temporary tint. Never change geometry,
// collision, shared material parameters or the night-light pool.
function overlay(plan,world,kind){
  let mesh;
  const material=new MeshBasicMaterial({color:0xf4ecd7,transparent:true,blending:AdditiveBlending,depthWrite:false});
  if(kind==='window'){
    // The upstairs room facing the approach between the first two blocks.
    const b=journeyFixtures(plan).boxes.find(b=>b.material==='glass'&&b.y>5&&Math.abs(b.x+85)<1.5&&Math.abs(b.z+302)<2);
    if(!b){material.dispose();return null;}
    const q=sitePoint(plan,b.x,b.z),a=plan.angle+b.angle;
    mesh=new Mesh(new PlaneGeometry(b.w-.04,b.h-.04),material);
    material.color.set(0xffb263);
    mesh.position.set(q.x-.055*Math.sin(a),world.groundHeightAt(q.x,q.z)+b.y,q.z-.055*Math.cos(a));
    mesh.rotation.y=a+Math.PI;
  }else{
    const road=kind==='road';
    const geometry=road?new PlaneGeometry(.12,44).rotateX(-Math.PI/2):new PlaneGeometry(81,40);
    mesh=new Mesh(geometry,material);
    // Return Crossing's final straight has an 8 m formation and .22 m
    // edge inset. Orchard's screen is 1.2 m thick, centred on local Z 82.
    const q=sitePoint(plan,road?3.78:0,road?-62:81.34);
    mesh.position.set(q.x,plan.y+(road?.087:22),q.z);
    mesh.rotation.y=plan.angle+(road?0:Math.PI);
  }
  mesh.name='Mere County · '+kind;
  return mesh;
}

export function createCountyEchoes({scene,world,playSound,known=[],random=Math.random,qa=false}){
  const sites=locations.map(id=>world.authored().plan(id)).filter(Boolean);
  const summit=sites.find(p=>p.id===events.reflection.site);
  const visited=new Set(known),next=new Map();
  let driven=0,clock=0,quietUntil=180+random()*240,parked=0,switchedOff=-Infinity,wasRunning=false;
  let visit=null,active=null,puddle=null,scan=0,disposed=false;

  function release(mesh){
    if(!mesh)return;
    mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
  }
  function stop(){
    release(active?.mesh);active=null;
  }
  function start(plan,kind,age=0,forced=false){
    stop();
    let mesh=null;
    if(kind==='screen'||kind==='window'||kind==='road'){
      mesh=overlay(plan,world,kind);
      if(!mesh)return false;
      scene.add(mesh);
    }
    active={plan,kind,age,forced,mesh};
    if(kind==='cinema'||kind==='baths'||kind==='radio')playSound?.(kind);
    if(!forced){
      // Count actual driving, not time in a menu or parked during a storm.
      quietUntil=driven+540+random()*660;
      next.set(kind,driven+2100+random()*1200);
    }
    return true;
  }
  function offer(kind,weight){
    const {plan,familiar}=visit;
    visit.offered=true;
    const draw=random();
    // The short, blank glow is a small subset of Orchard visits.
    if(kind==='cinema'&&draw<weight*.12)kind='screen';
    if(draw<weight*(familiar?1.3:1)&&driven>=(next.get(kind)??0))start(plan,kind);
  }
  function survey(position,weather,speed,on,radio){
    // The widest zone is Departure Court's former residential approach.
    // Hysteresis prevents repeatedly crossing a stop line for another roll.
    if(visit&&Math.hypot(position.x-visit.plan.x,position.z-visit.plan.z)>620)visit=null;
    if(!visit){
      const plan=sites.find(p=>Math.abs(position.z-p.z)<450&&Math.hypot(position.x-p.x,position.z-p.z)<450);
      if(!plan)return;
      visit={plan,familiar:visited.has(plan.id),offered:false};
    }
    const {plan}=visit;
    if(!visited.has(plan.id)&&Math.hypot(position.x-plan.x,position.z-plan.z)<175)visited.add(plan.id);
    if(visit.offered||active||driven<quietUntil)return;
    const {x,z}=localPoint(plan,position.x,position.z);
    switch(plan.id){
      case 'north_observatory':
        if(parked>2&&x>-12&&x<5&&z>-94&&z<-73&&weather.rainIntensity>.08)offer('reflection',.14);
        break;
      case 'orchard_screen':
        // The western audience aisle faces the screen. On the eastern arm
        // a driver following the loop would already be looking away.
        if(speed>4&&speed<53&&x>-115&&x<-89&&z>-70&&z<-12)offer('cinema',.09);
        break;
      case 'blue_hour_lido':
        if(!on&&parked>1&&clock-switchedOff>1&&clock-switchedOff<6&&Math.abs(x)<110&&z>-65&&z<75)offer('baths',.12);
        break;
      case 'relay_garden':
        if(radio&&speed>8&&speed<82&&Math.abs(x)<190&&Math.abs(z)<225)offer('radio',.09);
        break;
      case 'departure_court':
        if(weather.daylight<.55&&speed>5&&x>-210&&x<-155&&z>-354&&z<-330)offer('window',.072);
        break;
      case 'echo_underpass':
        if(visit.familiar&&speed>12&&speed<70&&Math.abs(x)<20&&z>-150&&z<-112&&weather.wetness>.6)offer('road',.038);
        break;
      case 'hollow_grove':
        if(speed>4&&speed<48&&weather.wind>.26&&weather.rainIntensity<.15&&Math.hypot(x,z)<125)offer('calm',.07);
    }
  }
  function update(dt,position,weather,speedKmh,engineOn,radioOn){
    if(disposed)return;
    const speed=Math.abs(speedKmh);
    clock+=dt;
    if(speed>4&&engineOn)driven+=dt;
    parked=speed<.9?parked+dt:0;
    if(wasRunning&&!engineOn)switchedOff=clock;
    wasRunning=engineOn;
    scan-=dt;
    if(scan<=0){
      scan=.3;
      survey(position,weather,speed,engineOn,radioOn);
    }
    if(active){
      const {kind,mesh,plan,forced}=active,seconds=events[kind].seconds;
      active.age+=dt;
      const age=active.age;
      const distance=Math.hypot(position.x-plan.x,position.z-plan.z);
      const amount=smoothstep(age,0,1.15)*(1-smoothstep(age,seconds-1.2,seconds));
      if(age>=seconds||(!forced&&distance>490))stop();
      else if(kind==='calm'){
        // Environment.state is a fresh frame snapshot. Keep the underlying
        // weather simulation intact while grass and recorded wind fall still.
        weather.wind*=1-amount*.89*(1-smoothstep(distance,115,187));
      }else if(mesh){
        const d=Math.hypot(position.x-mesh.position.x,position.z-mesh.position.z);
        if(kind==='window')mesh.material.opacity=amount*(forced?1:smoothstep(d,46,85))*.95;
        if(kind==='screen')mesh.material.opacity=amount*.041;
        if(kind==='road')mesh.material.opacity=amount*(forced?1:smoothstep(d,35,63))*(.024+weather.daylight*.16);
        if(!forced&&((kind==='window'&&d<46)||(kind==='road'&&d<35)))stop();
      }
    }
    // No new draw cost outside the forecourt. Keep the same wet patch there
    // even on ordinary visits, so a light never summons a puddle.
    if(!summit)return;
    const reflected=active?.kind==='reflection';
    const nearby=Math.abs(position.z-summit.z)<200&&Math.abs(position.x-summit.x)<200;
    const resident=nearby&&world.authoredSiteInstances?.has(summit.id);
    if(!resident&&!(reflected&&active.forced)){
      if(puddle)puddle.mesh.visible=false;
      return;
    }
    if(!puddle){puddle=createCourtReflection(summit);scene.add(puddle.mesh);}
    const distance=Math.hypot(position.x-summit.x,position.z-summit.z);
    const wet=smoothstep(weather.wetness,.38,.88)*(1-smoothstep(weather.snowBlend??0,.1,.5))*(1-smoothstep(distance,135,185));
    puddle.update(reflected&&active.forced?1:wet,weather.daylight,clock,reflected?active.age:-1);
  }
  const api={update,dispose(){disposed=true;stop();release(puddle?.mesh);puddle=null;},
    get state(){return {kind:active?.kind??null,age:active?.age??0,site:visit?.plan.id??null,driven,quietUntil,puddle:!!puddle?.mesh.visible};}};
  if(qa)api.force=(kind,age=0)=>{
    if(disposed)return false;
    if(kind==null){stop();return true;}
    const event=events[kind],plan=sites.find(p=>p.id===event?.site);
    return !!plan&&Number.isFinite(age)&&age>=0&&age<event.seconds&&start(plan,kind,age,true);
  };
  return api;
}
