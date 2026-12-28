import {traceRoute} from './county-route-planner.js';

export const distanceLabel=d=>d>=1000?(d/1000).toFixed(1)+' km':Math.round(Math.max(0,d)/5)*5+' m';

export function mapPin(planner,atlas,target,scale){
  const limit=Math.min(150,14/scale),hit=planner.nearest(target,limit);
  if(planner.knowledge){
    // A tap outside remembered geography must not answer whether there
    // is land, water, a bridge or a hidden place underneath it.
    if(!hit)return {error:"Choose a road you've driven or a place you've visited."};
    return {hit,confirm:hit.offset>Math.min(25,6/scale),label:'Marked road'};
  }
  const wet=atlas.waterLevelAt(target.x,target.z)!==null;
  if(wet){
    const onBridge=hit&&hit.offset<9&&atlas.candidates(target.x,target.z).some(q=>q.structure==='deck'&&q.edge===hit.section.id);
    if(!onBridge)return {error:'Open water. Choose a bridge or a road on land.'};
  }
  if(!hit)return {error:'No road within '+Math.round(limit)+' m. Choose a road or landmark.'};
  return {hit,confirm:hit.offset>Math.min(25,6/scale),label:hit.section.name};
}

// At both ends of Greywater Highway the two arms start nearly parallel.
// Measure how far the chosen arm peels off within the local road cue.
// A small kink or an ordinary road-name change should stay quiet.
function forkSide(incoming,at){
  const {points,index,s}=at;
  const end=Math.min(s+55,points.at(-1).s);
  if(end<=s)return 0;
  let i=index+1;
  while(points[i].s<end)i++;
  const a=points[i-1],b=points[i],t=(end-a.s)/(b.s-a.s);
  const x=a.x+t*(b.x-a.x)-at.x,z=a.z+t*(b.z-a.z)-at.z;
  const offset=incoming.x*z-incoming.z*x;
  return Math.abs(offset)>=3.5?Math.sign(offset):0;
}

// Keep the exact route polyline, but turn a multi-piece junction into a single
// instruction at its entrance. A bend on the same street never cues a turn.
const guidance=new WeakMap();
function buildGuide(route){
  const points=[],turns=[];
  let distance=0,previous;
  function push(x,north,y){
    const last=points.at(-1),gap=last?Math.hypot(last.x-x,last.z+north):0;
    if(last&&gap<.01)return;
    distance+=gap;
    points.push({x,y,z:-north,s:distance});
  }
  for(const leg of route.legs){
    const {arc}=leg;
    // The road into a site can run almost parallel to the through road.
    // Its short connector points from the centreline to the actual exit.
    if(arc.section.turn&&arc.section.approach&&previous&&!previous.arc.section.approach){
      previous.shoulder=arc.enter;
    }
    traceRoute({moveTo:push,lineTo:push},{legs:[leg]});
    if(!arc.section.turn&&Math.abs(leg.to.s-leg.from.s)>.1){
      const prior=previous?.arc.section;
      // A site's entrance, exit and campus drive share a parent but can
      // branch at distinct intersections inside the grounds.
      const insideSite=prior?.approach&&arc.section.approach&&prior.id!==arc.section.id;
      if(previous?.choice&&(prior.parent!==arc.section.parent||insideSite)){
        const a=previous.arc.exit,b=previous.shoulder||arc.enter;
        const angle=Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z);
        const at=previous.end;
        const side=Math.abs(angle)>.29?Math.sign(angle):route.knowledge&&forkSide(a,at);
        if(side)turns.push({s:at.s,at,arrow:side>0?'↱':'↰',name:route.knowledge?'':arc.section.name});
      }
      previous={arc,choice:leg.choice,end:{...points.at(-1),index:points.length-1,points}};
    }
  }
  turns.push({s:distance,arrow:'●',name:route.knowledge?'':route.name});
  return {points,turns,distance};
}

// The mesh samples from 17 metres before the turn to 59 metres after it.
// Clip the two bracketing segments as well, so a sparse survey doesn't
// pass a distant junction through the cue's point array.
function localTurn(at){
  const {points,index,s}=at;
  const start=Math.max(0,s-17),end=Math.min(points.at(-1).s,s+59);
  let first=index,last=index;
  while(first>0&&points[first].s>start)first--;
  while(last+1<points.length&&points[last].s<end)last++;
  function interpolate(a,b,s){
    const t=(s-a.s)/(b.s-a.s);
    return {x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z),s};
  }
  const bend=points.slice(first,last+1);
  if(bend[0].s<start)bend[0]=interpolate(bend[0],bend[1],start);
  if(bend.at(-1).s>end)bend[bend.length-1]=interpolate(bend.at(-2),bend.at(-1),end);
  return {...at,index:index-first,points:bend};
}

export function routeGuide(route){
  // Reopening the map from the same parked car can reuse the planned legs.
  // Share their geometry only. Each drive still owns its progress cursor.
  let data=route.knowledge&&guidance.get(route.legs);
  if(!data){
    data=buildGuide(route);
    if(route.knowledge)guidance.set(route.legs,data);
  }
  const {points,turns,distance}=data;
  let cursor=1;
  return function locate(pos){
    let best=Infinity,progress=0,next=cursor;
    for(let i=Math.max(1,cursor-20);i<Math.min(points.length,cursor+48);i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((pos.x-a.x)*dx+(pos.z-a.z)*dz)/(dx*dx+dz*dz)));
      const dy=Number.isFinite(pos.y)?pos.y-a.y-t*(b.y-a.y):0;
      if(Math.abs(dy)>=6)continue; // The deck overhead isn't this turn.
      const gap=Math.hypot(pos.x-a.x-t*dx,pos.z-a.z-t*dz,dy);
      if(gap<best){best=gap;next=i;progress=a.s+t*(b.s-a.s);}
    }
    cursor=next;
    // The shortest parking branch is only ten metres. Do not clear its
    // route or the final turn while the car is still on the through road.
    const stop=route.legs.at(-1)?.arc.section;
    const parking=!route.knowledge&&(stop?.approach||stop?.visitor);
    if(Math.hypot(pos.x-route.x,pos.z-route.z)<(parking?5:14)&&distance-progress<(parking?8:25)&&
      (!Number.isFinite(pos.y)||Math.abs(pos.y-points.at(-1).y)<6))return {arrived:true};
    if(best>30)return {lost:true};
    const turn=turns.find(t=>t.s>progress-7)||turns.at(-1);
    const metres=Math.max(0,turn.s-progress);
    if(route.knowledge){
      if(metres>120||turn.arrow==='●')return {};
      // Keep the same object so the 3D cue never restarts mid-turn.
      if(turn.at.points===points)turn.at=localTurn(turn.at);
    }
    return {...turn,metres};
  };
}

// A single, speed-dependent cue for an actionable fork. Hysteresis keeps
// braking on approach from hiding it. Expire if the driver stops to look.
export function turnNudge(){
  let active=-1,until=0;
  return (next,speed,now)=>{
    if(next.arrow!=='↰'&&next.arrow!=='↱')return null;
    if(active!==next.s){
      if(next.metres>Math.max(34,Math.min(120,speed*4.1)))return null;
      active=next.s;until=now+6200;
    }
    if(now>=until)return null;
    return {side:next.arrow==='↱'?'right':'left',at:next.at};
  };
}
