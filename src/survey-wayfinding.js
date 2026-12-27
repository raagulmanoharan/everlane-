import {siteReceivingRoad} from './site-receiving-road.js';
import {weatherSignPrint} from './sign-wear.js';

// Distances follow the seeded carriageway, including bends and grades. Route
// markers remain the existing longitudinal addresses used by saved discoveries.
export function routeDistance(world,fromZ,toZ){
 const steps=Math.max(1,Math.ceil(Math.abs(toZ-fromZ)/20));let distance=0;
 let x=world.roadCenter(fromZ),y=world.roadHeight(fromZ),z=fromZ;
 for(let i=1;i<=steps;i++){const nz=fromZ+(toZ-fromZ)*i/steps,nx=world.roadCenter(nz),ny=world.roadHeight(nz);distance+=Math.hypot(nx-x,ny-y,nz-z);x=nx;y=ny;z=nz;}
 return distance;
}
export const routeMarker=z=>((180-z)/1000).toFixed(2);
export const distanceLabel=m=>m>=1000?`${(m/1000).toFixed(1).replace(/\.0$/,'')} KM`:`${Math.max(10,Math.round(m/10)*10)} M`;
// County reference boards sit on other highways. A longitudinal trunk address
// remains useful there, but a trunk-only distance or left/right instruction does
// not describe the driver's current road. Keep these references non-directional.
export const isSurveyReference=clue=>!!clue.roadEye||clue.id?.startsWith('county-reference:')===true;
export const surveyAddress=plan=>plan.receivingRoad?`${plan.mapCode} · ${plan.receivingRoad.regionName} · ${plan.receivingRoad.name}`:`${plan.mapCode} · COUNTY ROUTE ${routeMarker(surveyEntrance(plan).routeZ)} KM`;
// The entrance can be on the opposite side from the campus when a connector
// crosses the highway. Read the real graph port, not the building's address.
export function surveyEntrance(plan){
 const junctions=plan.journey?.junctions||[];
 return junctions.find(j=>j.edge==='main')||junctions[0]||{routeZ:plan.routeZ,side:plan.side};
}
export function atSurveyArrival(plan,position){
 const angle=plan.angle||0,c=plan.c??Math.cos(angle),s=plan.s??Math.sin(angle),dx=position.x-plan.x,dz=position.z-plan.z;
 const x=c*dx-s*dz,z=s*dx+c*dz;
 // Some public courts have a separate stop just beyond the building's
 // arrival box. Recognise the actual stall without widening the whole site.
 const bay=plan.campus?.photo;
 if(bay&&!bay.noPad&&Math.abs(x-bay.x)<2.5&&Math.abs(z-bay.z)<2.5&&
    (!Number.isFinite(position.y)||Math.abs(position.y-plan.y)<2.5))return true;
 const volumes=plan.arrivalVolumes?.length?plan.arrivalVolumes:[plan.forecourt||{x:0,z:0,width:30,depth:30}];
 return volumes.some(v=>{
  const a=v.angle||0,vc=Math.cos(a),vs=Math.sin(a),lx=vc*(x-v.x)-vs*(z-v.z),lz=vs*(x-v.x)+vc*(z-v.z);
  const y=position.y-(plan.y||0)-(v.y||0);
  return Math.abs(lx)<=(v.width||30)/2&&Math.abs(lz)<=(v.depth||30)/2&&(!Number.isFinite(position.y)||y>=(v.minHeight??-3)&&y<=(v.maxHeight??8));
 });
}
export function surveyDirections(world,plan,fromZ,travel=-1){
 world=siteReceivingRoad(world,plan);
 const entrance=surveyEntrance(plan),toward=Math.sign(entrance.routeZ-fromZ)||travel,ahead=toward===travel;
 const distance=routeDistance(world,fromZ,entrance.routeZ),turn=entrance.side*toward<0?'RIGHT':'LEFT';
 return {distance,ahead,turn,entrance,arrow:turn==='RIGHT'?'→':'←',marker:plan.receivingRoad?(world.receivingSample(entrance.routeZ).s/1000).toFixed(2):routeMarker(entrance.routeZ),
  headline:`${distanceLabel(distance)} ${ahead?'AHEAD':'BACK'}`,
  instruction:ahead?`TURN ${turn} AT ${plan.mapCode}`:(plan.receivingRoad?`RETURN ALONG ${plan.receivingRoad.name.toUpperCase()} · THEN ${turn}`:`RETURN TOWARD ${toward>0?'START':'HIGHER KM'} · THEN ${turn}`)};
}

// Crown clearance around a viewing corridor, not just the sign's footings.
export function sightlineContains(x,z,sign,eye,width,margin=6){
 const dx=eye.x-sign.x,dz=eye.z-sign.z,length=dx*dx+dz*dz;
 const t=length?Math.max(0,Math.min(1,((x-sign.x)*dx+(z-sign.z)*dz)/length)):0;
 return Math.hypot(x-sign.x-t*dx,z-sign.z-t*dz)<width*.5*(1-t)+2*t+margin;
}

