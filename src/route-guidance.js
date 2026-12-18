import {traceRoute} from './county-route-planner.js';

export const distanceLabel=d=>d>=1000?(d/1000).toFixed(1)+' km':Math.round(Math.max(0,d)/5)*5+' m';

export function mapPin(planner,atlas,target,scale){
  const limit=Math.min(150,14/scale),hit=planner.nearest(target,limit);
  const wet=atlas.waterLevelAt(target.x,target.z)!==null;
  if(wet){
    const onBridge=hit&&hit.offset<9&&atlas.candidates(target.x,target.z).some(q=>q.structure==='deck'&&q.edge===hit.section.id);
    if(!onBridge)return {error:'Open water. Choose a bridge or a road on land.'};
  }
  if(!hit)return {error:'No road within '+Math.round(limit)+' m. Choose a road or landmark.'};
  return {hit,confirm:hit.offset>Math.min(25,6/scale)};
}

// Keep the exact route polyline, but turn a multi-piece junction into a single
// instruction at its entrance. A bend on the same street never cues a turn.
export function routeGuide(route){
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
    if(!arc.section.turn&&Math.abs(leg.to.s-leg.from.s)>.1){
      if(previous?.choice&&previous.arc.section.parent!==arc.section.parent){
        const a=previous.arc.exit,b=previous.shoulder||arc.enter;
        const angle=Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z);
        const at=previous.end;
        if(Math.abs(angle)>.29)turns.push({s:at.s,at,arrow:angle>0?'↱':'↰',name:arc.section.name});
      }
      previous={arc,choice:leg.choice};
    }
    traceRoute({moveTo:push,lineTo:push},{legs:[leg]});
    if(previous?.arc===arc)previous.end={...points.at(-1),index:points.length-1,points};
  }
  turns.push({s:distance,arrow:'●',name:route.name});
  let cursor=1;
  return function locate(pos,lookahead=0){
    let best=Infinity,progress=0,next=cursor;
    for(let i=Math.max(1,cursor-20);i<Math.min(points.length,cursor+48);i++){
      const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((pos.x-a.x)*dx+(pos.z-a.z)*dz)/(dx*dx+dz*dz)));
      const gap=Math.hypot(pos.x-a.x-t*dx,pos.z-a.z-t*dz);
      if(gap<best){best=gap;next=i;progress=a.s+t*(b.s-a.s);}
    }
    cursor=next;
    if(Math.hypot(pos.x-route.x,pos.z-route.z)<14&&distance-progress<25)return {arrived:true};
    if(best>30)return {lost:true};
    const turn=turns.find(t=>t.s>progress-7)||turns.at(-1);
    const cue={...turn,metres:Math.max(0,turn.s-progress)};
    if(lookahead>0){
      let lo=cursor,hi=points.length-1;
      while(lo<hi){
        const mid=(lo+hi)>>>1;
        if(points[mid].s<progress+lookahead)lo=mid+1;else hi=mid;
      }
      cue.ahead=points[lo];
    }
    return cue;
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
