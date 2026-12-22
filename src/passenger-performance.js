import {Vector3,MathUtils,Float32BufferAttribute} from 'three';
import {ENTRY_SECONDS} from './homecoming.js';
import {passengerRig} from './passenger-rig.js';
import takes from './west-reach-takes.json' with {type:'json'};
const {sin,cos,PI}=Math,{lerp,clamp}=MathUtils;
const V=(...a)=>new Vector3(...a),up=V(0,1,0);
const ease=(a,b,t)=>MathUtils.smoothstep(t,a,b);
const pulse=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t));
const wrap=a=>Math.atan2(sin(a),cos(a));

// Blender markers in mm and milliradians. The same contact solver can
// follow performances of different sizes without moving a fixed hand or foot.
// Torso, eyes, pelvis, then wrist, elbow and direction (ankle in the walk).
function sample({frames},f){
  const i=Math.min(Math.floor(f),frames.length-2),mix=Math.min(f-i,1);
  return frames[i].map((x,j)=>lerp(x,frames[i+1][j],mix)*.001);
}
function atTime(clip,t){return sample(clip,t*clip.fps);}

// Keys are absolute surveyed cabin coordinates, in seconds. Hermite curves
// with a slope limiter hold contacts without overshooting the sill or glass.
function track(rows,t){
  let i=0;
  while(i<rows.length-2&&t>rows[i+1][0])i++;
  const a=rows[i],b=rows[i+1],dt=b[0]-a[0],f=clamp((t-a[0])/dt,0,1);
  return a.slice(1).map((_,j)=>{
    j++;
    const d=b[j]-a[j];
    function slope(row,ref){
      if(!row)return 0;
      const m=(row[j]-ref[j])*dt/(row[0]-ref[0]);
      return d*m<=0?0:2*m*d/(m+d);
    }
    return a[j]+d*f*f*(3-2*f)+f*(1-f)*((1-f)*slope(rows[i-1],a)-f*slope(rows[i+2],b));
  });
}
const sitting=.57;
const seat=[-.404,sitting,.002];
// Pelvis, body heading, forward inclination, side bend. The torso folds
// before crossing the roof rail and only straightens over the cushion.
const weight=[
 [0,-1.28,.834,.62,-.96,-.14,-.025],
 [.52,-1.207,.764,.533,-.873,-.38,-.129],
 [.85,-1.471,.781,.689,-.628,-.252,-.061],
 [1.08,-1.513,.797,.675,-.557,-.214,-.056],
 [1.36,-1.53,.81,.54,-.34,-.175,-.03],
 [1.94,-1.31,.794,.105,-.12,-.25,-.08],
 [2.5,-1.129,.735,-.024,.17,-.46,-.31],
 [2.96,-.932,.645,-.012,.327,-.566,-.54],
 [3.32,-.709,.593,.011,.28,-.509,-.658],
 [3.66,-.514,.541,-.033,.27,-.433,-.16],
 [3.93,-.461,.575,-.001,.22,-.36,.094],
 [4.27,-.438,.572,.002,.17,-.314,.117],
 [4.68,-.43,.57,.016,.05,-.239,.184],
 [5.28,...seat,0,.106,.018],
 [ENTRY_SECONDS,...seat,0,.154,0]
];
// Alternate the support leg. A pair of equal keys pins both the heel and
// its facing direction to the shoulder while the other foot crosses.
const leftHeel=[
 [0,-1.35,.097,.52],[.54,-1.35,.097,.52],[.78,-1.512,.168,.589],
 [1.055,-1.651,.097,.481],[1.60,-1.651,.097,.481],
 [1.83,-1.518,.18,.162],[2.05,-1.284,.097,-.057],[3.26,-1.284,.097,-.057],
 [3.73,-.969,.399,-.195],[4.02,-.846,.577,-.266],[4.54,-.532,.426,-.637]
];
const rightHeel=[
 [0,-1.21,.097,.72],[1.102,-1.21,.097,.72],[1.334,-1.273,.169,.531],
 [1.556,-1.247,.097,.272],[2.095,-1.247,.097,.272],
 [2.345,-1.052,.414,-.114],[2.67,-.893,.607,-.352],[3.26,-.577,.454,-.52],[3.62,-.32,.426,-.628]
];
const leftHand=[[0,-1.524,.924,.438],[.76,-1.694,.898,.422],[1.22,-1.789,.96,.366],[1.61,-1.539,1.038,.093],[2.2,-1.416,.954,-.26],[3.29,-1.1,.89,-.35],[4.16,-.857,.805,-.396],[4.69,-1.079,.789,-.366],[5.31,-.571,.853,-.188],[ENTRY_SECONDS,-.534,.818,-.215]];
const rightHand=[[0,-1.069,.94,.696],[.46,-.99,.959,.298],[.77,-1.185,.973,.285],[.929,-1.242,.991,.563],[1.13,-1.131,.975,.472],[1.37,-1.126,1.014,.252],[1.73,-1.126,.947,-.04],[2.48,-.844,1.16,-.379],[2.87,-.645,1.036,-.45],[3.45,-.269,.831,-.256],[3.87,-.263,.806,-.208],[4.31,-.26,.81,-.2],[ENTRY_SECONDS,-.272,.819,-.215]];
export function entryAt(t){
  const [x,y,z,heading,lean,roll]=track(weight,t);
  // Let the elbow take the strain first. The door follows the lifting
  // outside foot in a single arc, speeding up once the shoe clears the sill.
  const [swing]=track([[3.26,1],[3.62,.806],[3.91,.691],[4.22,.615],
    [4.61,.503],[5.18,.052],[5.29,0]],t);
  const angle=1.075*ease(.50,1.59,t)*Math.max(0,swing);
  const left=V(...track(leftHand,t)),right=V(...track(rightHand,t));
  // Follow latch arc with the opening hand and pull shut by the armrest.
  const onHinge=(x,y,z)=>V(x+.867,y,z+.806).applyAxisAngle(up,-angle).add(V(-.867,0,-.806));
  // Pull with the right, release, then bring that hand around the trailing
  // edge of the window. The left catches the inside and eases it shut.
  const latch=track([[0,-1.017,.958,.277],[.31,-1.017,.958,.277],[.448,-.99,.957,.277],[.758,-.99,.97,.277],[.887,-1.033,.996,.553],[.966,-.724,.996,.596]],t);
  right.lerp(onHinge(...latch),pulse(0,.447,.746,.966,t));
  // Approach from above, keeping the thumb on the cabin side. Hold the
  // same spot on the moving pull until the latch is about to catch.
  const pull=track([[1.54,-.523,.994,.208],[1.92,-.564,.980,-.006],
    [2.29,-.61,.941,-.199],[2.47,-.660,.9,-.242],[2.535,-.670,.883,-.242],
    [2.69,-.670,.833,-.242],[4.995,-.670,.833,-.242],[5.121,-.670,.898,-.242],
    [5.16,-.66,.919,-.242],[5.24,-.62,.92,-.227],[5.42,-.563,.88,-.206]],t);
  left.lerp(onHinge(...pull),pulse(1.36,1.7,5.26,5.59,t));
  // His shoulder lingers at the door while he pivots onto the seat.
  const brace=pulse(2.98,3.36,3.46,3.85,t);
  return {x:x-.092*brace,y,z,heading,lean,roll:roll+.203*brace,left,right,angle};
}

