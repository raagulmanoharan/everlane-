import {billboardRoadObstruction,billboardSupportFootprints} from './clue-road-clearance.js';
import {roadApproachHeading} from './sign-orientation.js';

// Keep the released asset and its stable clue ID, but put the local
// preview close enough to belong to the underpass turn. County reference
// boards and all other destination clues are untouched.
export function returnCrossingPreview(clue,plan,{world,roadAt,heightAt,validPoint,otherClues=[]}){
 if(clue.id!=='echo_underpass:billboard'||plan.id!=='echo_underpass')return clue;
 const entry=plan.journey.junctions.find(p=>p.edge==='main');
 if(!entry||!Number.isFinite(entry.routeZ)||!clue.side)return clue;
 const width=clue.billboardWidth||plan.billboard.width;
 let best=null;
 for(const metres of [240,264,288,312,336,360,216,384])for(const side of [clue.side,-clue.side])for(const setback of [16,23,30]){
  const z=entry.routeZ+metres,x=world.roadCenter(z)+side*(world.roadHalfWidth(z)+width*.5+setback);
  if(world.bridgeAt?.(z)||world.bridgeAt?.(z+18)||world.bridgeAt?.(z-18)||!validPoint(x,z))continue;
  if(otherClues.some(c=>c.id!==clue.id&&Math.hypot(c.x-x,c.z-z)<55))continue;
  const y=heightAt(x,z),angle=roadApproachHeading(world,x,z,70)+Math.PI,co=Math.cos(angle),si=Math.sin(angle);
  const footHeights=[-width*.32,width*.32].map(v=>heightAt(x+co*v,z-si*v)-y);
  const relief=Math.max(...footHeights.map(Math.abs));
  if(!Number.isFinite(y)||!Number.isFinite(relief)||relief>3.1||Math.abs(y-world.roadHeight(z))>7)continue;
  const next={...clue,x,y,z,side,angle,footHeights};
  if(billboardSupportFootprints(next,width).some(p=>!validPoint(p.x,p.z))||billboardRoadObstruction(next,width,roadAt))continue;
  // Driver eye to centre of the print, sampled against real terrain. A flat
  // support does not make a good discovery cue if a crest hides the print.
  const blocked=[62,110,155].every(lead=>{
   const ez=z+lead,ex=world.roadCenter(ez)-1.8,ey=world.roadHeight(ez)+1.55;
   for(let i=1;i<12;i++){const t=i/12,xx=ex+(x-ex)*t,zz=ez+(z-ez)*t,yy=ey+(y+plan.billboard.height*.7-ey)*t;
    if(heightAt(xx,zz)>yy-.22)return true;}
   return false;
  });
  if(blocked)continue;
  const score=Math.abs(metres-252)*.11+Math.abs(y-world.roadHeight(z))*.82+relief*2+setback*.025+(side===clue.side?0:.22);
  if(!best||score<best.score)best={next,score};
 }
 // Do not admit a worse or unverified shoulder. Existing clue remains usable.
 return best?.next??clue;
}
