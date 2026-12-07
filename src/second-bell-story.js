import {localRoadPoint,worldRoadPoint} from './destination-road-network.js';

export const JUNE_LINES=Object.freeze({
 pickup:'Are you going past the crossing? Anywhere the other side will do.',
 seat:'Sorry about the seat. I thought the bus still ran on Sundays.',
 clue:'We used to turn the radio off down there. There was the bell above the road, and one underneath. Same note. A little late.',
 father:'He went down to help a driver. I was still waiting at the bus stop when it got dark.',
 answer:'I’d forgotten how long the gap was.',
});
export function secondBellAnchors(plan){
 if(plan?.id!=='echo_underpass')return null;
 const stop=plan.journey?.stops?.find(s=>s.name==='Booth photograph turnout');
 const under=plan.journey?.underpass;
 if(!stop||!under)return null;
 // Use the open apron at the authored stop, offset from the primary through line.
 const bay={...worldRoadPoint(plan,stop.x+6.2,stop.z-1),y:stop.y,
  inApron:p=>{const local=localRoadPoint(plan,p.x,p.z);return local.x>=stop.x+5&&local.x<=stop.x+7.8&&Math.abs(local.z-(stop.z-1))<=2.6;}};
 return {bay,under:{x:under.x,z:under.z,y:under.floor,deck:under.y},
  reply:{x:under.x+14,z:under.z-12,y:under.floor-2}};
}
const planar=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
export function createSecondBell(anchors,emit=()=>{}){
 let riding=false,first=false,second=false,shown=false,left=false,clue=false,ask=false;
 let active=false,offer=false,parked=false,rideTime=0,clock=0,echoAt=Infinity,replyAt=Infinity;
 const said=new Set();
 const line=(id)=>{if(said.has(id))return;said.add(id);emit({type:'line',id,text:JUNE_LINES[id]});};
 return {
  offerLift(){if(!active||!offer||riding||left||first)return false;riding=true;offer=false;line('pickup');return true;},
  askFather(){if(!active||!parked||!riding||!clue||ask)return false;ask=true;line('father');return true;},
  quiet(){if(!active||!parked||!riding)return false;riding=false;left=true;emit({type:'quiet'});return true;},
  update(dt,p,speed,{enabled=true,grounded=true}={}){
   active=enabled;if(!enabled){offer=false;parked=false;return;}
   const step=Math.max(0,Math.min(.1,dt));clock+=step;
   const atBay=(anchors.bay.inApron?.(p)??(planar(p,anchors.bay)<=2))&&Math.abs(p.y-anchors.bay.y)<2.8;
   parked=atBay&&Math.abs(speed)<.5&&grounded;
   offer=parked&&!riding&&!left&&!first;
   const range=planar(p,anchors.under);
   if(riding){rideTime+=step;if(rideTime>12&&range>105)line('seat');
    if(!clue&&range<210){clue=true;line('clue');}
   }
   // The highway deck shares this horizontal coordinate. Only the
   // physical lane beneath it can ring the bell.
   if(!first&&range<11&&Math.abs(p.y-anchors.under.y)<4&&p.y<anchors.under.deck-3&&grounded){
    first=true;if(riding&&!clue){clue=true;}
    emit({type:'bell',id:'above',position:{...anchors.under,y:anchors.under.deck+1}});
    if(riding){echoAt=clock+1.1;shown=true;}
   }
   if(shown&&!second&&clock>=echoAt){second=true;replyAt=clock+3;emit({type:'bell',id:'below',position:anchors.reply});}
   if(riding&&second&&clock>=replyAt){replyAt=Infinity;line('answer');}
  },
  get state(){return {riding,offer,parked,clue,asked:ask,first,second,quiet:left};},
 };
}
