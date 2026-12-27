import {V6_START,TOWN_ROAD,MERIDIAN,SHELTER,FIELD_ID,cinemaParking} from './v6-route.js';
import {roadStation} from './turnouts.js';

// These are the six ambiguous turns with physical sign faces in storySigns.
// Keep the incoming direction and the actual (occasionally backwards) exit.
// Remember a sliver of the exit, never the whole route to the next scene.
const turns=[
  [V6_START.road,-1,'coast:88/turn-0-2','greywater-coast/part-87-1',-1],
  ['greywater-coast/part-68-2',-1,'coast:68/turn-1-2',TOWN_ROAD,1],
  ['regional-145/part-3-2',1,'regional:145:curve:2/turn-1-2','regional-145',1],
  ['regional-145',1,'valley--24-3:access:63/turn-1-2','belt--24-3/part-8-2',1],
  [MERIDIAN.road,1,'valley--24-4:access:68/turn-0-2','regional-106/part-1-2',1],
  ['regional-106/part-1-2',1,'regional-106/part-0-2','coast-feeder-88/part-0-2',-1]
];

// An optional detour can reconnect to an exchange already heard in the car.
// The listener never hears a voice again or learns where an unseen site is.
// Only a physically visited place can carry one of these associations.
export const countyEchoes={
  keeper_pier:['window','You could hear the sea'],
  north_observatory:['meridian','We never actually went inside.'],
  last_mile_overlook:['destination','Sometimes we’d drive for hours.'],
  reservoir_steps:['opening','The rain.'],
  orchard_screen:['cinema','The last ten minutes'],
  departure_court:['destination','Nowhere.'],
  relay_garden:['stranger','Can you hear him?'],
  blue_hour_lido:['stranger','Somewhere, someone remembers you as a child.'],
  echo_underpass:['road','We never came this way.'],
  winter_conservatory:['photographer','Beautiful light today.'],
  hollow_grove:['house','Just past those trees.'],
  sad_hill:['reveal','Nearly forty years'],
  'high-pass':['road','Do you remember this road?'],
  'west-reach':['driver','Listening to the car'],
  dunwich:['house','Or perhaps I’m thinking of somewhere else.'],
  sound:['window','Before you could see it'],
  crescent:['photographer','I can only remember the photographs.'],
  crosstown:['destination','Whenever he had the afternoon off.']
};

const experiences={
  window:['The open window','You could hear the sea'],
  familiarity:['The bend','Exactly like that.'],
  photographer:['The lay-by','Beautiful light today.'],
  stranger:['The second lift','Where did you start?'],
  road:['The unfamiliar road','We never came this way.'],
  stop:['Where I stopped','He’s stopped.'],
  destination:['An afternoon','I remember being very happy.']
};