export function surveyMapPath(world,plan,origin){
 world=siteReceivingRoad(world,plan);
 const county=(from,to)=>{const points=[],steps=Math.max(2,Math.ceil(Math.abs(to-from)/40));for(let i=0;i<=steps;i++){const z=from+(to-from)*i/steps;points.push({x:world.roadCenter(z),z});}return points;};
 const transform=q=>({x:plan.x+q.x*plan.c+q.z*plan.s,z:plan.z-q.x*plan.s+q.z*plan.c});
 if(!plan.journey?.edges?.length)throw new Error(`Missing resolved survey journey: ${plan.id}`);
 const routes=plan.journey.edges.map(edge=>({id:edge.id,role:edge.role,points:edge.points.map(transform)}));
 const entrance=surveyEntrance(plan),road=county(origin.z,entrance.routeZ),access=routes.find(edge=>edge.id==='main').points;
 const junctions=plan.journey.junctions.map(j=>({x:j.x,z:j.z,routeZ:j.routeZ}));
 const continuations=junctions.filter(j=>Math.abs(j.routeZ-entrance.routeZ)>.01).map(j=>county(entrance.routeZ,j.routeZ));
 const destination=transform(plan.forecourt||plan.journey.edges[0].points.at(-1));
 return {road,access,routes,junctions,continuations,destination,origin};
}

function returnLabel(plan){
 if(plan.journey?.junctions.length>1)return 'THROUGH ROUTE · EXIT JOINS THE COUNTY ROAD AT A SECOND JUNCTION';
 if(plan.journey?.edges.some(edge=>edge.role==='exit'))return 'LOCAL CIRCUIT · EXIT REJOINS THE ACCESS ROAD';
 return `RETURN VIA ${(plan.journey?.label||'THE SIGNED ACCESS').toUpperCase()}`;
}

