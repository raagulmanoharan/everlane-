import {arrivalGap,arrivalPanels} from './site-arrivals.js';
import {REACH,STOP} from './west-reach.js';
import {civicAt,civicSurface} from './civic-spaces.js';
import {worksSurface} from './crosstown-street.js';
import {roadSurfaceCandidates} from './destination-road-network.js';

// Shoulder recovery is the backstop for launches over a beam, gaps at turns
// and the short unguarded stretches between buildings. Never pull the vehicle
// toward the centreline, change its yaw, or affect grip while it is driving.
export const ROAD_SHOULDER=3.25;
export const roadOnly=world=>!!world.county?.manifest?.peninsula;

export function withinShoulder(world,pos){
  const {x,y,z}=pos,county=world.county;
  if(world.highwayActive(z)&&Math.abs(x-world.roadCenter(z))<=world.roadHalfWidth(z)+ROAD_SHOULDER
      &&y>world.roadHeight(z)-.65)return true;
  const close=q=>q.distance<=q.width*.5+ROAD_SHOULDER&&y>q.surfaceY-.65;
  if(county.candidates(x,z,ROAD_SHOULDER).some(close))return true;
  const local=arrivalPanels(county,x,z);
  if(local){
    const bed={};
    if(arrivalGap(local,x,z,bed)<=ROAD_SHOULDER&&y>bed.y-.65)return true;
  }
  if(worksSurface(county,x,z,ROAD_SHOULDER)||civicSurface(county,x,z,ROAD_SHOULDER))return true;
  for(const plan of world.authored().near(z,36)){
    if(roadSurfaceCandidates(plan,x,z,{worldSpace:true}).some(close))return true;
  }
  return false;
}

// A road touching any corner can make the whole patch reachable. Preserve
// paved forecourts and custom terrain cuts, even when no atlas link is close.
export function specialGround(world,x,z,radius){
  return !!(civicAt(world.county,x,z,radius)||worksSurface(world.county,x,z,radius)||
    world.authored().detailAllowed(x,z,radius));
}

// The entire near terrain, tree reserve and distant skyline stay resident.
// Skip only the short-range grass, undergrowth and small surface details on
// land which can never enter their draw range from ANY road. Ground-cover
// fades at 132 m. Include a tile diagonal, shoulder and chase-camera offset.
// The undergrowth and outcrop cutoffs use tile centres (188 m and 205 m).
export function needsGroundDetail(world,x,z){
  if(!roadOnly(world))return true;
  const reach=220;
  if(specialGround(world,x,z,reach))return true;
  // The highway is stored separately. Conservative horizontal bounds even
  // on diagonal bends. Sample the actual spline where it could be nearby.
  if(Math.abs(world.roadCenter(z)-x)<reach*2){
    for(let dz=-reach;dz<=reach;dz+=16){
      const a=world.county.trunkAt(z+dz);
      if(Math.abs(a.x-x)<reach+a.halfWidth+16)return true;
    }
  }
  // Maximum county road width is 15.4 m. Keep extra room for junction aprons.
  return !!world.county.nearest(x,z,{radius:reach+20});
}

// Use the roadside stone wall cross-section on open rural verges. The same
// station endpoints go to the renderer and Jolt, including across tile seams.
// Leave historic open shoulders, streets and actual accesses alone.
export function vergeWalls(world,cell){
  if(!cell.county||!roadOnly(world)||cell.structure!=='ground'||cell.crosstown||
    cell.accessTransition||cell.markingPoints||cell.pavementCuts||cell.junctionArm||cell.crossing||
    cell.fromS<20||cell.toS>cell.roadLength-20||cell.rails.every(Boolean))return [];
  const {x,y,z}=cell.center,county=world.county,road=county.roads.get(cell.edge);
  if(road.urban||road.junction||road.railPolicy==='historic-open-verge'||
    ['fork','ramp','bend'].includes(road.kind)||civicAt(county,x,z,16)||worksSurface(county,x,z,18))return [];
  if(world.authored().near(z,90).some(p=>p.receivingRoad?.id===cell.edge))return [];
  if(world.highwayActive(z)&&Math.abs(x-world.roadCenter(z))<world.roadHalfWidth(z)+cell.width+6)return [];
  const walls=[];
  for(let side=0;side<2;side++){
    if(cell.rails[side]||!cell.edgePaint[side])continue;
    const a=cell.points[side],b=cell.points[side+2];
    const nx=((a[0]+b[0])*.5-x)*2/cell.width,nz=((a[2]+b[2])*.5-z)*2/cell.width;
    // Unlike steel beams this wall sits behind a strip of gravel. Also
    // protect parallel slip lanes where a setback could enter their pavement.
    const offset=cell.width*.5+1.55;
    if(county.candidates(x+offset*nx,z+offset*nz,1).some(q=>q.edge!==cell.edge&&Math.abs(q.surfaceY-y)<1.8))continue;
    const section=(p,c,index)=>{
      const dx=(p[0]-c[0])*2/cell.width,dz=(p[2]-c[2])*2/cell.width;
      // Terrain grading leaves a six-metre shelf even below steep cuts.
      // Hold back that bank with a taller wall and lower it on the valley side.
      const rise=county.terrainAt(p[0]+dx*7,p[2]+dz*7)-p[1];
      const h=.74+.28*Math.max(0,Math.min(1,rise/8))+.08*Math.sin(p[0]*.047+p[2]*.061)+.023*Math.sin(p[2]*.71+p[0]);
      // Set the actual wall, including its collider, back around the
      // nearside lay-by. Shared station endpoints keep each return closed.
      // Greyhaven's viewing apron extends 5.33 m past the ordinary edge.
      // Allow the same 6 cm bedding margin as the joining upper lane, at
      // both ends of every panel, including the seam with the lower bay.
      const setback=cell.turnout?.side===side?(cell.turnout.parking?4.09:3.95)*cell.turnout.weights[index-cell.index]:
        cell.edge===REACH&&side===1?4.02*Math.max(0,Math.min(1,3-Math.abs(index-STOP))):0;
      const stop=cell.arrival?.side===side?(index===cell.index?cell.arrival.a:cell.arrival.b):null;
      const widened=stop&&stop.outer>stop.apron;
      const reach=widened?Math.max(0,stop.outer-1.24):setback;
      const point=(d,dy)=>[p[0]+dx*(d+reach),(widened?stop.right[1]:p[1])+dy,p[2]+dz*(d+reach)];
      return [point(1.30,-.51),point(1.335,h),point(1.775,h),point(1.81,-.51)];
    };
    const p=section(a,cell.centers[0],cell.index),q=section(b,cell.centers[1],cell.index+1);
    const strip=i=>[p[i],p[i+1],q[i],q[i+1]];
    walls.push({side,face:strip(0),top:strip(1),back:strip(2),start:[p[0],p[1],p[3],p[2]],end:[q[0],q[1],q[3],q[2]]});
  }
  return walls;
}