// The story record owns the small number of personal incidents. Keep just
// their atlas addresses. Never save a trace of raw car positions.
export function createReachMemory(world){
  const atlas=world.county,byRoad=new Map(),places=[],forks=new Map(),fragments=new Map();
  const field=cinemaParking(atlas);
  function anchor(id,name,road,index,scene,phrase){
    const p=roadStation(atlas,road,index);
    if(!p)return;
    const place={id,name,road,...p,scene,phrase};
    places.push(place);
    if(!byRoad.has(road))byRoad.set(road,[]);
    byRoad.get(road).push(place);
  }
  anchor('reach_start','Headland Approach',V6_START.road,V6_START.index-16,'opening','The rain.');
  anchor('reach_print','Greywater Coast','greywater-coast/part-84-1',61,'photographer','I can only remember the photographs.');
  anchor('reach_town','Greyhaven',TOWN_ROAD,463,'house','Just past those trees.');
  anchor(FIELD_ID,field.name,TOWN_ROAD,field.index,'cinema','The last ten minutes');
  anchor('reach_ascent','Mere County Road','regional-145/part-3-2',52,'driver','Listening to the car');
  anchor('reach_ridge','West Coast Road','belt--24-3/part-15-2',34,'stranger','Can you hear him?');
  anchor('reach_shelter','The bus shelter',SHELTER.road,SHELTER.index,'meridian','I remember this place.');
  anchor('reach_lab','North Meridian',MERIDIAN.road,MERIDIAN.index,'meridian','We never actually went inside.');
  anchor('reach_downs','Mere Downs Lane','regional-106/part-1-2',90,'destination','Sometimes we’d drive for hours.');

  function fragment(key,road,index,span,label){
    const p=roadStation(atlas,road,index);
    if(p)fragments.set(key,{road,station:p.s,x:p.x,z:p.z,span,label});
  }
  for(const [road,direction,link,exit,d] of turns){
    const arm=atlas.roads.get(link),out=atlas.roads.get(exit);
    if(!arm||!out)continue;
    const key='reach:'+link;
    fragment(key,link,Math.floor(arm.count/2),arm.length);
    // The final two headland pieces are each only 85 m / 12 samples.
    // Choose an interior station even on the shortest reverse-facing exit.
    const inset=Math.min(12,Math.floor(out.count/2));
    fragment(key+'/exit',exit,d>0?inset:out.count-1-inset,110);
    forks.set(road,{key,direction});
  }
  // The town dialogue leaves a short piece of hillside on the same road.
  // Its centre is upstream of the field, with no title or destination.
  fragment('reach:hill',TOWN_ROAD,field.index-27,147);
  fragment('reach:crest',V6_START.road,26,198);
  fragment('reach:trees',TOWN_ROAD,463,91,'The red house');
  fragment('reach:interview',MERIDIAN.road,MERIDIAN.index-31,120);
  function approach({road,s,direction},recall){
    const fork=forks.get(road.id);
    if(fork&&fork.direction===direction&&(direction>0?road.length-s:s)<350){
      recall(fork.key);recall(fork.key+'/exit');
    }
  }
  function observe(hit,p,mark,level){
    if(Math.abs(p.x-field.x)<18&&Math.abs(p.z-field.z)<18&&Math.abs(p.y-field.y)<2.4){
      const bay=world.narrativeBays?.parkingSurface?.(p.x,p.z);
      if(bay&&Math.abs(bay.s-field.s)<10&&bay.lateral<-bay.road.width*.5-1){
        mark(FIELD_ID,3);
      }
    }
    if(!hit)return;
    const local=byRoad.get(hit.road.id);
    if(!local)return;
    for(const place of local){
      if(Math.abs(place.s-hit.s)>26||Math.abs(p.y-place.y)>4)continue;
      if(place.id===FIELD_ID){
        // Driving past identifies the place. The parking strip owns arrival.
        mark(place.id,2);
      }else if(level(place.id)!==3)mark(place.id,3);
    }
  }

  function witness(story,key,frame,recall){
    const pos=frame.position,p=frame.places;
    if(story.reversed||!p||!pos)return false;
    if(key==='window'){
      if(p.seaApproach===V6_START.road)recall('reach:crest');
      return false; // The original approach already lives with the pane.
    }
    if(key==='house'&&p.road===TOWN_ROAD){
      recall('reach:trees');recall('reach:hill');
    }
    if(key==='meridian'&&p.road===MERIDIAN.road)recall('reach:interview');
    if(!Object.hasOwn(experiences,key))return false;
    const site=story.ride?.id===key?story.ride.site:null;
    const point=site??pos;
    const q=atlas.nearest(point.x,point.z,{radius:14});
    if(!q||q.edge!==(site?.road??p.road)||Math.abs(point.y-q.surfaceY)>4)return false;
    const marks=story.memories.impressions??={};
    marks[key]=[q.edge,Math.max(1,Math.min(q.road.count-2,q.index-q.road.start))];
    return true;
  }

  // Called only on a map paint. No graph work or screen objects in the drive.
  function chart(story,catalogue,level,opacity){
    const shown=[],heard=key=>key==='opening'?story.completed?.opening==='done':story.heard?.[key];
    for(const place of [...places,...catalogue]){
      const rank=level(place.id);
      if(rank<2||rank<3&&!opacity)continue;
      const [key,phrase]=story.memories?.stopPlace===place.id?
        ['stop','He’s stopped.']:countyEchoes[place.id]??[place.scene,place.phrase];
      const active=rank===3||place.id===FIELD_ID;
      shown.push({...place,echo:active&&opacity&&heard(key)?phrase:null});
    }
    const marks=story.memories?.impressions??{};
    for(const [key,[title,phrase]] of Object.entries(experiences)){
      const address=marks[key];
      const first=key==='window'&&story.memories?.window?.approach;
      if(!Array.isArray(address)&&!first||key==='familiarity'&&!heard(key))continue;
      const [road,index]=first?[first.road,first.index]:address;
      if(!Number.isSafeInteger(index)||typeof road!=='string')continue;
      const at=roadStation(atlas,road,index);
      if(!at)continue;
      const own=key!=='familiarity'&&key!=='destination';
      if(!own&&!opacity)continue;
      const name=key==='window'&&story.reversed?'Her window':
        key==='stranger'&&!story.rides?.photographer?'The lay-by':title;
      shown.push({...at,id:'drive:'+key,name,personal:own,
        echo:opacity&&heard(key)?phrase:null});
    }
    return shown;
  }
  return {observe,approach,witness,chart,hint:id=>fragments.get(id)};
}
