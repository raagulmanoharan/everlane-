import {indexCountyView} from './render/county-view.js';
import {frontageWall} from './county-frontages.js';
import {NATIVE_TREE_LAYER} from './render/foliage-views.js';
import {attribute,float,texture} from 'three/tsl';
import {live} from './render/surface-nodes.js';
import {silhouetteFade,skylineWindows} from './render/detail-nodes.js';
import * as THREE from 'three';
import {countyBuildingMassing,countyRoofTriangles,countyElevationColumns} from './county-building-massing.js';
import {deckRailQuads} from './authored-road-surfaces.js';
import {riverRoadRecognition} from './river-road-recognition.js';
import {roadSurfaceCoordinates} from './surfaces.js';
import {MAX_MARKING_RASTER_PAD} from './road-marking-geometry.js';

// Low-detail solids extend beyond the 9×9 detailed terrain window. Work and
// residency are bounded in metres, not by the size of the county manifest.
export const COUNTY_SILHOUETTES=Object.freeze({
  radius:1792,fadeStart:1180,fadeEnd:1500,rebuildStep:128,
  queryTile:256,budgetMs:1.1,ownerTile:64,groundRoadRadius:384,
});
const tileOf=v=>Math.floor((v+32)/64);
const unitBox=new THREE.BoxGeometry(1,1,1);
const bp=unitBox.attributes.position,bi=unitBox.index;
const boxTriangles=Array.from({length:bi.count/3},(_,i)=>[0,1,2].map(j=>{
  const k=bi.getX(i*3+j);return[bp.getX(k),bp.getY(k),bp.getZ(k)];
}));
unitBox.dispose();

/** Plain records make ownership/coverage testable without a WebGL context. */
export function countyProxyOwner(x,z){return[tileOf(x),tileOf(z)];}
export function countyProxyTiles(x,z){
  const {radius,queryTile}=COUNTY_SILHOUETTES,tiles=[];
  const minX=Math.floor((x-radius)/queryTile),maxX=Math.floor((x+radius)/queryTile);
  const minZ=Math.floor((z-radius)/queryTile),maxZ=Math.floor((z+radius)/queryTile);
  for(let iz=minZ;iz<=maxZ;iz++)for(let ix=minX;ix<=maxX;ix++){
    const tx=(ix+.5)*queryTile,tz=(iz+.5)*queryTile;
    if(Math.hypot(Math.max(0,Math.abs(tx-x)-queryTile/2),Math.max(0,Math.abs(tz-z)-queryTile/2))>radius)continue;
    const ground=Math.hypot(Math.max(0,Math.abs(tx-x)-queryTile/2),Math.max(0,Math.abs(tz-z)-queryTile/2))<=COUNTY_SILHOUETTES.groundRoadRadius;
    tiles.push({x:tx,z:tz,ix,iz,distance:Math.hypot(tx-x,tz-z),ground,key:`${ix},${iz}:${ground?1:0}`});
  }
  return tiles.sort((a,b)=>a.distance-b.distance||a.iz-b.iz||a.ix-b.ix);
}

function proxyMaterial(source,world){
  const material=source.clone();
  material.name=`County recognition / ${source.name||source.type}`;
  material.userData.countyRoadFallback=[world.branchMaterial,world.roadMaterial,world.journeyDirt,world.journeyGravel,world.vergeMaterial,world.pavements.asphalt].includes(source);
  material.defines={...source.defines,PERSISTENT_SCENERY:1};
  // Only the final, already deeply fogged outer reserve dissolves continuously.
  // This is alpha blending, never pixel hashing. Complete near proxies remain
  // opaque until the exact detailed owner chunk has been published.
  material.transparent=true;material.opacity=1;material.depthWrite=source.depthWrite;material.forceSinglePass=true;
  if(source===world.pavements.concrete)material.side=THREE.DoubleSide;
  if(source.defaultAttributeValues)material.defaultAttributeValues={...source.defaultAttributeValues};
  const owner=attribute('proxyOwner','vec2'),origin=live({value:world.nearCoverageOrigin},'vec2'),grid=float(world.gridSize||11),uv=owner.sub(origin).add(.5).div(grid);
  const outside=uv.x.lessThan(0).or(uv.y.lessThan(0)).or(uv.x.greaterThanEqual(1)).or(uv.y.greaterThanEqual(1));
  const unowned=outside.or(texture(world.nearCoverage,uv).r.lessThanEqual(.5));
  material.maskNode=material.maskNode?material.maskNode.and(unowned):unowned;
  silhouetteFade(material,COUNTY_SILHOUETTES.fadeStart,COUNTY_SILHOUETTES.fadeEnd);
  return material;
}

