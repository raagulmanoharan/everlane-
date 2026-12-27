import {roadStation} from './turnouts.js';
import {countySigns} from '../county-wayfinding.js';

// Indices in the shipping county atlas. This is a survey for cues and replay.
// It never changes the graph, chosen route, steering or speed.
export const V6_START=Object.freeze({id:'elsewhere',road:'coast-feeder-88',index:430,direction:-1});
export const V6_COAST=Object.freeze({road:V6_START.road,index:62,direction:-1});
export const TOWN_ROAD='coast-feeder-68';
export const SHELTER=Object.freeze({road:'belt--24-4/part-1-2',index:28});
export const MERIDIAN=Object.freeze({road:'belt--24-4/part-7-2',index:138});
// The last loft ends at 4824 m. The summer field occupies the open bank
// beyond the town. Local +X points up the approach, +Z towards the road.
export const FIELD=Object.freeze({index:637,x:0,y:6.84,z:-12.4,width:15.6,height:7.9,
  signX:4.8,signZ:-1.85,signYaw:1.18,signY:2.94,gateOffset:19.8});

// The former overflow strip has a view over the benches. The walking gate
// stays on the screen side of the last taper. Both ends rejoin the same road.
export const FIELD_ID='greyhaven_field';
export const FIELD_NAME='Greyhaven Picture Field';
export function cinemaParking(county){
  const index=FIELD.index-6,road=TOWN_ROAD,edge=county.roads.get(road).width/2;
  return {id:FIELD_ID,name:FIELD_NAME,road,index,...roadStation(county,road,index,1,-edge-2.25)};
}

// Fit the old seating terrace into the hill. Blend out before the shoulder
// and the natural crest, preserving both the road and the bank under the feet.
export function summerField(p){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x,z:p.z,
    // Preserve the wild banks around the field. Reserve just the timber
    // seating, central aisle and cross passage from the steps to the gate.
    clearance(x,z){
      const dx=x-p.x,dz=z-p.z,u=dx*c-dz*s,v=dx*s+dz*c;
      const seats=Math.max(7.35-u,u-16,Math.abs(v-FIELD.z)-5.78);
      const aisle=Math.max(15.4-u,u-20.9,FIELD.z-1-v,v+.35);
      const cabin=Math.max(Math.abs(u-24)-5,Math.abs(v+28.4)-5);
      const walk=Math.max(Math.abs(u-21)-2,Math.abs(v+18.7)-5.9);
      return Math.min(seats,aisle,cabin,walk);
    },
    grade(x,z,base){
      const dx=x-p.x,dz=z-p.z,u=dx*c-dz*s,v=dx*s+dz*c;
      // The projectionist's stair meets the far end of the bench
      // aisle. A shallow grass swale leaves the image clear from the
      // upper parking lane. Avoid cutting through the road above it.
      if(u>16&&u<92){
        const across=Math.abs(v-FIELD.z+.056*u);
        const edge=Math.max((across-7.35)/5.8,(23-u)/7,(u-73)/19,0);
        if(edge<1){
          const floor=p.y+2.34-u*.026+.001*across*across;
          base-=Math.max(0,base-floor)*(1-edge*edge*(3-2*edge));
        }
        const apron=Math.max((Math.abs(u-21.85)-1)/2.15,(Math.abs(v+23.1)-1.15)/2.6,0);
        if(apron<1)base+=(p.y+2.18-base)*(1-apron*apron*(3-2*apron));
      }
      const distance=Math.max(Math.abs(u-10)-10,Math.abs(v-FIELD.z)-6.8);
      if(distance>=5.4)return base;
      const k=Math.max(0,distance/5.4),target=p.y+.54+u*.069-(v-FIELD.z)*.026;
      return target+(base-target)*k*k*(3-2*k);
    }
  };
}

// Six decisions where following the straightest lane can miss the next
// settlement. Use real road names on the existing county boards. Keep the
// shared county plan pristine for Free Roam, including its reverse faces.
export function storySigns(county){
  const local=new Map([
    ['coast-feeder-88:coast:88/arm-2:-1',['Greyhaven','GREYWATER COAST ROAD','↖']],
    ['greywater-coast/part-68-2:coast:68/arm-1:-1',['Greyhaven','HEADLAND APPROACH','↖']],
    ['regional-145/part-3-2:regional:145:curve:2/arm-1:1',['West Coast Road','VIA MERE COUNTY ROAD','←']],
    ['regional-145:valley--24-3:access:63/arm-2:1',['West Coast Road','MERE DOWNS','←']],
    ['belt--24-4/part-7-2:valley--24-4:access:68/arm-0:1',['Mere Downs Lane','HEADLAND APPROACH','←']],
  ].map(([key,info])=>['county-sign:'+key,info]));
  const signs=countySigns(county).map(sign=>{
    const info=local.get(sign.id);
    if(!info)return sign;
    const [title,subtitle,arrow]=info;
    return {...sign,title,subtitle,arrow,oneSided:true};
  });
  // The final 85 m fork is too short for the shared generator's 140 m
  // setback. Put its ordinary advance board on the preceding road piece.
  const road='regional-106/part-1-2';
  const p=roadStation(county,road,166,1,county.roads.get(road).width/2+3.2);
  signs.push({id:'mere-downs:headland',road,x:p.x,z:p.z,heading:p.yaw,routeZ:p.z,
    title:'Headland Approach',subtitle:'GREYWATER COAST ROAD',arrow:'↖',oneSided:true});
  return signs;
}

