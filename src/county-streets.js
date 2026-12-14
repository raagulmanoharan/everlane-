import {createCooperativePlanCache} from './cooperative-plan-cache.js';
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {buildCountyStreetPlan,countyWalkPolygon,countyStreetLights} from "./county-street-plan.js";
import {polygonArea,subtractRoadPolygon} from "./road-paving.js";
import {ReclaimedGeometry,appendPathWeeds,RECLAIM_LIMITS,RECLAIM_FOOTPRINT,getReclaimedSoilOutline,reclaimedWalkStations,reclaimedEntranceStations} from './reclaimed-settlements.js';

const pocketPlans=new WeakMap();

// Only resident street furniture is built. Materials and light pools are shared.
export function* buildCountyStreets(world, group, ox, oz) {
  const district = world.county?.districts;
  if (!district) return;
  const batches = new Map(),
    owns = (x, z) =>
      Math.floor((x + 32) / 64) === Math.round(ox / 64) &&
      Math.floor((z + 32) / 64) === Math.round(oz / 64);
  const add = (g, m) => {
    if (!m) {
      g.dispose();
      return;
    }
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g);
  };
  const box = (x, y, z, w, h, d, angle, m) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateY(angle);
    g.translate(x - ox, y, z - oz);
    add(g, m);
  };
  const paving=(polygon,material,raise=.07,depth=0)=>{
    const ordered=polygonArea(polygon)>0?[...polygon].reverse():polygon;
    const vertices=ordered.map(([x,,z])=>[x-ox,world.groundHeightAt(x,z)+raise,z-oz]);
    const pos=vertices.flat(),uv=vertices.flatMap(([x,,z])=>[(x+ox)/2.4,(z+oz)/2.4]),indices=[];
    for(let i=1;i<vertices.length-1;i++)indices.push(0,i,i+1);
    if(depth)for(let i=0;i<vertices.length;i++){
      const a=vertices[i],b=vertices[(i+1)%vertices.length],start=pos.length/3;
      for(const p of [a,[a[0],a[1]-depth,a[2]],b,[b[0],b[1]-depth,b[2]]]){pos.push(...p);uv.push((p[0]+ox)/2.4,(p[2]+oz)/2.4);}
      indices.push(start,start+1,start+2,start+2,start+1,start+3);
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();add(g,material);
  };
  const ribbon=(a,b,width,material,raise=.07,depth=0)=>paving(countyWalkPolygon(a,b,width),material,raise,depth);
  try{
  const plan=yield* buildCountyStreetPlan(world,ox,oz);
  const weeds=new ReclaimedGeometry();let weedCount=0;
  const inside=(polygon,x,z)=>{let yes=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])yes=!yes;
  }return yes;};
  const near=(x,z,a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);};
  const accepted=(station,source=plan)=>{
    const [tx,tz]=station.direction;
    for(const a of [-RECLAIM_FOOTPRINT.along,0,RECLAIM_FOOTPRINT.along])for(const b of [-RECLAIM_FOOTPRINT.cross,0,RECLAIM_FOOTPRINT.cross]){
      const x=station.x+tx*a-tz*b,z=station.z+tz*a+tx*b;
      if(source.paths.some(p=>near(x,z,p.a,p.b)<=p.width/2+.08))return false;
      if(world.county.candidates(x,z).some(q=>q.structure!=='deck'&&q.distance<q.width/2+.14))return false;
    }
    return true;
  };
  const patchesForOwner=function*(cx,cz){
    let cache=pocketPlans.get(world);if(!cache){cache=createCooperativePlanCache(256);pocketPlans.set(world,cache);}
    const key=cx+','+cz;
    return yield* cache.build(key,function*(){
    const source=yield* buildCountyStreetPlan(world,cx*64,cz*64),result=[];
    for(const walk of source.walks)for(const station of reclaimedWalkStations(walk)){
      yield;
      if(Math.floor((station.x+32)/64)!==cx||Math.floor((station.z+32)/64)!==cz)continue;
      if(!walk.polygons.some(p=>inside(p,station.x,station.z))||!accepted(station,source))continue;
      if(![-.65,.65].every(d=>source.walks.some(w=>w.polygons.some(p=>inside(p,station.x+station.direction[0]*d,station.z+station.direction[1]*d)))))continue;
      result.push({...station,outline:getReclaimedSoilOutline(station.x,0,station.z,station.id,{direction:station.direction})});
    }
    const bounded=result.sort((a,b)=>a.id.localeCompare(b.id)).slice(0,RECLAIM_LIMITS.pathClumps);
    return bounded;
    });
  };
  // Each owner's bounded plan is authoritative for both vegetation and the
  // tiny openings in neighboring pavement cells. Never cut an unplanted hole.
  const rootPatches=[],owners=new Set([Math.round(ox/64)+','+Math.round(oz/64)]);
  if(world.buildingKit?.reclaimedLeaves)for(const walk of plan.walks)for(const station of reclaimedWalkStations(walk)){
    if(station.x<ox-35||station.x>ox+35||station.z<oz-35||station.z>oz+35)continue;
    owners.add(Math.floor((station.x+32)/64)+','+Math.floor((station.z+32)/64));
  }
  if(world.buildingKit?.reclaimedLeaves)for(const key of owners){const [cx,cz]=key.split(',').map(Number);rootPatches.push(...(yield* patchesForOwner(cx,cz)).filter(p=>Math.abs(p.x-ox)<35&&Math.abs(p.z-oz)<35));}
  const pocketPaving=function*(polygon){
    let pieces=[polygon];
    for(const patch of rootPatches){yield;pieces=pieces.flatMap(p=>subtractRoadPolygon(p,patch.outline));}
    for(const piece of pieces){yield;paving(piece,world.pavements.concrete,.085,.30);}
  };
  const plant=(x,z,id,raise,direction)=>{if(!world.buildingKit?.reclaimedLeaves||weedCount>=RECLAIM_LIMITS.pathClumps)return;
    appendPathWeeds(weeds,x-ox,world.groundHeightAt(x,z)+raise,z-oz,id,direction);weedCount++;};
  for(const walk of plan.walks){
    if(!owns((walk.a.x+walk.b.x)/2,(walk.a.z+walk.b.z)/2))continue;
    yield;
    for(const polygon of walk.polygons)yield* pocketPaving(polygon);
    for(const polygon of walk.curbs){yield;paving(polygon,world.pavements.concrete,.15,.34);}
    for(const polygon of walk.gutters){yield;paving(polygon,world.pavements.concrete,.04);}

  }
  for(const station of rootPatches)if(owns(station.x,station.z)){yield;plant(station.x,station.z,station.id,.070,station.direction);}
  group.userData.reclaimedPavementPockets=rootPatches.filter(p=>owns(p.x,p.z)).map(p=>({id:p.id,outline:p.outline}));
  const nearbyLots=new Map(district.within(ox,oz,70).map(l=>[l.id,l]));
  for(const path of plan.paths){
    // The owning lot determines which chunk emits the entire short entrance.
    const lot=nearbyLots.get(path.lot);if(!lot||!owns(lot.x,lot.z))continue;
    yield;
    const count=Math.max(1,Math.ceil(Math.hypot(path.b.x-path.a.x,path.b.z-path.a.z)/1.5));
    for(let i=0;i<count;i++){
      if(i%4===0)yield;
      const point=t=>({x:path.a.x+(path.b.x-path.a.x)*t,z:path.a.z+(path.b.z-path.a.z)*t});
      // Pedestrian slabs use their own weathered paving response. The asphalt
      // road material also carries lane/snow tyre masks, which do not belong on
      // a narrow front-door path or drainage gutter.
      ribbon(point(i/count),point((i+1)/count),path.width,world.pavements.concrete,path.kind==='forecourt'?.071:.035,.11);
    }
    if(path.kind==='forecourt')continue;
    for(const station of reclaimedEntranceStations(path)){yield;if(accepted(station))plant(station.x,station.z,station.id,.025,station.direction);}
  }
  const lamps=countyStreetLights(plan).filter(l=>owns(l.x,l.z));
  for (const l of district.within(ox, oz, 45)) {
    if (!owns(l.x, l.z)) continue;
    yield;
    if(district.at(l.x,l.z)?.kind==='city')continue;
    const c = Math.cos(l.angle),
      s = Math.sin(l.angle),
      front = -l.depth / 2 - 2.2;
    const number = Number(l.id.split(":").at(-1));
    if (number % 3) continue;
    lamps.push({id:l.id+':street',x:l.x-l.width*.48*c+(front-.7)*s,z:l.z+l.width*.48*s+(front-.7)*c,height:l.fogTown?7.2:5,angle:l.angle});
  }
  for(const lamp of lamps){
    yield;
    const lx=lamp.x,lz=lamp.z,h=lamp.height,c=Math.cos(lamp.angle),s=Math.sin(lamp.angle),
      groundY=world.groundHeightAt(lx,lz);
    box(lx, groundY + h / 2-.06, lz, 0.13, h+.12, 0.13, 0, world.roadsideMetal);
    // Put the lens out over the gutter and below the opaque housing.
    // Use that same optical centre for the light pool and scattering.
    const reach=h>6?2.28:.94,headX=lx-s*reach,headZ=lz-c*reach,headY=groundY+h-.16;
    box(lx-s*reach*.5,groundY+h,lz-c*reach*.5,.085,.085,reach,lamp.angle,world.roadsideMetal);
    box(headX,headY+.105,headZ,.41,.14,.79,lamp.angle,world.roadsideMetal);
    box(headX,headY,headZ,.32,.09,.63,lamp.angle,world.roadsideLamp);
    (group.userData.streetLamps ||= []).push({
      id: lamp.id,
      x: lx,
      z: lz,
      y: groundY,
      height: h,
      headX,headY,headZ,
    });
  }
  for (const p of district.barriersNear(ox, oz, 48)) {
    if (!owns(p.x, p.z)) continue;
    yield;
    const shape = new THREE.Shape();
    shape.moveTo(-0.35, -0.44);
    for (const [x, y] of [
      [-0.35, -0.25],
      [-0.14, 0.2],
      [-0.14, 0.44],
      [0.14, 0.44],
      [0.14, 0.2],
      [0.35, -0.25],
      [0.35, -0.44],
    ])
      shape.lineTo(x, y);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: 3.5,
      bevelEnabled: false,
      steps: 1,
    });
    g.translate(0, 0, -1.75);
    g.rotateY(p.rotationY);
    g.translate(p.x - ox, p.y, p.z - oz);
    add(g, p.orange ? world.buildingKit.fadedRed : world.pavements.concrete);
    box(p.x, p.y + 0.52, p.z, 0.12, 0.18, 0.12, 0, world.centerPaintMaterial);
  }
  for (const w of district.works)
    for (let i = 1; i < w.path.length; i++) {
      const a = w.path[i - 1],
        b = w.path[i];
      if (!owns((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
      yield;
      // Yellow lines follow the usable shifted corridor and return gradually.
      for (const offset of [-2.65, 0, 2.65]) {
        if (offset === 0 && i % 4 > 1) continue;
        const points = [a, b].flatMap((p) =>
          [-0.055, 0.055].flatMap((d) => {
            const x=p.x+p.tz*(offset+d),z=p.z-p.tx*(offset+d),q=world.county.candidates(x,z).find(q=>q.edge===w.road);
            return [x-ox,(q?.surfaceY??p.y)+.025,z-oz];
          }),
        );
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
        g.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2),
        );
        g.setIndex([0, 2, 1, 2, 3, 1]);
        g.computeVertexNormals();
        add(g, world.centerPaintMaterial);
      }
    }
  if(weedCount){add(weeds.geometry(),world.buildingKit.reclaimedLeaves);group.userData.reclaimedStreetRoots=weeds.roots;}
  for (const [m, geometries] of batches) {
    yield;
    const g = mergeGeometries(geometries, false);
    if(m===world.buildingKit?.reclaimedLeaves){g.userData.reclaimedRoots=weeds.roots;g.userData.reclaimedSoils=weeds.soils;}
    geometries.forEach((g) => g.dispose());batches.delete(m);
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = m !== world.centerPaintMaterial;
    mesh.receiveShadow = true;
    group.add(mesh);
    (group.userData.ownedGeometries ||= []).push(g);
  }
  }finally{for(const geometries of batches.values())for(const g of geometries)g.dispose();}
}
