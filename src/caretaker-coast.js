import * as THREE from 'three';
import Alea from 'alea';
import {sitePoint} from './authored-sites.js';
import {sampleJourney} from './authored-journeys.js';
import {registerPracticalLights} from './night-lighting.js';
import {makeLanding,makeFerry} from './keeper-landing.js';

const KEEPER='keeper_pier',FIRST_SIGHT=14,DEPARTED=73;
const {smoothstep}=THREE.MathUtils;

// Salt-tolerant patches under the lee of the fence and garden wall. Keep
// the paved approach, shed doors and parallel bay open. Reuse the county's
// seeded EZ Tree shrubs, native groundcover wind, LOD and instance pools.
function cottageGarden(world,root,plan){
  if(!world.undergrowth)return;
  const r=Alea('keeper-garden',world.seed),plants=[];
  for(const [x,z,size] of [[28,-79,2.4],[30.4,-79.5,1.4],[31.6,-79.3,1.1],
    [36.9,-79.2,1.15],[39.8,-79.3,2.1],[44.9,-78.9,1.9],[45.3,-75.5,1.5],
    [37.2,-74.9,1.05],[43.1,-74.7,1.3],[27.4,-74.9,1.4],[25.4,-77,1.7]]){
    plants.push({...sitePoint(plan,x,z),size,kind:'shrub'});
    for(let i=0;i<3;i++){
      const angle=(i+r())*Math.PI*2/3;
      plants.push({...sitePoint(plan,x+Math.cos(angle)*.79,z+Math.sin(angle)*.72),
        size:.63+r()*.48,kind:i?'grass':'fern'});
    }
  }
  world.undergrowth.populateGarden(world,root,plants,plan.x,plan.z);
}

// Positions are surveyed in the existing Lantern Quay site frame. The
// car is on the seaward lane of the spit, pointing down to the quay.
export function caretakerStart(world){
  const p=world.authored().plan(KEEPER);
  if(p?.headland!=='keeper')return null;
  const edge=p.journey.edges.find(e=>e.id==='main');
  const q=sampleJourney(p,'main',937/edge.length);
  const point=sitePoint(p,q.x+q.tz*1.62,q.z-q.tx*1.62);
  return {...point,y:q.y+.055,yaw:p.angle+Math.atan2(-q.tx,-q.tz),id:'caretaker',scenic:true};
}

// Pull away from the east pontoon, pass east of the lighthouse island,
// then round the channel. Lose sight of the ship before the far bank.
// The first view in the film is already clear of the landing.
export function ferryCourse(seconds){
  const t=Math.max(0,seconds);
  // Six seconds to cast off and build up to 10 knots. Round the island
  // within the sheltered channel, then run tangent to the back of the spit.
  // Parameterise by arc length so the ferry never accelerates in the turn.
  const s=5.15*(t<6?t*t/12:t-3);
  const radius=105,start=-.43,end=Math.PI/2,turn=radius*(end-start);
  const a=Math.min(end,start+s/radius);
  return {
    x:72+radius*(Math.cos(a)-Math.cos(start))-Math.max(0,s-turn),
    z:28+radius*(Math.sin(a)-Math.sin(start)),
    yaw:-a,visibility:1-smoothstep(s,237,355),speed:Math.min(1,t/6)
  };
}

export function createCaretakerCoast({scene,world}){
  let root,boat,landing,site,plan,clock=0,course=null;
  const target=new THREE.Vector3(),eye=new THREE.Vector3();
  function admit(instance){
    plan=instance.plan;
    if(!root){
      root=new THREE.Group();
      root.name='Lantern Quay • mail boat and night cottage';
      root.position.set(plan.x,plan.y,plan.z);
      root.rotation.y=plan.angle;
      landing=makeLanding(world);
      cottageGarden(world,root,plan);
      boat=makeFerry();
      root.add(landing,boat.root);
    }
    // Use existing practical light slots. Do not create or keep a lamp
    // alive if its campus and water have streamed out.
    registerPracticalLights(instance.group,landing,{id:'night-cottage',x:plan.x,y:plan.y,z:plan.z,angle:plan.angle});
    scene.add(root);
    site=instance;
  }

  function update(dt,_position,weather,openingTime){
    const now=world.authoredSiteInstances?.get(KEEPER);
    if(!now){
      if(site){root.removeFromParent();site=null;clock=DEPARTED;}
      return;
    }
    if(now!==site)admit(now);
    if(Number.isFinite(openingTime)){
      clock=Math.max(FIRST_SIGHT,openingTime);
    }else{
      if(!boat.root.visible)return;
      clock=Math.min(DEPARTED,clock+dt);
    }
    course=ferryCourse(clock);
    boat.move(course,clock,plan.waterLayout.level,weather);
  }

  function frame(camera,car,u){
    // Keep the lantern and the sedan above the two lines of radio subtitles.
    // The slide sees past the barrier without touching the follow rig.
    const s=smoothstep(u,0,1),q=car.position;
    eye.set(9.75-.38*s,3.43-.13*s,2.58-.49*s).applyAxisAngle(THREE.Object3D.DEFAULT_UP,plan?.angle??-Math.PI/2);
    target.set(0,2.54-.08*s,2.60+.08*s).applyAxisAngle(THREE.Object3D.DEFAULT_UP,plan?.angle??-Math.PI/2);
    camera.position.copy(eye).add(q);
    camera.lookAt(target.add(q));
    camera.fov=Math.max(47,2*Math.atan(.615/camera.aspect)*180/Math.PI);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  return {update,frame,
    get state(){
      return {resident:!!site,seconds:clock,
        ferry:site&&course?.visibility>0?{...sitePoint(plan,course.x,course.z),y:plan.y+plan.waterLayout.level,visibility:course.visibility}:null,
        parking:plan?sitePoint(plan,30,-70.7):null,
        terminal:plan?sitePoint(plan,24,-44):null};
    },
    dispose(){
      if(!root)return;
      root.removeFromParent();
      world.undergrowth?.release(root);
      const materials=new Set(),geometry=new Set();
      root.traverse(o=>{
        if(!o.isMesh)return;
        materials.add(o.material);geometry.add(o.geometry);
        if(o.isInstancedMesh)o.dispose();
      });
      for(const m of materials){
        if(m.map?.isCanvasTexture)m.map.dispose();
        m.dispose();
      }
      for(const g of geometry)g.dispose();
      root=boat=landing=site=null;
    }
  };
}