export function townAddresses(county){
  // Greyhaven has a gap between lots at s=3681 and s=3777. Three
  // trees on the left precede the empty plot by 12–24 m. Cant the
  // doorway up the lane. The near gable breaks cover first, then the
  // white window frames slide clear before the driver draws level.
  const house=roadStation(county,TOWN_ROAD,463,1,13);
  house.yaw+=Math.PI/2-.42;
  const cinema=roadStation(county,TOWN_ROAD,FIELD.index,1,-8);
  cinema.yaw-=Math.PI/2;
  const photograph=roadStation(county,'greywater-coast/part-84-1',61,-1,7.55);
  photograph.yaw+=Math.PI/2-.58;
  // A glass shelter on the valley road, then the empty civic frontage
  // on the climb. Both are clear of the county's existing verges.
  const recruitment=roadStation(county,SHELTER.road,SHELTER.index,1,8.8);
  recruitment.yaw+=Math.PI/2;
  const meridian=roadStation(county,MERIDIAN.road,MERIDIAN.index,1,7.9);
  meridian.yaw+=Math.PI/2;
  return {house,cinema,photograph,recruitment,meridian};
}

// Greywater has two exits at the headland. These stations mark the first
// unmasking of a turn, along the lane in which it was surveyed. The
// straights by the port and the crossings are deliberately absent.
const curves=new Map();
// A long-radius curve on the map can still read as a straight through
// windscreen rain. Only keep turns with a clear swing in the near 80 m
// of the chase view. If a driver has already passed the last headland
// switchback before 07:00, let this optional exchange expire in town.
for(const [part,index] of [[87,20],[86,62],[85,27],
  [89,22],[91,24],[92,40],[94,23],[95,22],[96,22],[97,21],[98,48],[99,45]]){
  curves.set('greywater-coast/part-'+part+'-1',{index,direction:part<88?-1:1});
}

export function sampleBend(county,q,direction,speed){
  const turn=curves.get(q.edge);
  if(!turn||turn.direction!==direction||q.structure!=='ground'||speed<2)return null;
  const metres=(county.points[(q.road.start+turn.index)*8+3]-q.s)*direction;
  if(metres>=-13&&metres<9)return {bendVisible:q.edge};
  if(metres>=9+speed*4&&metres<Math.min(235,9+speed*12))return {bendAhead:q.edge};
  return null;
}

// Test drivers resolve these arms only on request. Adjacent sections share a
// common endpoint. Use the atlas's eight-float stations, in the given order.
export function storyRoute(county){
  const sections=[];
  function add(road,direction=1,first){
    const r=county.roads.get(road);
    if(!r)throw Error('Missing Story Mode road '+road);
    sections.push({road,from:first??(direction>0?0:r.count-1),to:direction>0?r.count-1:0,direction});
  }
  add(V6_START.road,-1,V6_START.index);
  add('coast:88/turn-0-2',-1);
  for(let i=87;i>=69;i--)add('greywater-coast/part-'+i+'-1',-1);
  add('greywater-coast/part-68-2',-1);
  add('coast:68/turn-1-2');
  add('coast-feeder-68');
  add('network-junction-420/turn-0-2');
  add('regional-145/part-3-2');
  add('regional:145:curve:2/turn-1-2');
  add('regional-145');
  add('valley--24-3:access:63/turn-1-2',-1);
  function highway(road,start,end){
    for(let i=start;i<=end;i++){
      if(i!==start)add(road+'/part-'+i+'-1');
      add(road+'/part-'+i+'-2');
      if(i!==end||road==='belt--24-3')add(road+'/part-'+i+'-3');
    }
  }
  highway('belt--24-3',8,16);
  add('belt--24-4/part-12-2');
  highway('belt--24-4',0,7);
  add('valley--24-4:access:68/turn-0-2');
  add('regional-106/part-1-2');
  add('regional-106/part-0-2');
  add('coast-feeder-88/part-0-2',-1);
  add(V6_START.road,-1);
  return sections;
}