export function drawSurveyMap(c,world,plan,origin){
 world=siteReceivingRoad(world,plan);
 const d=surveyDirections(world,plan,origin.z),path=surveyMapPath(world,plan,origin);
 c.fillStyle='#263f40';c.fillRect(0,0,1024,768);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(12,12,1000,744);
 c.fillStyle='#e1dcc3';c.font='22px monospace';c.fillText('MERE COUNTY / NIGHT SURVEY',34,49);
 c.font='bold 39px Georgia';c.fillText(`${plan.mapCode} · ${plan.name}`,34,100,950);
 c.font='bold 28px monospace';c.fillText(`${d.headline} · ${plan.receivingRoad?plan.receivingRoad.name.toUpperCase():d.ahead?'CONTINUE AWAY FROM START':'RETURN TOWARD START'}`,34,147,950);
 const points=[origin,path.destination,...path.road,...path.routes.flatMap(e=>e.points),...path.continuations.flat(),...path.junctions],xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 const xy=p=>[115+(p.x-minX)/Math.max(1,maxX-minX)*790,207+(p.z-minZ)/Math.max(1,maxZ-minZ)*300];
 const line=(points,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.beginPath();points.forEach((p,i)=>{const [x,y]=xy(p);if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.stroke();};
 for(const continuation of path.continuations)line(continuation,'#dfdac1',9);
 line(path.road,'#dfdac1',9);line([origin,path.road[0]],'#bfa275',4);
 for(const junction of path.junctions)line([{x:world.roadCenter(junction.routeZ),z:junction.routeZ},junction],'#dfdac1',5);
 for(const edge of path.routes){c.setLineDash(edge.role==='view'?[7,5]:[]);line(edge.points,edge.role==='main'?'#bfa275':edge.role==='exit'?'#83b0ab':'#a6a48c',edge.role==='main'?6:4);}c.setLineDash([]);
 for(const p of path.junctions.slice(1)){const [x,y]=xy(p);c.fillStyle='#83b0ab';c.beginPath();c.arc(x,y,8,0,Math.PI*2);c.fill();}
 for(const [i,p]of [origin,path.junctions[0],path.destination].entries()){const [x,y]=xy(p);c.fillStyle=i===0?'#e1b16c':'#e1dcc3';c.beginPath();c.arc(x,y,19,0,Math.PI*2);c.fill();c.fillStyle='#263f40';c.font='bold 24px monospace';c.textAlign='center';c.fillText(String(i+1),x,y+8);}c.textAlign='left';
 c.fillStyle='#e1dcc3';c.font='bold 25px monospace';c.fillText(plan.receivingRoad?`1 YOU ARE HERE · ${plan.receivingRoad.regionName.toUpperCase()}`:`1 YOU ARE HERE · ROUTE ${routeMarker(origin.z)} KM`,34,574);
 c.fillText(plan.receivingRoad?`2 TURN ${d.turn} AT THE ${plan.mapCode} ENTRANCE`:`2 TURN ${d.turn} · ROUTE ${d.marker} KM`,34,617);
 c.fillText(`3 ${plan.mapCode} · ${plan.journey.label.toUpperCase()} · ${plan.approachLength} M`,34,660,950);
 c.font='17px Arial';c.fillText('Gold: approach · Blue: exit · Dotted: optional spur · Schematic',34,708,950);
 c.fillText(returnLabel(plan),34,736,950);weatherSignPrint(c,1024,768,Math.round(plan.routeZ));
}

export function drawCountyMap(c,plans){
 if(plans.some(p=>p.receivingRoad)){
  // The old single-line route index would imply that every relocated place
  // still sits on one trunk. Reuse the paper/sign kit as a regional directory.
  c.fillStyle='#c5c2a9';c.fillRect(0,0,1024,1024);c.fillStyle='#263f40';c.fillRect(20,20,984,115);
  c.fillStyle='#e1dcc3';c.font='bold 35px Georgia';c.fillText('MERE COUNTY / NIGHT SURVEY',42,70);
  c.font='21px monospace';c.fillText('REGIONAL DIRECTORY · FOLLOW LOCAL ENTRANCE SIGNS',42,111);
  plans.forEach((p,i)=>{
   const x=38+Math.floor(i/6)*490,y=184+(i%6)*124;
   c.fillStyle='#8d543e';c.font='bold 22px monospace';c.fillText(p.mapCode,x,y);
   c.fillStyle='#203a36';c.font='bold 25px Georgia';c.fillText(p.name,x,y+30,456);
   c.font='20px Arial';c.fillText(p.receivingRoad?.regionName||'Mere City Eastern Approach',x,y+57,456);
   c.font='19px Arial';c.fillText(p.receivingRoad?.name||'County trunk · signed old-road branch',x,y+82,456);
  });
  c.font='20px Arial';c.fillStyle='#203a36';c.fillText('Each site has its own approach and return. Use the local map at its turnoff.',38,977,945);
  weatherSignPrint(c,1024,1024,71,{paper:true});return;
 }
 c.fillStyle='#c5c2a9';c.fillRect(0,0,1024,1024);c.fillStyle='#263f40';c.fillRect(20,20,984,115);
 c.fillStyle='#e1dcc3';c.font='bold 35px Georgia';c.fillText('MERE COUNTY / NIGHT SURVEY',42,70);c.font='21px monospace';c.fillText('LOCAL ROADS & SURVEY GROUNDS · COUNTY ROUTE ADDRESSES',42,111);
 const sorted=[...plans].sort((a,b)=>b.routeZ-a.routeZ);
 c.strokeStyle='#425b58';c.lineWidth=7;c.beginPath();c.moveTo(72,172);c.lineTo(72,902);c.stroke();
 sorted.forEach((p,i)=>{const y=187+i*Math.min(77,713/Math.max(1,sorted.length-1)),entry=surveyEntrance(p);c.fillStyle='#8d543e';c.beginPath();c.arc(72,y,11,0,Math.PI*2);c.fill();c.fillStyle='#203a36';c.font='bold 27px Georgia';c.fillText(`${p.mapCode}  ${p.name}`,105,y,870);c.font='23px monospace';c.fillText(`ROUTE ${routeMarker(entry.routeZ)} KM · ${entry.side>0?'RIGHT':'LEFT'} · ${p.approachLength} M / ${p.journey?.label||'LOCAL ACCESS'}`,105,y+30,870);});
 c.font='22px Arial';c.fillText('Turns shown travelling away from start (toward higher km).',38,955);c.fillText('Use each local map for its viewpoints, circuits and return roads.',38,991);weatherSignPrint(c,1024,1024,71,{paper:true});
}

export function drawSurveyBillboard(c,world,plan,fromZ,atlas,index,travel=-1){
 const d=surveyDirections(world,plan,fromZ,travel);
 c.fillStyle='#263f40';c.fillRect(0,0,1024,480);c.strokeStyle='#a6b0a0';c.lineWidth=3;c.strokeRect(12,12,1000,456);
 c.drawImage(atlas,(index%2)*512+110,Math.floor(index/2)*204.8+12,292,108,755,35,235,87);
 c.fillStyle='#e1dcc3';c.font='26px monospace';c.fillText(`NIGHT SURVEY / ${plan.mapCode}`,38,58);
 c.font='bold 44px Georgia';c.fillText(plan.name,38,123,700);
 c.font='bold 90px Arial';c.fillText(d.headline,38,246,944);
 c.font='bold 39px Arial';c.fillText(d.instruction,38,325,944);
 c.font='27px monospace';c.fillText(plan.receivingRoad?`${plan.receivingRoad.name.toUpperCase()} · ${plan.approachLength} M LOCAL ACCESS`:`ROUTE ${d.marker} KM · ${plan.approachLength} M / ${(plan.journey?.label||'LOCAL ACCESS').toUpperCase()}`,38,394,944);
 c.font='22px Georgia';c.fillText(returnLabel(plan),38,440,944);
 // Sparse paper wear stays below text contrast; no emissive text or bloom.
 weatherSignPrint(c,1024,480,index+31);
}