function disposeGroup(group){for(const mesh of group?.children||[])mesh.geometry.dispose();group?.removeFromParent();}

export function createCountySilhouettes(world){
  const county=world.county,materials=new Map(),tiles=new Map();
  let current=null,job=null,lastKey='',disposed=false,cacheBytes=0;
  const stats={builds:0,cancelled:0,maxSliceMs:0,buildCpuMs:0,buildSlices:0,buildMaxSliceMs:0,batches:0,triangles:0,bytes:0,roads:0,groundRoads:0,buildings:0,supports:0,reusedTiles:0,builtTiles:0};
  if(!county)return{update(){},dispose(){},get state(){return{enabled:false,...stats,pending:false};}};
  const groundRoadId=county.manifest?.riverOfHills?.roadId||null;
  const walls=new Set();
  const getMaterial=source=>{
    if(!materials.has(source)){
      const proxy=proxyMaterial(source,world);
      if(walls.has(source))skylineWindows(proxy);
      materials.set(source,proxy);
    }
    return materials.get(source);
  };

  function* build(request){
    const groups=new Map(),root=new THREE.Group();root.name='Persistent county road and building silhouettes';
    root.position.set(request.x,0,request.z);
    const counts={roads:0,groundRoads:0,buildings:0,supports:0,reusedTiles:0,builtTiles:0};let published=false,steps=0,local,tile;
    const attributes=source=>[
      ['position','positions',3],['normal','normals',3],['uv','uv',2],['proxyOwner','owners',2],
      ...([world.branchMaterial,world.roadMaterial,world.vergeMaterial,world.journeyDirt,world.journeyGravel].includes(source)?[['surfaceRoad','surfaceRoad',2]]:[]),
      ...([world.journeyDirt,world.journeyGravel].includes(source)?[['trackDistance','trackDistance',2]]:[]),
      ...([world.paintMaterial,world.centerPaintMaterial].includes(source)?[['stripeSpan','stripeSpan',2],['stripeAcross','stripeAcross',3]]:[])
    ];
    const bucket=source=>{let out=local.groups.get(source);if(!out){out={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};for(const [,field]of attributes(source))out[field]=[];local.groups.set(source,out);}return out;};
    const triangle=(a,b,c,material,owner,uvScale=3.8,cell=null,frame=null,bays=null)=>{
      if(!material)return;
      const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      let nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
      const length=Math.hypot(nx,ny,nz);if(length<1e-8)return;nx/=length;ny/=length;nz/=length;
      const out=bucket(material);
      let corner=0;
      for(const p of [a,b,c]){
        const localPoint=[p[0]-tile.x,p[1],p[2]-tile.z];
        out.positions.push(...localPoint);out.normals.push(nx,ny,nz);
        for(let k=0;k<3;k++){out.min[k]=Math.min(out.min[k],localPoint[k]);out.max[k]=Math.max(out.max[k],localPoint[k]);}
        if(bays)out.uv.push(...bays[corner++]);
        else out.uv.push((Math.abs(ny)>.65?p[0]:Math.abs(nx)>.5?p[2]:p[0])/uvScale,(Math.abs(ny)>.65?p[2]:p[1])/uvScale);
        out.owners.push(...owner);
        if(out.surfaceRoad)out.surfaceRoad.push(...(cell?roadSurfaceCoordinates(cell,p[0],p[2]):[0,0]));
        if(out.trackDistance)out.trackDistance.push(...(cell?roadSurfaceCoordinates(cell,p[0],p[2]):[0,1000]));
        if(out.stripeSpan){
          if(!frame){out.stripeSpan.push(0,0);out.stripeAcross.push(0,0,0);}
          else{
            const a=frame[0].map((v,k)=>(v+frame[1][k])*.5),b=frame[2].map((v,k)=>(v+frame[3][k])*.5),dx=b[0]-a[0],dz=b[2]-a[2];
            const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz||1)));
            const left=frame[0].map((v,k)=>v+(frame[2][k]-v)*t),right=frame[1].map((v,k)=>v+(frame[3][k]-v)*t),cross=right.map((v,k)=>v-left[k]),width=Math.hypot(...cross),n=cross.map(v=>v/width);
            out.stripeSpan.push(p.reduce((sum,v,k)=>sum+(v-left[k])*n[k],0),width);out.stripeAcross.push(...n);
          }
        }
      }
    };
    const face=(points,material,owner,underside=false,cell=null,frame=null)=>{
      const crossY=(points[1][2]-points[0][2])*(points[2][0]-points[0][0])-(points[1][0]-points[0][0])*(points[2][2]-points[0][2]);
      const reverse=(crossY<0)!==underside;
      const indices=points.length===3?[[0,1,2]]:[[0,1,2],[2,1,3]];
      for(const [a,b,c]of indices){
        triangle(points[a],points[reverse?c:b],points[reverse?b:c],material,owner,3.8,cell,frame);
      }
    };
    const box=(x,y,z,w,h,d,angle,material,owner,plan=null)=>{
      const co=Math.cos(angle),si=Math.sin(angle),transform=p=>[x+co*p[0]*w+si*p[2]*d,y+p[1]*h,z-si*p[0]*w+co*p[2]*d];
      // Architectural PBR uses metre projection. Reuse the otherwise
      // idle UV pair to carry whole bays and storeys, including setbacks.
      const floors=plan?Math.max(1,Math.round(h/plan.storey)):0;
      const count=(span,side)=>countyElevationColumns(span,plan.elevation,side).columns.length;
      const front=plan?count(w,false):0,side=plan?count(d,true):0;
      for(const points of boxTriangles){
        let bays=null;
        if(plan){
          const axis=points.every(p=>p[0]===points[0][0])?2:0;
          const flat=points.every(p=>p[1]===points[0][1]);
          bays=points.map(p=>flat?[0,0]:[(p[axis]+.5)*(axis===2?side:front),(p[1]+.5)*floors]);
        }
        triangle(...points.map(transform),material,owner,3,null,null,bays);
      }
    };
    try{
      for(tile of request.tiles){
        const key=tile.key;
        local=tiles.get(key);
        if(local)counts.reusedTiles++;
        else{
        local={groups:new Map(),roads:0,groundRoads:0,buildings:0,supports:0};
        const owns=(x,z)=>Math.floor(x/COUNTY_SILHOUETTES.queryTile)===tile.ix&&Math.floor(z/COUNTY_SILHOUETTES.queryTile)===tile.iz;
        // Queries use the existing local indices. No per-frame manifest scan.
        // The large reserve is for silhouettes. Building every distant crowned
        // ground street duplicates tens of thousands of cells in dense towns.
        // Shared clipping and original edge elevations remain exact. The
        // sub-14 cm crown is near detail, so no distant crown subdivision is
        // allocated merely to keep a whole bridge visible through the mist.
        // Nearby pavement is essential even when an expensive building/plant
        // tile is late. Borrow the clipped, uncrowned atlas faces as a small
        // fallback; keep the much larger horizon reserve restricted to decks.
        // Its coverage mask removes it atomically with the detailed owner.
        const cells=(county.cellItemsNear||county.cellsNear).call(county,tile.x,tile.z,COUNTY_SILHOUETTES.queryTile/2+16,false,{decksOnly:!tile.ground,profiled:false,groundRoadId});
        yield;
        for(const cell of cells){
          if(!owns(cell.center.x,cell.center.z))continue;
          if(++steps%12===0)yield;
          const owner=countyProxyOwner(cell.center.x,cell.center.z),points=cell.points;
          if(cell.structure!=='deck'){
            if(cell.edge===groundRoadId){
              for(const patch of riverRoadRecognition(world,cell))face(patch.points,patch.material,owner,false,patch.cell,patch.frame);
            }else{
              if(!tile.ground)continue;
              const unpaved=cell.surface==='dirt'||cell.surface==='gravel';
              const material=cell.surface==='dirt'&&world.journeyDirt?world.journeyDirt:unpaved?world.journeyGravel||world.vergeMaterial:world.branchMaterial||world.roadMaterial||world.pavements.asphalt;
              for(const p of cell.pavement||[points])face(p,material,owner,false,cell);
            }
            local.roads++;local.groundRoads++;yield;continue;
          }
          const road=world.branchMaterial||world.roadMaterial||world.pavements.asphalt;
          for(const p of cell.pavement||[points])face(p,road,owner);
          local.roads++;
          const concrete=world.pavements.concrete,slab=.38;
          const bottom=points.map(([x,y,z])=>[x,y-slab,z]);face(bottom,concrete,owner,true);
          for(const [a,b]of [[0,2],[1,3]])face([points[a],bottom[a],points[b],bottom[b]],concrete,owner);
          for(const offset of [-cell.width*.3,0,cell.width*.3]){
            const beam=[];for(let i=0;i<2;i++)for(const d of [offset-.24,offset+.24]){
              const a=points[i*2],b=points[i*2+1],t=.5-d/cell.width;
              beam.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-slab,a[2]+(b[2]-a[2])*t]);
            }
            const feet=beam.map(([x,y,z])=>[x,y-(cell.deckThickness-slab),z]);face(feet,concrete,owner,true);
            for(const [a,b]of [[0,2],[1,3]])face([beam[a],feet[a],beam[b],feet[b]],concrete,owner);
          }
          for(const p of deckRailQuads(cell))face(p,concrete,owner);
        }
        yield;
        const piers=(county.supportItemsNear||county.supportsNear).call(county,tile.x,tile.z,COUNTY_SILHOUETTES.queryTile/2+24,(x,z)=>world.groundHeightAt(x,z));
        // Ground queries are cooperative per pier, including overlapping query
        // tiles whose support is eventually owned by a neighbouring tile.
        for(const pier of piers){
          yield;
          if(!owns(pier.x,pier.z))continue;
          const owner=countyProxyOwner(pier.x,pier.z);
          box(pier.x,pier.y,pier.z,...pier.halfExtents.map(v=>v*2),pier.rotationY,world.pavements.concrete,owner);
          if(pier.cap)box(pier.cap.x,pier.cap.y,pier.cap.z,...pier.cap.halfExtents.map(v=>v*2),pier.rotationY,world.pavements.concrete,owner);
          local.supports++;
        }
        const lots=county.districts.within(tile.x,tile.z,COUNTY_SILHOUETTES.queryTile/2);
        yield;
        for(const lot of lots){
          if(!owns(lot.x,lot.z))continue;
          const owner=countyProxyOwner(lot.x,lot.z),massing=countyBuildingMassing(lot),kit=world.buildingKit;
          const stone=lot.variant!==1||lot.type==='barn';
          const wall=lot.fogTown?frontageWall(kit,lot):lot.type==='hall'||!stone?kit.limewash:kit.houseColors[(lot.facadeTone||0)%kit.houseColors.length];
          const co=Math.cos(lot.angle),si=Math.sin(lot.angle),transform=p=>[lot.x+co*p[0]+si*p[2],lot.y+p[1],lot.z-si*p[0]+co*p[2]];
          walls.add(wall);
          for(const m of massing.masses){const p=transform([m.x,m.y,m.z]);box(...p,m.w,m.h,m.d,lot.angle,m.role==='roof'?kit.roof:wall,owner,m.role==='wall'?massing:null);}
          for(const roof of massing.roofs){const points=countyRoofTriangles(roof);for(let i=0;i<points.length;i+=3)triangle(...points.slice(i,i+3).map(transform),kit.roof,owner,3);}
          local.buildings++;yield;
        }
        // Immutable tile records survive small camera movements. Only newly
        // admitted tiles rebuild, while final draw geometry stays batched.
        local.bytes=0;
        for(const [source,data]of local.groups)for(const [,key]of attributes(source)){data[key]=Float32Array.from(data[key]);local.bytes+=data[key].byteLength;yield;}
        // Record local bounds once, amortised across streaming slices.
        // Subsets end on triangle boundaries, preserving submission order.
        for(const data of local.groups.values()){
          const p=data.positions;
          if(p.length<=192*9)continue;
          data.ranges=[];
          for(let i=0;i<p.length;i+=96*9){
            const end=Math.min(i+96*9,p.length);
            const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
            for(let j=i;j<end;j+=3)for(let k=0;k<3;k++){
              min[k]=Math.min(min[k],p[j+k]);max[k]=Math.max(max[k],p[j+k]);
            }
            data.ranges.push({min,max,length:(end-i)/3});
            if(data.ranges.length%8===0)yield;
          }
        }
        tiles.set(key,local);cacheBytes+=local.bytes;counts.builtTiles++;
        }
        for(const key of ['roads','groundRoads','buildings','supports'])counts[key]+=local[key];
        for(const [source,data]of local.groups){
          if(!groups.has(source))groups.set(source,[]);
          groups.get(source).push({data,x:tile.x-request.x,z:tile.z-request.z});
        }
      }
      let triangles=0,bytes=0;
      for(const [source,pieces]of groups){
        const vertices=pieces.reduce((n,p)=>n+p.data.positions.length/3,0);if(!vertices)continue;
        const geometry=new THREE.BufferGeometry();
        const mesh=new THREE.Mesh(geometry,getMaterial(source));mesh.name='County recognition '+(source.name||source.type);root.add(mesh);
        mesh.layers.set(NATIVE_TREE_LAYER);
        // Attach owned geometry before yielding, so cancellation disposes even
        // a partially filled replacement rather than leaking its GPU buffers.
        for(const [key,field,size]of attributes(source)){
          const values=new Float32Array(vertices*size);geometry.setAttribute(key,new THREE.BufferAttribute(values,size));bytes+=values.byteLength;let cursor=0;yield;
          for(const piece of pieces){
            const input=piece.data[field];
            if(key==='position')for(let i=0;i<input.length;i+=3){values[cursor+i]=input[i]+piece.x;values[cursor+i+1]=input[i+1];values[cursor+i+2]=input[i+2]+piece.z;}
            else values.set(input,cursor);
            cursor+=input.length;yield;
          }
        }
        // Bounds come from tile records instead of synchronously scanning a
        // large combined position buffer at the end of a streaming slice.
        const bounds=new THREE.Box3();
        for(const p of pieces){bounds.expandByPoint(new THREE.Vector3(p.data.min[0]+p.x,p.data.min[1],p.data.min[2]+p.z));bounds.expandByPoint(new THREE.Vector3(p.data.max[0]+p.x,p.data.max[1],p.data.max[2]+p.z));}
        geometry.boundingBox=bounds;geometry.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());if(geometry.hasAttribute('stripeSpan'))geometry.boundingSphere.radius+=MAX_MARKING_RASTER_PAD;triangles+=vertices/3;yield;
        bytes+=indexCountyView(mesh,pieces,COUNTY_SILHOUETTES.fadeEnd,geometry.hasAttribute("stripeSpan")?MAX_MARKING_RASTER_PAD:0,world);
      }
      published=true;return{group:root,stats:{...counts,triangles,bytes,batches:root.children.length},request};
    }finally{if(!published)disposeGroup(root);}
  }

  function cancel(){if(job){job.task.return();job=null;stats.cancelled++;}}
  return{
    update(position,force=false,sharedDeadline=Infinity){
      if(disposed)return;
      const step=COUNTY_SILHOUETTES.rebuildStep,x=Math.round(position.x/step)*step,z=Math.round(position.z/step)*step,key=`${x},${z}`;
      // An immediate preload must finish at the requested location, even
      // when a short relocation interrupted an in-progress reserve build.
      if(job&&key!==job.request.key&&(force||Math.hypot(job.request.x-x,job.request.z-z)>COUNTY_SILHOUETTES.groundRoadRadius-128))cancel();
      if(!job&&key!==lastKey){
        const request={key,x,z,tiles:countyProxyTiles(x,z)},keep=new Set(request.tiles.map(t=>t.key));
        for(const [key,tile]of tiles)if(!keep.has(key)){cacheBytes-=tile.bytes;tiles.delete(key);}
        job={request,task:build(request),cpuMs:0,slices:0,maxSliceMs:0};
      }
      for(const [source,material]of materials){material.color.copy(source.color);material.roughness=source.roughness;}
      const progress=job,started=performance.now(),deadline=force?Infinity:world.cooperativePreload?sharedDeadline:Math.min(sharedDeadline,started+COUNTY_SILHOUETTES.budgetMs);
      while(job&&performance.now()<deadline){
        const result=job.task.next();if(!result.done)continue;
        const next=result.value;job=null;
        // Atomically publish a complete reserve before disposing the old one.
        world.scene.add(next.group);disposeGroup(current?.group);current=next;lastKey=next.request.key;
        Object.assign(stats,next.stats);stats.builds++;
      }
      const elapsed=performance.now()-started;
      if(progress){progress.cpuMs+=elapsed;progress.slices++;progress.maxSliceMs=Math.max(progress.maxSliceMs,elapsed);if(!job)Object.assign(stats,{buildCpuMs:progress.cpuMs,buildSlices:progress.slices,buildMaxSliceMs:progress.maxSliceMs});}
      if(!force)stats.maxSliceMs=Math.max(stats.maxSliceMs,elapsed);
    },
    get state(){return{enabled:!disposed,...stats,pending:!!job,materialCount:materials.size,cacheTiles:tiles.size,cacheBytes,range:[COUNTY_SILHOUETTES.fadeStart,COUNTY_SILHOUETTES.fadeEnd],radius:COUNTY_SILHOUETTES.radius,origin:current?[current.request.x,current.request.z]:null,detailOwnership:'complete owner chunk'};},
    dispose(){if(disposed)return;disposed=true;cancel();disposeGroup(current?.group);current=null;for(const m of materials.values())m.dispose();materials.clear();tiles.clear();cacheBytes=0;Object.assign(stats,{batches:0,triangles:0,bytes:0,roads:0,groundRoads:0,buildings:0,supports:0});},
  };
}