// The car roof occludes the sun. Add only the local loss of skylight
// beneath a resting palm. These two small areas are measured in the
// trouser mesh's bind pose so they stay on the fabric over bumps.
function lapContact(man){
  const suit=man.getObjectByName('Mesh');
  const geo=suit.geometry,n=geo.attributes.position.count;
  const colour=new Float32BufferAttribute(new Float32Array(n*3).fill(1),3);
  const patches=[[],[]],strength=[0,0],v=V();
  for(let j=0;j<n;j++){
    const bone=suit.skeleton.bones[geo.attributes.skinIndex.getX(j)].name;
    if(!bone.endsWith('_Thigh'))continue;
    suit.getVertexPosition(j,v).applyMatrix4(suit.matrixWorld);
    const side=v.x<0?0:1;
    const d=((Math.abs(v.x)-.113)/.066)**2+((v.y-(side?.563:.586))/.105)**2+((v.z+.091)/.042)**2;
    if(d<3.8)patches[side].push([j,.79*Math.exp(-d)]);
  }
  geo.setAttribute('color',colour);
  suit.material.vertexColors=true;
  return (side,weight)=>{
    if(weight===strength[side])return;
    strength[side]=weight;
    for(const [j,k] of patches[side]){
      const shade=1-k*weight;
      colour.setXYZ(j,shade,shade,shade);
    }
    colour.needsUpdate=true;
  };
}

