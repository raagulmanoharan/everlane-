import {RETURN_BAY} from './return-crossing-access.js';
// Vehicle routes through the authored campuses, in site-local X/Z metres.
// The same fixed layout is used by road planning, architecture and drive tests.
// Personnel stairs, the telescope, narrow piers and basins stay outside these
// swept corridors. They are details to appreciate from a normal paved road.
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const layouts={
 sad_hill:{
  width:440,depth:440,through:[[0,-155],[0,174],[176,174],[176,-155]],
  photo:{x:10,z:0,name:'The stone circle',noPad:true},outbound:[176,-155],
  foundations:[],arrivalVolumes:[{x:0,z:0,width:29,depth:29}],
 },
 hollow_grove:{
  width:320,depth:340,through:[[0,-100],[0,80],[100,80],[112,50],[112,-100]],
  photo:{x:35,z:58,name:'Canopy clearing'},outbound:[112,-100],
  foundations:[],
  arrivalVolumes:[{x:0,z:0,width:35,depth:42},{x:35,z:58,width:24,depth:18}],
 },
 keeper_pier:{
  width:180,depth:260,through:[[-65,-65],[65,-65],[65,-115]],
  photo:{x:24,z:-54,name:'Lantern quay'},outbound:[65,-115],
  foundations:[{x:0,z:-54,width:114,depth:38},{x:-45,z:-37,width:10,depth:11},{x:45,z:-37,width:10,depth:11}],arrivalVolumes:[{x:0,z:-55,width:108,depth:38}],
 },
 north_observatory:{
  width:280,depth:320,through:[[0,-72],[-92,-72],[-92,85],[-80,116],[70,116],[98,98],[98,-72]],
  photo:{x:85,z:65,name:'Instrument court'},outbound:[98,-72],
  hall:{x:-92,z:5,width:48,depth:110,height:28,laneX:-92,laneWidth:10,portalWidth:10,portalHeight:8,front:-50,back:60},
  foundations:[{x:0,z:25,width:68,depth:68},{x:0,z:-13,width:27,depth:25},{x:0,z:-30,width:30,depth:14},{x:-45,z:80,width:30,depth:28},{x:57,z:25,width:30,depth:28},{x:-92,z:5,width:50,depth:112},{x:-45,z:58,width:10,depth:10},{x:-46,z:25,width:46,depth:15},{x:57,z:86,width:42,depth:22}],
  arrivalVolumes:[{x:-92,z:4,width:36,depth:100},{x:75,z:80,width:32,depth:30},{x:0,z:-72,width:70,depth:30}],
 },
 last_mile_overlook:{
  width:240,depth:240,through:[[0,-48],[0,68],[82,68],[82,-65]],
  photo:{x:53,z:55,name:'Sanctuary valley court'},outbound:[82,-65],
  foundations:[{x:0,z:15,width:188,depth:142},{x:-63,z:-49,width:34,depth:30}],arrivalVolumes:[{x:0,z:40,width:150,depth:92}],
 },
 reservoir_steps:{
  width:240,depth:280,through:[[-12,-52],[-90,-52],[-90,-100],[60,-100],[60,-6],[105,-6],[105,-100]],
  photo:{x:-75,z:-32,name:'Gauge inspection terrace'},outbound:[105,-100],
  // Allow for the turn at the north door without moving the hall footprint.
  hall:{x:60,z:-38,width:36,depth:38,height:18,laneX:60,laneWidth:10,portalWidth:10.6,portalHeight:8,front:-57,back:-19},
  foundations:[{x:-36,z:-6,width:62,depth:31},{x:60,z:-38,width:40,depth:42},{x:-8,z:-21,width:130,depth:50},{x:116,z:-26,width:5,depth:36}],arrivalVolumes:[{x:-12,z:-52,width:100,depth:40},{x:60,z:-38,width:25,depth:32}],
 },
 orchard_screen:{
  width:260,depth:240,through:[[0,-76],[-104,-76],[-104,72],[104,72],[104,-96]],
  photo:{x:-80,z:47,name:'Audience cross-aisle'},outbound:[104,-96],
  foundations:[{x:0,z:17,width:208,depth:150},{x:0,z:88,width:90,depth:20},{x:-67,z:-43,width:23,depth:18},{x:9,z:-85,width:9,depth:10},{x:0,z:101,width:66,depth:10}],arrivalVolumes:[{x:0,z:15,width:190,depth:100}],
 },
 departure_court:{
  width:240,depth:240,through:[[0,10],[78,10],[98,-10],[98,-72]],
  photo:{x:53,z:-16,name:'Empty departure bay'},outbound:[98,-72],
  foundations:[{x:0,z:10,width:190,depth:130},{x:0,z:61,width:150,depth:42},{x:-74,z:24,width:30,depth:46},{x:76,z:60,width:12,depth:14}],arrivalVolumes:[{x:0,z:6,width:150,depth:62}],
 },
 relay_garden:{
  width:280,depth:280,through:[[0,-60],[-40,-82],[-94,-82],[-94,78],[-70,108],[82,108],[110,82],[110,-60]],
  photo:{x:82,z:81,name:'Dormant experiment yard'},outbound:[110,-60],
  hall:{x:-94,z:4,width:44,depth:114,height:30,laneX:-94,laneWidth:10,portalWidth:10,portalHeight:9,front:-53,back:61},
  foundations:[{x:0,z:8,width:148,depth:114},{x:-94,z:4,width:48,depth:118},{x:2,z:56,width:8,depth:8},{x:-63,z:43,width:8,depth:8},{x:7,z:90,width:65,depth:15}],arrivalVolumes:[{x:-94,z:4,width:34,depth:102},{x:5,z:20,width:130,depth:90}],
 },
 blue_hour_lido:{
  width:250,depth:260,through:[[0,-52],[-104,-52],[-104,94],[-85,110],[88,110],[105,92],[105,-52]],
  photo:{x:81,z:-32,name:'Baths upper service street'},outbound:[105,-52],
  foundations:[{x:0,z:13,width:180,depth:126},{x:0,z:70,width:148,depth:30},{x:-74,z:70,width:30,depth:46},{x:73,z:93,width:32,depth:14}],arrivalVolumes:[{x:0,z:-44,width:174,depth:32},{x:100,z:15,width:18,depth:100}],
 },
 // Return Crossing already has a complete through-route and highway underpass.
 // Its main route passes through the canopy, so no duplicate campus loop is added.
 echo_underpass:{width:200,depth:220,through:[[0,90]],photo:RETURN_BAY,outbound:[0,90],
  foundations:[{x:0,z:7,width:172,depth:168},{x:-60,z:68,width:30,depth:28}],
  arrivalVolumes:[{x:0,z:12,width:140,depth:64},{x:RETURN_BAY.x,z:RETURN_BAY.z,width:5.1,depth:8.4}]},
 winter_conservatory:{
  width:280,depth:280,through:[[0,-72],[-102,-72],[-102,70],[-82,110],[82,110],[106,80],[106,-72]],
  photo:{x:120,z:76,name:'Winter specimen court'},outbound:[106,-72],
  foundations:[{x:0,z:24,width:54,depth:54},{x:0,z:-5,width:22,depth:24},{x:-49,z:27,width:54,depth:35},{x:49,z:27,width:54,depth:35},{x:-78,z:65,width:32,depth:25},{x:106,z:18,width:22,depth:78}],arrivalVolumes:[{x:0,z:-65,width:130,depth:32},{x:106,z:18,width:20,depth:70}],
 },
};
// Existing garden beds, pedestrian paving and perimeter foundations must remain
// supported when the unbuilt lawns gain relief. These are not cleared lawns.
const landscapePads={
 keeper_pier:[[-82,-90,12,22],[82,-90,12,22]],
 north_observatory:[[-60,-38,20,31],[60,-38,20,31],[0,-46,16,44],[36,25,20,14]],
 reservoir_steps:[[-108,-36,10,22],[112,-20,10,22]],
 orchard_screen:[[-104,-40,14,47],[104,-40,14,47]],
 departure_court:[[-96,-52,12,40],[96,-52,12,40]],
 relay_garden:[[-126,44,3,156],[126,44,3,156],[0,120,255,3],[73,-36,14,26]],
 blue_hour_lido:[[-88,-54,14,28],[88,-54,14,28]],
 echo_underpass:[[-87,-70,12,34],[87,-70,12,34]],
 winter_conservatory:[[0,-36,180,36],[-54,-17,29,14],[54,-17,29,14]],
};
export const CAMPUS_LAYOUTS=freeze(Object.fromEntries(Object.entries(layouts).map(([id,layout])=>[id,{...layout,foundations:[...layout.foundations,...(landscapePads[id]||[]).map(([x,z,width,depth])=>({x,z,width,depth})),...(layout.photo.noPad?[]:[{x:layout.photo.x,z:layout.photo.z,width:26,depth:17}])]}])));
