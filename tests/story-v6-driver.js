// Compiled only for the opt-in browser test build. The test driver follows
// the survey using the same analogue steering, brakes, accelerator and Jolt
// pose sampler as a phone. One simulation clock, no position writes or jumps.
// Between screenshots skip GPU submissions. This is a continuity test, never
// a performance or frame pacing measurement.
import {safeDoorPath} from '../src/narrative/places.js';
import {knowledgeKeys} from '../src/narrative/knowledge.js';
import {storyRoute} from '../src/narrative/v6-route.js';
import {boardingControls} from '../src/narrative/boarding-shot.js';

export function createRoadTest({story,film,county,car,world,physics,poses,cockpit,
  camera,cameras,position,syncPose,environment,knowledge,render,carYaw,journey,post,engine,view,look,touch}){
  const path=[],a=county.points;
  let metres=0;
  const route=storyRoute(county);
  for(const {road,from,to,direction:d} of [...route,...route.slice(1,10)]){
    const r=county.roads.get(road);
    for(let j=from;j!==to+d;j+=d){
      const i=(r.start+j)*8;
      if(j===from&&path.length)continue;
      if(j!==from)metres+=(a[i+3]-a[i+3-8*d])*d;
      path.push({road,index:j,x:a[i],z:a[i+2],tx:d*a[i+4],tz:d*a[i+5],metres});
    }
  }
  const input={gas:0,brake:0,steering:0,size:1,has(name){return this[name]>0;}};
  let reel=false,lastCut=-1,nextView=45,pulling=false,side=1.68;
  let i=0,previousExit=0,seconds=0,prior='',peak=0,lastLine,stop,halt=0;
  const log=[],engineTrace=[],seen=new Set();
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const dist=p=>Math.hypot(p.x-position.x,p.z-position.z);
  function step(pass,limit=55,pauseAt=0){
    if(story.locked){
      const c=story.qa.context();
      seconds+=.1;
      environment.update(.1,position);
      story.update(.1,position,0,environment.state,cameras.mode,new Set(),true,false,false,false,false,.1);
      if(c.ending.age===0)return 'black';
      if(!document.querySelector('.afterimage button').hidden)return 'second-key';
      return;
    }
    let aim=i;
    for(let j=i+1;j<Math.min(i+4,path.length);j++)if(dist(path[j])<dist(path[i]))i=j;
    const p=path[i],speed=-physics.speed(),yaw=carYaw(),c=Math.cos(yaw),s=Math.sin(yaw);
    const prev=story.qa.context(),phase=story.riderPhase;
    const frame=phase==='idle'?{}:story.qa.inspect();
    // No pickup coordinates or braking from the driver. On the missed
    // route, stay wide in the other lane while passing the lay-by.
    const wide=phase==='waiting'&&(pass===true||pass===frame.offer?.id);
    side=clamp(wide?-1.58:1.68,side-.13,side+.13);
    if(frame.ride?.exit&&phase==='riding'&&halt>56){
      // An actual barrier or junction vetoed the requested stop. Drive on.
      stop=null;halt=0;previousExit=p.metres+38;
    }
    if(frame.ride?.exit&&!stop&&phase==='riding'&&previousExit<p.metres){
      sites: for(let j=i+1;j<path.length&&path[j].metres-p.metres<250;j++){
        const q=path[j];
        if(q.metres-p.metres<65)continue;
        for(const offset of [2.47,3.37,2.2,2.85]){
          const x=q.x+q.tz*offset,z=q.z-q.tx*offset,heading=Math.atan2(-q.tx,-q.tz);
          for(const reach of [2.44,3.1]){
            const probe={x:x+reach*q.tz-.86*q.tx,z:z-reach*q.tx-.86*q.tz};
            if(safeDoorPath(world,{x,z,heading},probe)){stop={x,z,offset};break sites;}
          }
        }
      }
      if(!stop)previousExit=p.metres+110;
    }
    if(stop&&(!frame.ride?.exit&&phase==='riding'||phase==='departed'||phase==='idle'||phase==='missed')){
      stop=null;halt=0;
    }
    const dx=stop?stop.x-position.x:0,dz=stop?stop.z-position.z:0;
    const left=stop?(dx*-s-dz*c):Infinity;
    const lateral=stop?clamp((48-left)/22,0,1):0;
    const look=Math.max(10,speed*1.42);
    while(aim<path.length-1&&path[aim].metres<p.metres+look)aim++;
    const q=path[aim];
    const offset=side+lateral*((stop?.offset??3.37)-side);
    const x=q.x+q.tz*offset-position.x,z=q.z-q.tx*offset-position.z;
    const turn=2*(x*c-z*s)*Math.max(speed*speed,104)/(9*(x*x+z*z));
    input.steering=clamp(turn,-.85,.85);
    const target=Math.min(limit/3.6,Math.sqrt(4.7*Math.max(0,left-.6)));
    input.gas=clamp((target-speed)*.34+.085,0,.82);
    input.brake=clamp((speed-target)*.22,0,.73);
    if(pauseAt&&story.elapsed>=pauseAt&&story.elapsed<pauseAt+17){
      input.gas=0;input.brake=speed>.2?.62:1;
    }
    if(stop&&left<=1.2){
      input.gas=0;input.brake=1;
      if(++halt>300)throw Error('No transition at '+p.road+' '+p.index+' '+phase+' '+JSON.stringify({distance:dist(stop),speed,position,stop,state:prev.rider?.stopped,roadside:frame.offer?.site?.id}));
    }
    const controls=boardingControls(story.pickup,input);
    const dt=.1;
    for(let j=0;j<6;j++)poses.step(1/60,controls);
    syncPose(dt,1);
    touch?.meters(Math.abs(physics.speed()),6);
    seconds+=dt;
    const error=Math.max(0,dist(p)-6);
    peak=Math.max(error,peak);
    if(dist(p)>22||physics.recovery.pending)throw Error('Driver departed route '+JSON.stringify({seconds,i,p,speed,yaw,error,position,steer:input.steering,recovery:physics.recovery.reason}));
    cockpit.cabin.position.copy(position);cockpit.cabin.quaternion.copy(car.quaternion);
    cockpit.cabin.updateMatrixWorld(true);
    const heading=carYaw(),grounded=physics.vehicle.hasGroundContact();
    environment.update(dt,position);
    const state=environment.state;
    // Record a short continuous motor trace around the voluntary stop
    // (or a matched pass at the same point). QA only. No player data.
    const sampleTime=story.elapsed-(pauseAt||2520);
    if(sampleTime>=-8&&sampleTime<30){
      const {rpm,load,displayGear}=physics.drivetrain;
      const contact=physics.audioState();
      engineTrace.push({t:+sampleTime.toFixed(2),speed:+Math.abs(physics.speed()).toFixed(3),
        rpm:Math.round(rpm),load:+load.toFixed(3),gear:displayGear,
        rain:state.rainIntensity,wetness:state.wetness,surface:contact.wheels?.[0]?.surface,
        wipers:cockpit.state.glass?.wipersActive});
    }
    knowledge?.update({position,heading,speed,weather:state,dt,grounded});
    if(grounded)journey.checkpoint(county,position,heading,dt,false,world);
    story.update(dt,position,-physics.speed(),state,cameras.mode,controls,true,cameras.transitioning,
      engine(),false,true,dt);
    if(story.locked){
      const first=story.qa.inspect().memories.window;
      const address=first?.entry||first?.approach;
      i=path.findLastIndex(q=>q.road===address?.road&&q.index===address.index);
      if(i<0||dist(path[i])>12)i=path.findLastIndex(q=>q.road==='coast-feeder-88'&&q.index===62);
      if(dist(path[i])>12)throw Error('Wrong coastal return '+JSON.stringify({address,i,position}));
      stop=null;halt=0;
      return;
    }
    const current=story.qa.context(),rider=story.riderPhase,line=current.sound.line;
    const started=!pulling&&!!current.rider?.pullIn;
    pulling=!!current.rider?.pullIn;
    if(started||rider!==prior||line&&line!==lastLine||prev.window.open===0&&current.window.open>0){
      log.push({at:+story.elapsed.toFixed(2),km:+(p.metres/1000).toFixed(3),line,rider,...(started?{automatic:current.rider.id,kmh:+(speed*3.6).toFixed(1),driverBrake:input.brake}:{}),road:p.road,station:p.index});
      prior=rider;
    }
    lastLine=line;
    let mark;
    if(p.road==='greywater-coast/part-86-1'&&p.index===28)mark='fenwick';
    if(line==='window04')mark='coast';
    if(current.window.open>.98)mark=current.window.final?'return':'window';
    if(line==='familiarity02')mark='bend';
    const role=current.rider?.id;
    if(started)mark=role+'-approach';
    if(rider==='waiting'&&frame.offer&&dist(frame.offer.site)<18)mark=role+'-verge';
    if(rider==='entry'&&current.rider.age>1.18){
      const age=current.rider.age;
      mark=role+(age>7.09?'-settled':age>6.85?'-contact':age>6.77?'-latch':age>6.18?'-belt':age>3?'-dash':'-glass');
    }
    if(pulling&&current.rider.approachZ> -9)mark=role+(current.rider.stopped>.5?'-wait':'-hail');
    if(rider==='riding'&&line&&line.endsWith('03'))mark=role+'-cabin';
    if(rider==='exiting'&&current.rider.age>1.6)mark=role+'-empty';
    if(line&&['photographer09','photographer12','stranger14'].includes(line))mark=line+'-cabin';
    if(line&&['cinema01','stranger16','driver01','house01','road01','meridian02','destination06','reveal13','loss07'].includes(line))mark=line;
    if(p.road==='coast-feeder-88'&&p.index===28)mark=story.phase==='reversal'?'remember':'visit';
    if(current.ending.roll>1.75)mark='credits';
    if(story.phase==='continued')mark='continued';
    // Keep normal chase views separate from the manual passenger glances.
    if(p.road==='coast-feeder-68'&&[456,462,584,586,591,597].includes(p.index))mark='street-'+p.index;
    if(p.road==='belt--24-4/part-7-2'&&[130,136].includes(p.index))mark='institute-'+p.index;
    if(rider==='entry'&&current.rider.age>=3.45&&current.rider.age<3.64)mark=role+'-middle';
    if(rider==='entry'&&role==='photographer'){
      const age=current.rider.age;
      if(age>=3.12&&age<3.31)mark='photographer-handoff';
      if(age>=4.11&&age<4.27)mark='photographer-ground';
      if(age>=3.89&&age<4.08)mark='photographer-lean';
      if(age>=4.27&&age<4.46)mark='photographer-release';
    }
    if(rider==='riding'&&role==='stranger'){
      const age=current.rider.age,turn=story.elapsed-(frame.effects.page??Infinity);
      for(const t of [6,13,19])if(age>=t&&age<t+.19)mark='wait-'+t+'-cabin';
      for(const [t,label] of [[.16,'early'],[.6,'look'],[2.5,'hold'],[4.15,'rest']])
        if(turn>=t&&turn<t+.19)mark='paper-'+label+'-cabin';
      if(turn>=1.24&&turn<1.43)mark='paper-cabin';
    }
    if(rider==='exiting'){
      const age=current.rider.age;
      if(age>=.72&&age<.91)mark=role+'-last';
      if(age>=2.35&&age<2.54)mark=role+'-vacant';
    }
    if(line&&['reveal14','reveal15','reveal17','reveal23','loss05','loss08','destination09','stop01','stop04'].includes(line))mark=line;
    if(current.ending.reveal>0&&current.ending.reveal<4)mark='wake-'+Math.floor(current.ending.reveal);
    if(mark&&!seen.has(mark)){seen.add(mark);return mark;}
    if(reel){
      const at=story.elapsed, age=current.rider?.age||0;
      const cut=rider==='entry'||rider==='exiting'||current.rider?.pullIn;
      const inside=rider==='riding'&&age>1&&age<4;
      const approach=rider==='waiting'&&frame.offer&&dist(frame.offer.site)<62;
      const gap=cut?.199:inside?.399:approach?.699:0;
      if(gap&&at-lastCut>=gap){
        lastCut=at;
        return 'sample-'+at.toFixed(1)+(inside?'-cabin':'');
      }
      if(at<1200&&at>=nextView&&!cut&&!inside&&!story.locked){
        nextView=at+34;
        return 'road-'+at.toFixed(1);
      }
    }
  }
  function run({pass=false,limit=55,end=1200,ticks=150,samples=false,pauseAt=0}={}){
    reel=samples;
    let mark;
    for(let n=0;n<ticks&&story.elapsed<end;n++){
      mark=step(pass,limit,pauseAt);
      if(mark||story.riderPhase==='loading'||n>=3&&story.riderPhase==='idle'&&story.qa.context().where?.upcomingBay)break;
    }
    const {completed,heard,ride,rides,echoAt,effects,phase,sequence}=story.qa.inspect();
    return {seconds,at:story.elapsed,km:path[i].metres/1000,mark,phase,completed,heard,ride:ride?.id,
      echoAt,effects,rides,sequence:sequence?.key,rider:story.riderPhase,locked:story.locked,ending:story.qa.context().ending,engine:engineTrace.splice(0),log:log.splice(0)};
  }
  function draw(id){
    if(id.endsWith('cabin')||id==='window'||id==='return'){
      view('cockpit');look(1.53,-.107);
      for(let n=0;n<10;n++)syncPose(.1);
    }
    world.preload(position);
    syncPose(0);
    post.resetMotion();render(0,1);
    if(id.endsWith('cabin')||id==='window'||id==='return'){
      look(0,.025);view('third-person');
    }
  }
  function section(seconds,kilometres){
    // Focused QA runs start in a surveyed lane, explicitly marked as jumps.
    i=path.findIndex(q=>q.metres>=kilometres*1000);
    const p=path[i],road=county.roads.get(p.road);
    if(i<0||p.index<1||p.index>=road.count-2||p.tz*county.points[(road.start+p.index)*8+5]<0)
      throw Error('Choose a forward interior segment');
    window.__everwild.relocateCounty(p.road,p.index/(road.count-1));
    story.qa.jump(seconds);
    return p;
  }
  // Still studies on adapters slower than the soundtrack. The host first
  // suspends the native animation loop while the menu is up. Walk the real
  // opening clock forward only, including the audio/caption and finish hooks.
  function studyOpening(time,drawFrame){
    if(!film?.active||film.held||time<film.time||time>45)throw Error('Invalid opening sample '+time);
    for(let n=0;film.active&&time-film.time>1e-6&&n<3000;n++)
      film.advance(Math.min(1/60,time-film.time));
    if(time===45&&film.active)film.advance(1/60);
    if(film.active&&Math.abs(film.time-time)>.001)throw Error('Opening did not advance');
    if(drawFrame){post.resetMotion();render(0,1);}
    return film.state;
  }
  // Read only the disposable QA map slot. A fresh map instance can now
  // paint this exact drive at multiple resolutions without moving the car.
  function chartStudy(){
    if(!knowledge.save())throw Error('Map checkpoint failed');
    const {elapsed,heard,memories,completed,rides,decline,reversed,phase,version}=story.qa.inspect();
    const {x,z}=physics.body.linvel();
    return {position:{x:position.x,y:position.y,z:position.z},bearing:Math.hypot(x,z)<.4?null:Math.atan2(x,z),
      story:{elapsed,heard,memories,completed,rides,decline,reversed,phase,version},
      keys:knowledgeKeys(true).map(k=>[k,journey.storage.getItem(k)]).filter(([,v])=>v!=null)};
  }
  return {run,draw,section,engine,studyOpening,chartStudy,inspect:()=>({i,seconds,peak,here:path[i],position,stop,phase:story.riderPhase})};
}