export function createPerformance(man,{warmHands=true,askUntil=3.20,windowOffset,pose,hailDuration=2.89,carryCase=false}={}){
  const rig=passengerRig(man),contact=lapContact(man);
  let path,clock=0,hailAge=0,lastWave=0,turn=0,speech=0,breath=0;
  function plan(from,heading,surface,departure){
    // Sample the verge in cabin space, independently of the sprung sill.
    // A flat rehearsal stage can omit the survey.
    if(departure)hailAge=0;
    const target=departure?.point??V(-1.28,surface?.(-1.28,.62)??.038,.62);
    const direction=target.clone().sub(from);direction.y=0;
    const length=direction.length(),steps=Math.max(2,Math.ceil(length/.44)+1);
    const duration=steps*.458,travelYaw=Math.atan2(-direction.x,-direction.z);
    // Leave elbow room along the door before turning to the glass.
    // Apply the same lateral arc by distance to each planted footprint.
    const clearance=.162*ease(1.52,3.19,Math.abs(direction.z))*(1-ease(2.5,4,-from.x));
    const position=progress=>{
      const point=from.clone().lerp(target,progress);
      point.x-=clearance*pulse(0,.57,.78,1,progress);
      return point;
    };
    path={from,target,heading,steps,duration,travelYaw,position,surface,departure,facing:departure?.heading??-.96};
    return duration+1.12;
  }
  function walkAt(t){
    const {from,heading,steps,duration,travelYaw,position,surface,facing:destination}=path;
    const p=clamp((t-.46)/duration,0,1);
    const theta=heading+wrap(travelYaw-heading)*ease(0,.65,t)+wrap(destination-travelYaw)*ease(duration+.17,duration+.89,t);
    const stride=p*steps,envelope=pulse(0,.58,steps-.58,steps,stride);
    // Half steps on departure and arrival keep the support foot planted.
    const progress=(stride<1?.5*stride*stride:stride>steps-1?steps-1-.5*(steps-stride)**2:stride-.5)/(steps-1);
    // Frame 34 is the left toe-off. Opposing contacts are 22 frames apart.
    const m=sample(takes.walk_slow_01,(34+22*stride)%44);
    const motion=sin(PI*stride)*envelope;
    const facing=[];
    const center=position(progress);
    const foot=side=>{
      // Opposite support contacts. Each sole has a stationary half-cycle.
      const phase=stride+(side>0?1:0),u=(phase%2),step=Math.floor(phase/2)*2-(side>0?1:0);
      const v=lerp(Math.max(0,step-1),Math.min(steps-1,step+1),ease(0,1,u))/(steps-1);
      const ankle=position(v);
      const base=ankle.y;
      const lift=Math.max(0,m[side<0?15:24]-.105)*.52;
      ankle.y+=.098+(.031*sin(PI*Math.min(1,u))+lift*pulse(0,.21,.84,1,u))*envelope;
      const stance=lerp(.049,-.012,ease(0,.69,t));
      // Turn out of the waiting stance before the first full stride.
      // Toes leave last and meet the pavement after the heel.
      const lastSwing=steps-1-((steps-1+(side>0?1:0))%2);
      const plant=travelYaw+wrap(destination-travelYaw)*ease(lastSwing,lastSwing+1,stride);
      facing.push(plant);
      const end=ankle.add(V(.118*side,0,.013+stance*side).applyAxisAngle(up,plant));
      if(t<.94){
        // The right foot makes a small pivot step. Only then is the left
        // free to take the first stride, including on an oblique approach.
        const f=side>0?ease(.04,.465,t):ease(.46,.91,t);
        const start=from.clone().add(V(.116*side,.097,.014+.053*side).applyAxisAngle(up,heading));
        if(side>0){
          const planted=from.clone().add(V(.118,.098,.001).applyAxisAngle(up,travelYaw));
          if(stride<1)end.copy(planted);
          end.y+=.051*sin(PI*f);
        }
        if(f<1){
          const y=end.y;
          end.lerpVectors(start,end,f);end.y=y;
        }
      }
      if(surface)end.y+=surface(end.x,end.z)-base;
      return end;
    };
    if(surface)center.y=surface(center.x,center.z);
    center.add(V(.033*motion,.831+(m[6]-.893)*envelope,0).applyAxisAngle(up,theta));
    return {center,heading:theta,m,stride,envelope,facing,ankles:[foot(-1),foot(1)]};
  }
  function update(dt,phase,t,{voice=0,look=0,wave=0,steer=0,braking=0,origin=null}={}){
    clock+=dt;
    const entry=phase==='entry',ride=phase==='riding',walk=phase==='approach';
    const breathing=sin(clock*1.71+.24*sin(.75*clock));
    breath=lerp(breath,braking,1-Math.exp(-4*dt));
    speech=lerp(speech,voice,1-Math.exp(-28*dt));
    turn=lerp(turn,look,1-Math.exp(-3.25*dt));
    if(phase==='waiting'&&wave>lastWave)hailAge=0;
    lastWave=wave;
    if(phase==='waiting'&&(wave>.02||hailAge>0))hailAge+=dt;
    if(entry||ride)hailAge=0;
    // Finish each acknowledgement before returning to idle. A stop mid-wave
    // lets the arm fall during the pivot instead of snapping to a walk pose.
    const roadside=phase==='waiting'||walk;
    const leaving=walk&&path.departure;
    const release=walk?Math.max(1-ease(0,.56,t),leaving?ease(path.duration+.45,path.duration+1.1,t):0):1;
    const signalTime=hailAge*(2.89/hailDuration);
    const hail=roadside&&hailAge>0?release*pulse(0,.19,2.56,2.89,signalTime):0;
    const idle=roadside&&release?atTime(takes.idle_waiting_01,1.79*(1-cos(clock*.65))):null;
    const signal=hail?atTime(takes.wave_01,signalTime):null;
    const stand=i=>idle?lerp(idle[i],signal?.[i]??0,hail)*release:0;
    const w=walk?walkAt(t):null,a=entry?entryAt(t):null;
    const heading=ride?0:a?.heading??w?.heading??origin.heading;
    // Hold eye contact through the end of the question and wait a beat.
    const question=walk?t-path.duration-1.12:0;
    const ask=walk&&!leaving?pulse(-.49,.38,askUntil-.83,askUntil,question):0;
    const hip=a?V(a.x,a.y,a.z):w?w.center:ride?V(...seat):origin.point.clone().add(V(0,.833,0));
    const ground=path?.target.y??.038;
    const bank=ease(.038,.15,ground);
    const answering=sin(question*2.7)*ask*(1-.78*ease(1.48,2.1,question));
    // Meet the driver's eye at window height. When parked across the
    // camber his feet may be 15 cm higher than they were on level ground.
    hip.y-=(.176+clamp(ground-.038,-.04,.19))*ask+.011*answering;
    hip.x-=.092*ask;hip.z-=.076*ask+.024*answering;
    if(ask&&windowOffset)hip.addScaledVector(windowOffset,ask);
    if(entry)hip.y+=ground*(1-ease(.6,2.43,t));
    if(entry&&carryCase){
      // The heel remains planted until 3.26. Let the shoulders lead the
      // step through the open door before the hip drops onto the seat.
      // Both feet and the handle still use their fitted cabin targets.
      const support=pulse(1.92,2.44,2.61,3.16,t);
      hip.y+=.059*support;
      hip.x-=.032*support;
      a.lean-=.206*support;
      a.roll-=.091*support;
    }
    // Release the door, let the cushion take his weight, then fold forward
    // to warm his hands. On the exhale he sinks back against the left bolster.
    const age=ride?t:entry?t-ENTRY_SECONDS:-2;
    const sit=ease(-.81,.06,age);
    const rest=warmHands?sit*(1-.49*pulse(.39,1.58,3.15,5.45,age)):sit;
    hip.y-=sit*.009+.012*pulse(-.62,-.17,-.09,.48,age);
    hip.z+=.004*sit;
    hip.x-=rest*.007;
    // Shorter legs than the motion source. Take up the vertical travel
    // at the knee to retain both planted feet as his weight shifts.
    const shift=stand(5),sway=stand(7)*.7,liftHip=idle?.19*(stand(6)-.895*release):0;
    if(idle)hip.add(V(shift,liftHip,sway).applyAxisAngle(up,heading));
    man.position.copy(hip);man.position.y-=rig.hip;man.rotation.y=heading;
    const internal=goal=>goal.clone().sub(hip).applyAxisAngle(up,-heading).add(V(0,rig.hip,0));
    const warm=ride&&warmHands?pulse(.31,1.18,3.56,5.06,t):0;
    const gaze=ride&&warmHands&&t<4.86?atTime(takes.sit_chair_idle_look_around,t):null;
    const glance=gaze?pulse(.38,1.26,3.31,4.86,t):0;
    // Two uneven short runs with a pause and a change of pressure.
    const pressure=ride?1-.89*pulse(1.90,2.35,2.52,2.89,t)-.6*ease(3.77,5.32,t):0;
    const stroke=sin(9.6*t+1.23*sin(2.41*t)-.23*t*t)*pressure*warm;
    const nod=!walk&&!ride&&!entry?pulse(.63,1.08,1.24,1.79,t):0;
    const stride=i=>w?w.m[i]*w.envelope:0;
    const p={
      rest,sit,
      lean:(a?.lean??(ride?.155-.138*warm-.018*Math.abs(steer)-.054*clamp(breath,-.05,.92)-.019*stroke:walk?-.14-.68*ask-.052*answering:-.119-.053*nod-.026*hail))+.012*breathing+stride(0)+stand(0)-.019*release*(idle?1:0),
      twist:.025*sin(clock*.79)*(1-.65*rest)+.87*stride(2)+stand(2)*.85+turn*(.15-.12*rest)+(gaze?.[2]??0)*glance*.16+.042*answering-.068*warm+(entry?.254*pulse(.035,.39,.75,1.32,t):0),
      roll:(a?.roll??(ride?steer*.017:.026*sin(.91*clock)))+.052*rest+stride(1)+stand(1)*1.17+(gaze?.[1]??0)*glance*.41,
      pitch:(ride?-.181-.216*warm+.179*glance-.067*pulse(3.9,5.1,6.07,7.7,t):entry?-.18:walk?-.116+.386*ask-.048*answering:-.008-.092*nod)+stand(4)*.57+stride(4)*.53+(gaze?.[4]??0)*glance*.58+.026*sin(1.12*clock)+.046*speech,
      yaw:turn+(gaze?.[3]??0)*glance*.18+stand(3)*.83+stride(3)-.296*ask+.066*answering-.152*warm+.036*sin(.71*clock)+.016*sin(2.1*clock),
      blink:pulse(0,.093,.119,.24,(clock+1.26+.14*sin(clock*.52))%4.92),
      stoop:(ride?.081:entry?.081*ease(2.44,3.09,t):0)+.012*sit,voice:speech
    };
    for(const [i,sign] of [-1,1].entries()){
      const left=i===0;
      // The cupped hand returns first. The upper hand has further to
      // travel, then each shoulder lets go after its palm settles.
      const rub=ride&&warmHands&&t>3.56?1-(left?ease(3.56,4.87,t):ease(3.72,5.28,t)):warm;
      const releaseShoulder=left?ease(-.32,.27,age):ease(-.15,.46,age);
      const relax=warmHands?releaseShoulder*(1-pulse(.36,1.15,4.24,left?5.55:6.33,age)):releaseShoulder;
      const drop=(left?.021:.013)*relax;
      contact(i,ease(-.3,.07,age)*(1-ease(0,.19,rub)));
      let foot=V(sign*.116-shift,rig.hip-.735-liftHip,.014+sign*.053-sway);
      if(phase==='waiting'&&origin.retreat){
        // Two small side steps into the recess. Each sole stays on the
        // gravel while its partner moves, instead of skating with the hip.
        const {progress,delta}=origin.retreat;
        const step=clamp(progress*4,0,4);
        const first=left?1:0;
        const f=clamp(step-first,0,1),g=clamp(step-first-2,0,1);
        foot.addScaledVector(delta,.5*(ease(0,1,f)+ease(0,1,g))-progress);
        foot.y+=.071*(sin(PI*f)+sin(PI*g));
      }
      let wrist=V(sign*.269,.883,-.095);
      const reach=V(sign*.06,-1,-.28),edge=V(0,-.15,1),elbow=V(sign*.5,-.27,.96);
      let curl=.39,pull=0,drape=0;
      const k=left?8:17;
      if(idle){
        const lift=ease(.01,.67,stand(k+1));
        const bodyX=sign*Math.max(.269,Math.abs(stand(k)));
        wrist.lerp(V(bodyX,rig.hip+.01+.68*stand(k+1),stand(k+2)*.86-.044),release);
        // The library hand waves briskly. Soften the change of direction
        // and let the forearm follow the raised palm.
        wrist.x+=.042*stand(k+6)*lift;
        reach.lerp(V(stand(k+6)*(1-.57*lift),stand(k+7),stand(k+8)),release);
        edge.lerp(V(1,.012,-.13+.14*stand(k+6)),lift);
        elbow.lerp(V(sign*.72+.103*stand(k+6),-1,.43),lift);
        curl-=.268*lift;
      }
      if(w){
        foot=internal(w.ankles[i]);
        wrist.lerp(V(sign*Math.max(.26,Math.abs(w.m[k])+.035),rig.hip+.021+w.m[k+1],w.m[k+2]*1.16-.034),w.envelope);
        elbow.lerp(V(sign*.73,-.56,.76),w.envelope);
        reach.z+=w.envelope*(w.m[k+2]-w.m[k+5])*1.85;
        if(!leaving&&t>path.duration+.57){
          const brace=left?V(-1.524,.924,.438):V(-1.069,.94,.696);
          brace.lerp(left?V(-1.343,.699,.205):V(-1.143,.785,.61),ask);
          // Leave room for the high knee on the cambered shoulder.
          if(!left){
            brace.z+=bank*(.108+.048*ask);
            brace.y+=bank*.056;
          }
          const set=ease(path.duration+.57,path.duration+1.09,t);
          wrist.lerp(internal(brace),set);
          wrist.x+=sign*.061*sin(PI*set);
          if(!left)elbow.x+=.65*ask+.425*set*(1-ask)+bank*.68*set;
        }
      }
      if(entry){
        const ankle=V(...track(left?leftHeel:rightHeel,t));
        const planted=1-(left?ease(3.26,3.62,t):ease(2.095,2.48,t));
        if(planted)ankle.y+=(path?.surface?.(ankle.x,ankle.z)??ground)*planted;
        foot=internal(ankle);
        if(!left){
          const room=bank*(1-ease(.045,.436,t));
          a.right.z+=room*.108;a.right.y+=room*.056;
          elbow.x+=.68*bank*(1-ease(.28,.67,t));
          a.right.z+=bank*.128*pulse(0,.18,.329,.449,t);
        }
        wrist=internal(left?a.left:a.right);
        if(!left){
          const brace=ease(2.38,3.52,t);
          reach.lerp(V(-.21,-.12,-1),brace);
          edge.lerp(V(.905,-.16,.09),brace);
        }
        const grip=pulse(.1,.4,.737,1.04,t);
        if(left)pull=pulse(1.92,2.48,5.094,5.44,t);
        curl=left?.244:.344+.61*grip-.212*ease(2.73,3.47,t);
        // Let the palm follow the forearm as the fingertips clear the bar.
        // Unwind first, then let the wrist travel back towards the lap.
        const unwind=left?pulse(5.071,5.185,5.269,5.429,t):0;
        const grasp=left?V(-1,.012+.34*unwind,-.213-.63*unwind):V(.9,-.438,-.06);
        const facing=left?ease(1.22,2.17,t):grip;
        reach.lerp(grasp.applyAxisAngle(up,-a.angle-heading),facing);
        edge.lerp((left?V(0,-.38,.88):V(0,0,1)).applyAxisAngle(up,-a.angle-heading),facing);
        const tuck=left?ease(.55,1.5,t):ease(.07,.81,t);
        elbow.z=lerp(.96,.52,tuck);elbow.y=lerp(-.27,-1,tuck);
        elbow.x+=sign*.28*tuck;
        if(!left){
          elbow.x+=1.64*pulse(-.065,.13,1.087,1.74,t);
          elbow.z-=.58*pulse(.013,.27,1.01,1.57,t);
        }
        if(left){
          const lead=pulse(2.9,3.24,3.44,3.85,t);
          elbow.x+=.47*lead+.30*pulse(4.58,5,5.41,5.73,t)+.32*pulse(4.8,4.98,5.133,5.31,t);
          elbow.z+=.27*lead;
        }
      }
      if(ride||entry&&t>4.89){
        const settle=ride?1:ease(left?5.25:5.14,ENTRY_SECONDS,t);
        const opening=ride?1:left?ease(5.094,5.4,t):ease(4.94,5.55,t);
        // Slide along the length of the hands. The heel of each palm
        // stays against the other, rolling slightly at the end of a stroke.
        const slide=(left?-.06:.94)*stroke,spacing=.0337+.0016*stroke**2;
        const axis=V(0,0,1),tilt=(.88+.035*stroke)*rub;
        const lap=left?V(-.539,.7635,-.181):V(-.271,.758,-.228);
        const together=V(sign*spacing,-.004*sign+.010*slide,.015*sign-.024*slide)
          .applyAxisAngle(axis,tilt).add(V(-.392,.876,-.259));
        const goal=lap.lerp(together,rub);
        drape=sit*(1-rub)*opening;
        goal.x+=(left?-.011:.046)*sin(rub*PI);
        // Follow each trouser leg up to its knee. The far hand rests
        // higher up the thigh so its fingers need less curl.
        goal.y+=.002*(1-rub)+.005*breathing*rub-(left?.027:.0122)*drape;
        wrist.lerp(internal(goal),settle);
        foot.lerp(internal(left?V(-.532,.426,-.637):V(-.32,.426,-.628)),settle);
        const palmSlope=.168+(left?.217:.171)*drape+.252*rub;
        const releasePull=entry?.288*(1-ease(5.22,5.69,t)):0;
        const along=lerp(left?.014:.077,sign*(.04*ease(-.38,.8,stroke)-.02)-.002,rub);
        reach.lerp(V(along,palmSlope-releasePull,-1).applyAxisAngle(axis,tilt),opening);
        edge.lerp(V(sign*(.905-.855*rub),-.16+(left?.275:.376)*drape-.87*rub,.09).applyAxisAngle(axis,tilt),opening);
        elbow.lerp(V(sign*(.68+.24*rub+(left?0:.38)*rest),-1,.42-.475*rub),settle);
        curl=lerp(curl,.132+(left?-.058:.024)*drape-.114*rub,opening);
      }
      const step=w?Math.min(1,(w.stride+i)%2):0;
      const pivot=left?-.96+.615*ease(.54,1.055,t)+.412*ease(1.60,2.05,t)-.067*ease(3.26,4.22,t)
        :-.96+.75*ease(1.102,1.556,t)+.21*ease(2.095,2.65,t);
      const rock=(a,b)=>-.21*sin(PI*2*clamp((t-a)/(b-a),0,1));
      const anklePitch=w?(.48*w.m[k+8]-.104*sin(step*PI*2))*pulse(0,.19,.82,1,step)*w.envelope:!entry?0:left?
        rock(.54,1.055)+rock(1.60,2.05)+.31*pulse(3.29,3.63,4.04,4.45,t):rock(1.102,1.556);
      const plant=left?ease(.46,.91,t):ease(.04,.465,t);
      const ankleYaw=entry?(pivot-heading)*(1-ease(4.7,5.78,t)):walk?wrap(path.heading+wrap(w.facing[i]-path.heading)*plant-heading):0;
      const knee=entry&&left?.25*pulse(3.72,4.077,4.21,4.531,t):0;
      p[left?'left':'right']={wrist,foot,reach,edge,elbow,curl,anklePitch,ankleYaw,knee,rub,pull,drape,drop,stroke};
    }
    // Retain the fitted door and foot contacts when another rider carries
    // something, reaches for the belt or gestures over their lap.
    pose?.(p,{phase,t,internal,ask,signalTime,hail:hail*pulse(.34,.88,1.71,2.15,signalTime)});
    rig.apply(p);
    return a?.angle??0;
  }
  return {plan,update,rig};
}
