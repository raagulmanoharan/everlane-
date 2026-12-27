// The centre space follows the existing Second Bell stop. The whole manoeuvre
// fits on the original concrete apron, between the pairs of lamps at Z −64
// and −36. No second parking pad or additional terrain widening is necessary.
export const RETURN_BAY=Object.freeze({x:40,z:-50,name:'Booth photograph turnout',noPad:true});

export function addReturnAccess(journey,y){
 const {x,z,name}=RETURN_BAY;
 const stop=journey.stops.find(s=>s.name===name);
 if(stop)Object.assign(stop,{x,z});
 if(journey.edges.some(e=>e.id==='photo'))return;
 // Use the same nodes for both approaches. A full apron width accommodates
 // turning in and backing out without leaving the paved driving surface.
 const points=Array.from({length:x/2+1},(_,i)=>({x:i*2,z,y,s:i*2,structure:'ground'}));
 journey.edges.push({id:'photo',role:'return-apron',surface:'asphalt',structure:'ground',
  width:24,length:x,points,targetSpeed:2});
}

export function markReturnBays({box,lamp,bench,ink,solid}){
 const {x,z}=RETURN_BAY;
 // Nose-in towards local +X, perpendicular to the drive through the booths.
 for(const dz of [-4.2,-1.4,1.4,4.2])box(x,.075,z+dz,5.1,.014,.065,ink);
 box(x+2.53,.075,z,.065,.014,8.4,ink);
 lamp(x+9,z+5,4.7);
 bench(x+6,z+4.8);
 // The general scenery helpers omit colliders. These two pieces stand
 // within the reachable apron beyond the painted ends of the stalls.
 solid(x+9,2.35,z+5,.15,4.7,.15);
 solid(x+6,.55,z+4.84,2.1,1.1,.65);
}
