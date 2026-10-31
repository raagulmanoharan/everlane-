// Ten bounded authored road networks. Coordinates are local X/Z; Y is world height.
// Rendering, grading, navigation and physics all consume these same samples.
export const JOURNEY_VERSION=3;
export const JOURNEY_STYLES={
 keeper_pier:{style:'shore-contour',label:'Harbour road',runs:[300,360,420],width:6.2,surface:'asphalt',directions:'Follow the harbour road around the headland. The upper fork is a lookout; the lower road reaches the land terrace. Return along the shore.'},
 north_observatory:{style:'meridian-axis',label:'Meridian field road',runs:[260,320,380],width:5.2,surface:'concrete',directions:'Follow the survey stones across the open field. The instrument turnout is optional. Return across the field.'},
 last_mile_overlook:{style:'cliff-contour',label:'Old cliff road',runs:[160,210,260],width:6,surface:'asphalt',directions:'Take the old road around the rock shoulder. The protected turnout aligns the survey frames with the valley. Return by the cliff road.'},
 reservoir_steps:{style:'waterworks-fork',label:'Waterworks embankment',runs:[280,340,400],width:6.6,surface:'concrete',directions:'Follow the inspection road beside the waterworks. At the fork, continue to the gauge viewpoint; the other spur serves the pump equipment.'},
 orchard_screen:{style:'rear-entry-circuit',label:'Orchard picture circuit',runs:[180,230,280],width:6,surface:'gravel',directions:'Follow the orchard lane behind the screen, then circle around its edge into the audience field. Use the separate perimeter lane to leave.'},
 departure_court:{style:'town-bus-loop',label:'Old town bus route',runs:[280,340,400],width:8,surface:'asphalt',directions:'Follow the old bus route through the two blocks. Enter the canopy court and leave by the separate outbound street to a second county-road junction.'},
 relay_garden:{style:'utility-switchbacks',label:'Relay maintenance climb',runs:[470,550,630],width:6,surface:'gravel',directions:'Follow the utility poles up the broad switchbacks. The transformer spur is optional; continue uphill to the open equipment gate.'},
 blue_hour_lido:{style:'municipal-descent',label:'Baths rear access',runs:[110,140,170],width:5.8,surface:'concrete',directions:'Take the signed baths rear access. Descend beside the wall and continue around the service building to the vehicle terrace. Return through the same access.'},
 echo_underpass:{style:'old-road-through',label:'Former county road',runs:[320,380,440],width:8,surface:'asphalt',directions:'Take the former county road through the RETURN booths. Continue around the back, pass beneath the highway, and rejoin it at the opposite-side junction. The route works in both directions.'},
 winter_conservatory:{style:'estate-perimeter',label:'Nursery service circuit',runs:[240,300,360],width:5.6,surface:'gravel',directions:'Follow the estate wall to the nursery vehicle entrance. Pass the service beds to see the glass wings from the side. The garden circuit returns to the access road.'},
};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const length=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const interpolate=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)});
const point=(p,x,z)=>({x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c});
// Rounded polylines preserve junction positions and avoid Catmull-Rom overshoot
// into walls/water. Arc length, not local Z, determines all progress and grade.
function rounded(nodes,step){
 const out=[nodes[0]],line=(a,b)=>{const n=Math.max(1,Math.ceil(length(a,b)/step));for(let i=1;i<=n;i++)out.push(interpolate(a,b,i/n));};
 let previous=nodes[0];
 for(let i=1;i<nodes.length-1;i++){
  const a=nodes[i-1],b=nodes[i],c=nodes[i+1],trim=Math.min(28,length(a,b)*.26,length(b,c)*.26),before=interpolate(b,a,trim/length(a,b)),after=interpolate(b,c,trim/length(b,c));
  line(previous,before);const n=Math.max(3,Math.ceil((length(before,b)+length(b,after))/step));
  for(let j=1;j<=n;j++){const t=j/n;out.push(interpolate(interpolate(before,b,t),interpolate(b,after,t),t));}previous=after;
 }
 line(previous,nodes.at(-1));let s=0;return out.map((v,i)=>({...v,s:i?(s+=length(out[i-1],v)):0}));
}
export function sampleJourney(p,id='main',fraction=0){
 const e=p.journey.edges.find(e=>e.id===id);if(!e)return null;const s=clamp(fraction)*e.length,pts=e.points;
 let lo=0,hi=pts.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(pts[m].s>s)hi=m;else lo=m;}
 const a=pts[lo],b=pts[hi],t=clamp((s-a.s)/(b.s-a.s||1)),d=length(a,b)||1;
 return {...interpolate(a,b,t),s,tx:(b.x-a.x)/d,tz:(b.z-a.z)/d,width:e.width,edge:e.id};
}
export function createJourney(p,world,{coarse=false}={}){
 const spec=JOURNEY_STYLES[p.id],E=p.entryZ,B=-p.depth/2,R=p.approachRun,C=p.forecourt,edges=[],stops=[],structures=[];
 const junctions=[{x:p.roadX+p.side*world.roadHalfWidth(p.routeZ),z:p.routeZ,y:p.roadY,side:p.side,routeZ:p.routeZ}];
 const network={version:JOURNEY_VERSION,style:spec.style,label:spec.label,instructions:spec.directions,edges,junctions,stops,structures};
 const add=(id,coords,{width=spec.width,surface=spec.surface,role=id==='main'?'main':id==='exit'?'exit':'view',fromY=p.roadY,toY=p.y,crest=0}={})=>{
  let total=0;const ds=[0];for(let i=1;i<coords.length;i++){total+=Math.hypot(coords[i][0]-coords[i-1][0],coords[i][1]-coords[i-1][1]);ds.push(total);}
  const nodes=coords.map(([x,z,y],i)=>({x,z,y:y??(Math.abs(x)<p.width/2+8&&z>-p.depth/2-15&&z<p.depth/2+12?p.y:mix(fromY,toY,smooth(ds[i]/total))+crest*Math.sin(Math.PI*ds[i]/total)**2)}));
  const points=rounded(nodes,coarse?18:3),e={id,role,width,surface,points,length:points.at(-1).s};edges.push(e);return e;
 };
 const secondary=(lx,side=p.side)=>{const z=p.z-lx*p.side,x=world.roadCenter(z)+side*world.roadHalfWidth(z),y=world.roadHeight(z),q={x,y,z,side,routeZ:z};junctions.push(q);return [lx,p.side*(x-p.x),y];};
 let main;
 switch(p.id){
 case 'keeper_pier':main=[[0,E],[0,E+32],[-115,E+R*.42],[-240,B-35],[-300,10],[-285,58],[-245,38],[-225,-65],[-150,-88],[-70,-88],[0,-88],[0,-65]];break;
 case 'north_observatory':main=[[-600,E],[-600,E+32],[-100,B-58],[0,B-20],[0,C.z]];break;
 case 'last_mile_overlook':main=[[0,E],[0,E+28],[-70,E+70],[-115,B-35],[-80,-72],[0,C.z]];break;
 case 'reservoir_steps':main=[[0,E],[0,E+30],[110,E+65],[140,B-28],[100,-78],[0,-78],[-12,C.z]];break;
 case 'orchard_screen':main=[[0,E],[0,E+30],[145,E+R*.45],[155,-55],[145,115],[96,115],[96,50],[96,-76],[0,-76]];break;
 case 'departure_court':main=[[0,E],[0,E+35],[-90,E+R*.32],[-90,B-80],[35,B-80],[35,-82],[0,-65],[0,10]];break;
 case 'relay_garden':main=[[0,E],[0,E+35],[-155,E+R*.22],[95,E+R*.38],[-145,E+R*.61],[80,B-65],[35,B-25],[0,C.z]];break;
 case 'blue_hour_lido':main=[[0,E],[0,E+25],[70,E+50],[78,-105],[65,-58],[0,-52]];break;
 case 'echo_underpass':main=[[0,E],[0,E+40],[-90,E+R*.33],[-100,B-62],[0,B-28],[0,-78],[0,90]];break;
 case 'winter_conservatory':main=[[0,E],[0,E+30],[-130,E+65],[-150,B-40],[-126,-65],[-85,-75],[0,C.z]];break;
 }
 // Last approach stations are level on the established architecture footprint.
 for(const v of main)if(Math.abs(v[0])<p.width/2+10&&v[1]>B-20)v[2]=p.y;
 add('main',main,{crest:p.id==='north_observatory'?3:0});
 const sample=(t)=>{const tmp={...p,journey:network};return sampleJourney(tmp,'main',t);};
 const pocket=(id,t,dx,dz,label)=>{const a=sample(t),end=[a.x+dx,a.z+dz,a.y];add(id,[[a.x,a.z,a.y],[a.x+dx*.7,a.z+dz*.7,a.y],end],{fromY:a.y,toY:a.y,width:6.5});stops.push({name:label,x:end[0],z:end[1],y:end[2]});};
 if(p.id==='keeper_pier')pocket('view',.37,-62,14,'Upper harbour outlook');
 if(p.id==='north_observatory')pocket('view',.55,52,0,'Meridian instrument station');
 if(p.id==='last_mile_overlook')pocket('view',.55,-38,12,'Lower survey alignment');
 if(p.id==='reservoir_steps')pocket('view',.55,58,-22,'Pump inspection apron');
 if(p.id==='relay_garden')pocket('view',.36,45,-28,'Feeder transformer');
 if(p.id==='orchard_screen'){
  const join=sample(.018);add('exit',[[0,-76],[-94,-76],[-130,-95],[-145,B-45],[55,E+85],[join.x,join.z,join.y]],{fromY:p.y,toY:join.y});
  // Two optional audience aisles share one clear central cross-aisle.
  add('audience',[[0,-76],[0,52],[80,52]],{fromY:p.y,toY:p.y,width:7});stops.push({name:'Audience row',x:80,z:52,y:p.y});
 }
 if(p.id==='departure_court'){
  const out=secondary(285);add('exit',[[0,10],[78,10],[105,-20],[140,B-60],[out[0],out[1]+60],out],{fromY:p.y,toY:out[2]});
 }
 if(p.id==='winter_conservatory'){
  const join=sample(.46);add('exit',[[0,C.z],[88,-72],[113,-100],[85,B-65],[-80,B-90],[join.x,join.z,join.y]],{fromY:p.y,toY:join.y});
  pocket('view',.60,-42,0,'Nursery return yard');
 }
 if(p.id==='echo_underpass'){
  const out=secondary(620,-p.side),lz=280,z=p.z-lz*p.side,roadY=world.roadHeight(z),roadX=world.roadCenter(z),roadLocal=p.side*(roadX-p.x),floor=roadY-9;
  add('exit',[[0,90,p.y],[115,110,p.y],[200,35,p.y],[280,roadLocal+170,floor+7],[280,roadLocal+40,floor],[280,roadLocal-45,floor],[390,roadLocal-155,floor],[530,roadLocal-190],[620,out[1]-110],out],{fromY:p.y,toY:out[2],width:8});
  network.underpass={x:roadX,z,y:roadY,floor,halfLength:9,halfSpan:world.roadHalfWidth(z)+8,localX:lz,localZ:roadLocal};
 }
 stops.push({name:p.id==='echo_underpass'?'Booth photograph turnout':'Arrival viewpoint',x:C.x,z:C.z,y:p.y});
 const pts=edges.flatMap(e=>e.points),worldPoints=pts.map(q=>point(p,q.x,q.z));
 network.length=Math.round(edges.find(e=>e.id==='main').length);network.bounds={minX:Math.min(-p.width/2,...pts.map(q=>q.x))-24,maxX:Math.max(p.width/2,...pts.map(q=>q.x))+24,minZ:Math.min(-p.depth/2,...pts.map(q=>q.z))-24,maxZ:Math.max(p.depth/2,...pts.map(q=>q.z))+24};
 network.worldBounds={minZ:Math.min(p.z-p.width/2,...worldPoints.map(q=>q.z))-40,maxZ:Math.max(p.z+p.width/2,...worldPoints.map(q=>q.z))+40};
 // Index segments once. Terrain queries touch a handful of nearby cells instead
 // of scanning every point of every destination for every grass/ground vertex.
 if(coarse)return network;
 const grid=new Map();for(const e of edges)for(let i=1;i<e.points.length;i++){
  const a=e.points[i-1],b=e.points[i],segment={a,b,edge:e.id,width:e.width};
  for(let x=Math.floor(Math.min(a.x,b.x)/64);x<=Math.floor(Math.max(a.x,b.x)/64);x++)for(let z=Math.floor(Math.min(a.z,b.z)/64);z<=Math.floor(Math.max(a.z,b.z)/64);z++){const key=x+','+z;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(segment);}
 }
 Object.defineProperty(network,'grid',{value:grid});return network;
}
export function nearestJourney(p,x,z){
 const grid=p.journey?.grid;if(!grid)return null;let best=null,distance=Infinity;const cx=Math.floor(x/64),cz=Math.floor(z/64);
 for(let ix=cx-1;ix<=cx+1;ix++)for(let iz=cz-1;iz<=cz+1;iz++)for(const seg of grid.get(ix+','+iz)||[]){
  const {a,b}=seg,dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)),qx=a.x+dx*t,qz=a.z+dz*t,d=Math.hypot(x-qx,z-qz);
  if(d<distance){distance=d;best={distance,x:qx,z:qz,y:mix(a.y,b.y,t),s:mix(a.s,b.s,t),width:seg.width,edge:seg.edge,tx:dx/(length(a,b)||1),tz:dz/(length(a,b)||1)};}
 }return best;
}
