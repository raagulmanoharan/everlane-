import {DoubleSide,InstancedBufferAttribute,InstancedBufferGeometry,Mesh,MeshBasicNodeMaterial,PlaneGeometry} from 'three/webgpu';
import {attribute,cameraPosition,cameraWorldMatrix,cos,float,mix,positionGeometry,sin,smoothstep,uniform,uv,varying,vec2,vec3} from 'three/tsl';
import {noise2} from './render/surface-nodes.js';
import {markDirtySpan} from './render/upload-ranges.js';

// One world-space batch for the short ballistic arcs and the much slower
// fines. At 30 Hz each rear patch can release two clods OR a chip and
// one wisp. The front patches release one chip each. No life exceeds 0.9 s.
const CAPACITY=6*30;
const GRIT=0,MUD=1,DUST=2,SMOKE=3;
const sat=v=>Math.max(0,Math.min(1,v));
const slope=v=>Math.max(-.18,Math.min(.18,v));

export function looseStrength(w,speed,snow){
  if(!w?.contact||w.normalY<.65||!(w.loadShare>0)||!(w.roll>1.4))return 0;
  const surface=w.surface;
  if(surface!=='gravel'&&surface!=='dirt'&&surface!=='mud'&&surface!=='rubble')return 0;
  const motion=sat((Math.min(speed,w.roll)-1.4)/10);
  return sat(motion*sat(w.loadShare*5)*(1+.5*sat((w.scrub||0)/5)))*(1-sat(snow));
}

// In the county the wetness field never drops below .78. Firm gravel can
// release the thin dry fines between showers before the soil underneath has
// drained. Actual rainfall or standing water washes away that film rapidly.
export function looseDust(surface,wet,rain){
  const wash=1-sat((rain-.015)/.14);
  if(surface==='gravel'||surface==='rubble')return wash*sat((.95-wet)/.19);
  return surface==='dirt'?wash*sat((.49-wet)/.29):0;
}

function debrisMaterial(clock,light){
  const m=new MeshBasicNodeMaterial({transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true});
  m.name='Tyre grit, mud, fines and smoke';
  const root=attribute('debrisRoot','vec4'),flight=attribute('debrisFlight','vec4'),style=attribute('debrisStyle','vec4');
  const age=clock.sub(root.w).div(flight.w.max(.001)).clamp();
  const dust=style.z.greaterThanEqual(DUST).select(1,0),clay=style.z.equal(MUD).select(1,0);
  // flight.xyz is total travel on the local tangent plane. The gravity
  // term reaches zero again at the plane, even on a climb or banked turn.
  const arc=flight.w.mul(flight.w).mul(4.905).mul(age).mul(float(1).sub(age));
  const p=root.xyz.add(flight.xyz.mul(age)).add(vec3(0,arc.mul(mix(1,.12,dust)),0));
  const visibility=smoothstep(.7,1.7,p.sub(cameraPosition).length());
  const fade=mix(float(1).sub(smoothstep(.76,1,age)),smoothstep(0,.19,age).mul(float(1).sub(smoothstep(.19,1,age))),dust);
  const alpha=fade.mul(visibility).mul(style.y);
  const size=alpha.greaterThan(0).select(style.x.mul(mix(clay.mul(.77).add(1),age.mul(1.25).add(.58),dust)),0);
  const angle=style.w.mul(6.28).add(age.mul(4.1)).mul(float(1).sub(dust));
  const x=positionGeometry.x.mul(size),y=positionGeometry.y.mul(size).mul(.63);
  m.positionNode=p.add(cameraWorldMatrix.element(0).xyz.mul(x.mul(cos(angle)).sub(y.mul(sin(angle)))))
    .add(cameraWorldMatrix.element(1).xyz.mul(x.mul(sin(angle)).add(y.mul(cos(angle)))));
  const q=uv().sub(.5),s=varying(style.w),soft=varying(dust),r2=q.dot(q);
  const grain=noise2(q.mul(vec2(4,3)).add(s.mul(37)));
  const chip=float(1).sub(smoothstep(.11,.24,r2.add(grain.sub(.5).mul(.16))));
  const smoke=style.z.equal(SMOKE).select(1,0);
  const breakup=grain.sub(.5).mul(varying(smoke)).mul(.13);
  const veil=float(1).sub(smoothstep(0,.245,r2.add(breakup))).mul(grain.mul(.84).add(.51).add(breakup.mul(3)));
  // One torn silhouette inside each tumbling wet patch. Flecks break off
  // at its edge. Reuse the silhouette grain for a wet, sky-facing lip.
  const wet=varying(clay);
  const lump=float(1).sub(smoothstep(.047,.119,r2.add(grain.sub(.5).mul(.134))));
  const drops=smoothstep(.67,.87,grain).mul(chip).mul(.91);
  const edge=smoothstep(.045,.24,q.y.add(grain.sub(.5).mul(.57)));
  const sky=vec3(.27,.24,.20).mul(edge).mul(wet).mul(light.mul(.95).add(.055));
  const earth=mix(vec3(.153,.139,.125),vec3(.041,.018,.008),clay);
  const plume=mix(vec3(.22,.176,.123),vec3(.50,.53,.56),smoke);
  const tone=mix(earth,plume,dust).mul(light.mul(.82).add(.085)).mul(style.w.mul(.86).add(.65));
  m.colorNode=varying(tone).mul(mix(q.y.mul(1.5).add(1).add(grain.mul(.3)),1,soft)).add(sky);
  m.opacityNode=mix(mix(chip,lump.max(drops),wet),veil,soft).mul(varying(alpha));
  return m;
}

