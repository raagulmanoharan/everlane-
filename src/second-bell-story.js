import {localRoadPoint,worldRoadPoint} from './destination-road-network.js';

export const JUNE_LINES=Object.freeze({
 pickup:'Thanks. I’m in no rush, if you’re going the long way.',
 seat:'Sorry about the seat. I thought the bus still ran on Sundays.',
 thought:'You can stop going somewhere and still know every turn. I think that’s a kind of homesickness.',
 memory:'There was a bell up at the crossing. Just when I thought it was done, I’d hear it again, down by the water.',
 father:'He used to work at the crossing. For years I took the long way round. Then one day I couldn’t remember why.',
 parting:'Here’s fine. It was nice not having to fill the silence.',
});
export function secondBellAnchors(plan){
 if(plan?.id!=='echo_underpass')return null;
 const stop=plan.journey?.stops?.find(s=>s.name==='Booth photograph turnout');
 const under=plan.journey?.underpass;
 if(!stop||!under)return null;
 // Use the supported stopping bay exercised by the continuous driving pilot.
 // The draft's 2.8 m pickup strip beside the booth was a different location.
 const apron=plan.campus?.foundations?.[0],court=plan.forecourt;
 const bayX=court?court.x+court.width*.32:stop.x+6.2;
 const bayZ=apron?apron.z-apron.depth/2+27:stop.z-1;
 const bay={...worldRoadPoint(plan,bayX,bayZ),y:stop.y,local:{x:bayX,z:bayZ},
  inApron:p=>{const local=localRoadPoint(plan,p.x,p.z);return Math.abs(local.x-bayX)<=3&&Math.abs(local.z-bayZ)<=4;}};
 // A waiting figure occupies the soil-side edge, outside the vehicle apron.
 const figure={...worldRoadPoint(plan,bayX+4.4,bayZ-1.2),y:stop.y,angle:plan.angle||0};
 return {bay,figure,under:{x:under.x,z:under.z,y:under.floor,deck:under.y},
  reply:{x:under.x+14,z:under.z-12,y:under.floor-2}};
}
const planar=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
// Timings count settled driving, not the clock on the wall. These are
// earliest opportunities, not deadlines. A missed beat does not stack.
const rideBeats=[['seat',13],['thought',55],['memory',125]];
export function createSecondBell(anchors,emit=()=>{},{saved,persist=()=>{}}={}){
 let phase=saved==='spent'?'spent':saved==='heard'||saved==='ready'?'ready':'unheard';
 let riding=false,above=false,second=phase==='spent',left=false,ask=false;
 let active=false,nearby=false,offer=false,parked=false,rideTime=0,clock=0,nextLine=0,finishMemoryAt=Infinity,echoAt=Infinity;
 let armed=false,beat=0,echoDirection=-1;
 const said=new Set();
 const unfinishedMemory=()=>{if(finishMemoryAt!==Infinity){finishMemoryAt=Infinity;said.delete('memory');beat=Math.min(beat,2);nextLine=clock+8;}};
 const save=next=>{phase=next;persist(next);};
 const line=(id,hold=8)=>{if(said.has(id))return false;said.add(id);nextLine=clock+hold;emit({type:'line',id,text:JUNE_LINES[id]});return true;};
 return {
  offerLift(){if(!active||!offer||riding||left)return false;riding=true;offer=false;line('pickup');return true;},
  askFather(){if(!active||!parked||!riding||!said.has('memory')||ask||clock<nextLine)return false;ask=true;line('father');return true;},
  quiet(){if(!active||!parked||!riding)return false;riding=false;left=true;offer=false;finishMemoryAt=Infinity;
   if(phase==='heard')save('ready');emit({type:'quiet'});line('parting');return true;
  },
  suspend(){active=false;offer=false;parked=false;nearby=false;unfinishedMemory();},
  update(dt,p,speed,{enabled=true,grounded=true,calm=true}={}){
   active=enabled;if(!enabled){nearby=false;offer=false;parked=false;return;}
   const step=Math.max(0,Math.min(.1,dt));clock+=step;
   const atBay=(anchors.bay.inApron?.(p)??(planar(p,anchors.bay)<=2))&&Math.abs(p.y-anchors.bay.y)<2.8;
   parked=atBay&&Math.abs(speed)<.5&&grounded;
   offer=parked&&!riding&&!left;
   nearby=planar(p,anchors.bay)<42&&Math.abs(p.y-anchors.bay.y)<4&&!riding&&!left;
   const range=planar(p,anchors.under);
   if(range>42&&grounded)armed=true;
   if(riding){
    const settled=grounded&&calm&&Math.abs(speed)>4&&Math.abs(speed)<31&&range>185;
    if(settled)rideTime+=step;
    if(clock>=finishMemoryAt){finishMemoryAt=Infinity;if(phase==='unheard')save('heard');}
    if(settled&&clock>=nextLine&&rideBeats[beat]&&rideTime>=rideBeats[beat][1]){
     const id=rideBeats[beat++][0];line(id,id==='memory'?10:8);
     if(id==='memory')finishMemoryAt=clock+10;
    }
   }
   // An ordinary visit never closes the lift. The highway deck shares
   // the horizontal coordinate and must not count as the lower drive.
   if(armed&&range<11&&Math.abs(p.y-anchors.under.y)<4&&p.y<anchors.under.deck-3&&grounded){
    armed=false;above=true;unfinishedMemory();
    emit({type:'bell',id:'above',position:{...anchors.under,y:anchors.under.deck+1}});
    if(!riding&&phase==='ready'){echoAt=clock+1.1;echoDirection=p.x<anchors.under.x?1:-1;}
   }
   if(clock>=echoAt){
    echoAt=Infinity;
    if(!riding&&phase==='ready'&&range<85){second=true;save('spent');emit({type:'bell',id:'below',position:anchors.reply,direction:echoDirection});}
   }
  },
  get state(){return {riding,nearby,offer,parked,clue:said.has('memory'),asked:ask,first:above,second,quiet:left,phase};},
 };
}