export function createTyreDebris(scene){
  const plane=new PlaneGeometry(),geometry=new InstancedBufferGeometry();
  geometry.setIndex(plane.index);
  geometry.setAttribute('position',plane.attributes.position);
  geometry.setAttribute('uv',plane.attributes.uv);
  geometry.instanceCount=CAPACITY;
  const stream=name=>{
    const a=new InstancedBufferAttribute(new Float32Array(4*CAPACITY),4);
    geometry.setAttribute(name,a);
    return a;
  };
  const roots=stream('debrisRoot'),flights=stream('debrisFlight'),styles=stream('debrisStyle');
  const attributes=[roots,flights,styles];
  const clock=uniform(0),light=uniform(1);
  const material=debrisMaterial(clock,light),mesh=new Mesh(geometry,material);
  mesh.userData.departureShader=true;
  mesh.name='Loose road wake';mesh.visible=false;mesh.frustumCulled=false;scene.add(mesh);

  // Jolt reports unsigned roll. Keep each actual patch between samples to
  // recover the release direction even while reversing or sliding laterally.
  const last=Array.from({length:4},()=>({valid:false,heat:0,x:0,y:0,z:0}));
  let cursor=0,expires=-1,epoch,sampleTime,seed;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function emit(kind,x,y,z,dx,dy,dz,seconds,width,amount,age=0){
    roots.setXYZW(cursor,x,y,z,clock.value-age);
    flights.setXYZW(cursor,dx,dy,dz,seconds);
    styles.setXYZW(cursor,width,amount,kind,random());
    cursor=(cursor+1)%CAPACITY;
    expires=Math.max(expires,clock.value-age+seconds);
  }
  function release(w,opposite,prev,rear,power,weather,elapsed){
    const dx=w.x-prev.x,dz=w.z-prev.z,step=Math.hypot(dx,dz);
    if(!(step>.01&&step<.35+elapsed*w.roll*1.65))return;
    const tx=dx/step,tz=dz/step,grade=slope((w.y-prev.y)/step);
    const vx=opposite?.contact?w.x-opposite.x:0,vz=opposite?.contact?w.z-opposite.z:0;
    const span=Math.hypot(vx,vz),ax=span?vx/span:0,az=span?vz/span:0;
    const camber=span?slope((w.y-opposite.y)/span):0;
    const wet=sat(weather.wetness||0);
    const mud=w.surface==='mud'||w.surface==='dirt'&&wet>.49;
    const count=rear&&mud?2:1;
    for(let n=0;n<count;n++){
      // Low ejection speed near the contact patch, occasional small clods.
      // Wet tread carries the outer clumps a little higher. The lower
      // stream breaks apart almost immediately below the bumper.
      const lift=rear&&mud&&n===1;
      const seconds=(.15+.15*random()+power*(lift ? .25 : .12))*(mud?1:.85);
      const back=.08+seconds*(.22+random()*1.65)*power;
      const out=.045+seconds*(.32+random()*(lift?2.42:1.85))*power;
      const width=(.024+.069*random()**2)*(mud?1:.68);
      emit(mud?MUD:GRIT,w.x,w.y+.023,w.z,ax*out-tx*back,camber*out-grade*back,az*out-tz*back,
        seconds,width,sat(power*1.38));
    }
    if(!rear||mud)return;
    const fines=power*looseDust(w.surface,wet,weather.rainIntensity||0);
    if(fines<.055)return;
    // A wisp retains its release wind (the grass and rain flow towards +X,+Z).
    // The air travels across the trail while the denser chips settle nearby.
    const seconds=.58+.32*random(),wind=sat(weather.wind||0)*seconds*(1.15+random());
    const out=.13+.31*random(),back=.16+.35*random();
    emit(DUST,w.x,w.y+.052,w.z,ax*out-tx*back+.92*wind,.25+.24*random()+camber*out-grade*back,
      az*out-tz*back+.39*wind,seconds,.74+.52*random(),fines*.29);
  }
  // Short thermal history per tread, in effective joules. Normal rolling
  // losses dissipate without visible smoke. Standing water cools the patch.
  function scrub(w,opposite,prev,weather,elapsed){
    const paved=w.surface==='asphalt'||w.surface==='concrete';
    if(!prev.heat&&!(w.slipPower>5500&&w.scrub>3.5))return;
    if(!paved||!(w.normalY>=.65&&w.loadShare>=.035)||
       Math.hypot(w.x-prev.x,w.z-prev.z)>.35+elapsed*w.roll*1.65){
      prev.heat=0;
      return;
    }
    const watts=w.scrub>3.5?Math.max(0,(w.slipPower||0)-5500):0;
    if(!watts&&prev.heat<1){prev.heat=0;return;}
    const dry=(1-sat(((weather.wetness||0)-.8)*5))*(1-sat((weather.rainIntensity||0)*6))
      *(1-sat((weather.snowBlend||0)*5))*(1-.8*sat(w.retention||0));
    const decay=Math.exp(-elapsed/.5);
    prev.heat=prev.heat*decay+watts*.5*(1-decay)*dry;
    const strength=dry*sat((prev.heat-1500)/4900)*sat(watts/6000);
    if(strength<.03)return;
    // Bridge only consecutive, measured contacts. Age each release at its
    // point along the path, so a late frame doesn't leave a row of dots.
    const samples=Math.max(1,Math.round(elapsed*30));
    for(let n=0;n<samples;n++){
      const f=n/samples,seconds=.58+.30*random();
      const wind=sat(weather.wind||0)*seconds*(1.15+random());
      const out=opposite?.contact ? .10+.25*random() : 0;
      const dx=out?(w.x-opposite.x)*out:0,dz=out?(w.z-opposite.z)*out:0;
      emit(SMOKE,w.x+(prev.x-w.x)*f,w.y+(prev.y-w.y)*f+.095,w.z+(prev.z-w.z)*f,
        dx+.92*wind,.38+.48*random(),dz+.39*wind,
        seconds,.88+.74*random(),strength*(.14+.15*random()),f*elapsed+1/30);
    }
  }
  function update(dt,contact,weather){
    clock.value+=dt;
    if(epoch!==contact.epoch||contact.suppressed){
      if(expires>=clock.value){styles.array.fill(0);markDirtySpan(styles,0,styles.array.length);}
      for(const p of last)p.valid=false;
      cursor=0;seed=0x6062387;epoch=contact.epoch;sampleTime=undefined;expires=-1;
    }
    if(!contact.suppressed&&contact.sampleTime!==sampleTime){
      const elapsed=contact.sampleTime-sampleTime;
      sampleTime=contact.sampleTime;
      const start=cursor;
      for(let i=0;i<4;i++){
        const w=contact.wheels[i],prev=last[i];
        if(!w?.contact){prev.valid=false;continue;}
        if(prev.valid&&elapsed>0&&elapsed<=.25){
          const power=looseStrength(w,contact.speed,weather.snowBlend||0);
          if(power>.03){
            prev.heat=0;
            release(w,contact.wheels[i^1],prev,i>=2,power,weather,elapsed);
          }else scrub(w,contact.wheels[i^1],prev,weather,elapsed);
        }else prev.heat=0;
        prev.x=w.x;prev.y=w.y;prev.z=w.z;prev.valid=true;
      }
      if(cursor!==start){
        const begin=cursor<start?0:start,end=cursor<start?CAPACITY:cursor;
        for(const a of attributes)markDirtySpan(a,begin*4,(end-begin)*4);
      }
    }
    mesh.visible=expires>clock.value;
    if(mesh.visible)light.value=weather.daylight??1;
  }
  // Only the capture harness reads this diagnostic. No roster scan in play.
  function state(){
    let smoke=0,dust=0,mud=0,grit=0;
    if(mesh.visible)for(let k=0;k<CAPACITY;k++){
      if(!styles.getY(k)||roots.getW(k)+flights.getW(k)<=clock.value)continue;
      const type=styles.getZ(k);
      if(type===SMOKE)smoke++;else if(type===DUST)dust++;else if(type===MUD)mud++;else grit++;
    }
    return {active:smoke+dust+mud+grit,smoke,dust,mud,grit,capacity:CAPACITY,looseDraws:+mesh.visible};
  }
  return {mesh,update,state,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose();}};
}
