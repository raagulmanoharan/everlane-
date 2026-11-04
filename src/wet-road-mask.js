import * as THREE from 'three';
import {highwayCrossSection} from './road-profile.js';
import {profileCountyPavement} from './county-road-profile.js';
import {authoredRoadCellsNear} from './authored-road-surfaces.js';

// The existing reflection pass receives a two-level local surface mask. Each
// texel stores an actual pavement plane, not a flat heightmap, so a crowned
// ground road and the bridge above it can both qualify independently.
export const WET_ROAD_MASK=Object.freeze({side:256,metres:256,step:32,layers:2,budgetMs:.8,cachedCells:1536});
const {side,metres,layers}=WET_ROAD_MASK,scale=metres/side,layerStride=side*side*4;
function writePlane(data,index,y,slopeX,slopeZ){data[index]=y;data[index+1]=slopeX;data[index+2]=slopeZ;data[index+3]=1;}

export function* rasterRoadTriangle(data,origin,a,b,c,metrics){
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],det=ux*vz-uz*vx;
  if(Math.abs(det)<1e-8)return;
  const slopeX=((b[1]-a[1])*vz-(c[1]-a[1])*uz)/det;
  const slopeZ=(ux*(c[1]-a[1])-vx*(b[1]-a[1]))/det;
  if(Math.hypot(slopeX,slopeZ)>.55)return;
  const lowX=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-origin[0])/scale-.5));
  const highX=Math.min(side-1,Math.floor((Math.max(a[0],b[0],c[0])-origin[0])/scale-.5));
  const lowZ=Math.max(0,Math.ceil((Math.min(a[2],b[2],c[2])-origin[1])/scale-.5));
  const highZ=Math.min(side-1,Math.floor((Math.max(a[2],b[2],c[2])-origin[1])/scale-.5));
  metrics.triangles++;
  for(let iz=lowZ;iz<=highZ;iz++){
    if((iz-lowZ)%8===0)yield;
    const z=origin[1]+(iz+.5)*scale;
    for(let ix=lowX;ix<=highX;ix++){
      const x=origin[0]+(ix+.5)*scale,dx=x-a[0],dz=z-a[2];
      const u=(dx*vz-dz*vx)/det,v=(ux*dz-uz*dx)/det;
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
      const y=a[1]+slopeX*dx+slopeZ*dz,k=(iz*side+ix)*4,j=k+layerStride;
      if(!data[k+3]||Math.abs(data[k]-y)<.30){writePlane(data,k,y,slopeX,slopeZ);}
      else if(!data[j+3]){
        if(y<data[k]){data.copyWithin(j,k,k+4);writePlane(data,k,y,slopeX,slopeZ);}else writePlane(data,j,y,slopeX,slopeZ);
      }else if(Math.abs(data[j]-y)<.30)writePlane(data,j,y,slopeX,slopeZ);
      else{
        // More than two physical road layers are rare; retain extreme levels
        // and let the middle road use its environment reflection fallback.
        metrics.overflow++;
        if(y<data[k])writePlane(data,k,y,slopeX,slopeZ);else if(y>data[j])writePlane(data,j,y,slopeX,slopeZ);
      }
      metrics.texels++;
    }
  }
}

function* facesFor(world,x,z,profileCache,diagnostics){
  // Query 64 m tiles independently so no single county-wide clipping query
  // becomes a hidden main-thread stall in the cooperative mask build.
  const seen=new Set(),radius=metres*.5+4;
  for(let tx=Math.floor((x-radius)/64);tx<=Math.floor((x+radius)/64);tx++)for(let tz=Math.floor((z-radius)/64);tz<=Math.floor((z+radius)/64);tz++){
    const cells=(world.county?.cellItemsNear?.(tx*64+32,tz*64+32,48,false,{profiled:false})
      ||world.county?.cellsNear(tx*64+32,tz*64+32,48,false,{profiled:false})||[])[Symbol.iterator]();
    while(true){
      if(diagnostics)diagnostics.phase='county-one-cell-decode';
      const next=cells.next();yield null;if(next.done)break;const cell=next.value;
      if(seen.has(cell.id))continue;seen.add(cell.id);
      if(cell.surface&&cell.surface!=='asphalt'&&cell.surface!=='concrete')continue;
      let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
      for(const p of cell.points){minX=Math.min(minX,p[0]);minZ=Math.min(minZ,p[2]);maxX=Math.max(maxX,p[0]);maxZ=Math.max(maxZ,p[2]);}
      if(minX>x+metres/2+1||maxX<x-metres/2-1||minZ>z+metres/2+1||maxZ<z-metres/2-1)continue;
      // Profiling is intentionally per cell between yields. Calling the atlas
      // with profiled:true would construct all crowns in one opaque query.
      let faces=profileCache.get(cell.id);
      if(diagnostics)diagnostics.phase='single-cell-profile';
      if(faces){profileCache.delete(cell.id);profileCache.set(cell.id,faces);}
      else{
        faces=profileCountyPavement(cell,cell.pavement||[cell.points]);
        if(profileCache.size>=WET_ROAD_MASK.cachedCells)profileCache.delete(profileCache.keys().next().value);
        profileCache.set(cell.id,faces);
      }
      yield null;
      for(const face of faces)yield face.length===4?[face[0],face[1],face[3],face[2]]:face;
    }
    yield null;
  }
  if(diagnostics)diagnostics.phase='authored-index-query';
  const authored=world.authored?authoredRoadCellsNear(world,x,z,radius,{includeCounty:false}):[];
  yield null;
  for(const cell of authored){
    if(cell.surface&&cell.surface!=='asphalt'&&cell.surface!=='concrete')continue;
    for(const face of cell.pavement||[cell.points])yield face.length===4?[face[0],face[1],face[3],face[2]]:face;
  }
  if(world.highwayProfile||world.roadHalfWidth)for(let q=Math.floor((z-radius)/2)*2;q<z+radius;q+=2){
    if(diagnostics)diagnostics.phase='highway-2m-profile';
    if(world.highwayActive&&!world.highwayActive(q+1))continue;
    const center=world.roadCenter(q),half=world.roadHalfWidth(q);
    if(Math.abs(center-x)>radius+half+4)continue;
    const a=world.highwayProfile?.(q)||highwayCrossSection(world,q),b=world.highwayProfile?.(q+2)||highwayCrossSection(world,q+2);
    yield null;
    for(let i=1;i<a.length;i++)yield[a[i-1],a[i],b[i],b[i-1]];
  }
}

export function createWetRoadMask(world,{diagnostics=null}={}){
  let buffer=new Float32Array(side*side*layers*4),spare=new Float32Array(buffer.length),job=null,origin=[Infinity,Infinity],lastKey='',disposed=false;
  const texture=new THREE.DataTexture(buffer,side,side*layers,THREE.RGBAFormat,THREE.FloatType);
  texture.minFilter=texture.magFilter=THREE.NearestFilter;texture.generateMipmaps=false;
  const range=new THREE.Vector4(1e8,1e8,metres,scale);
  const stats={updates:0,cancelled:0,maxSliceMs:0,triangles:0,texels:0,overflow:0},profileCache=new Map();
  function* build(request){
    if(diagnostics)diagnostics.phase='clear-2MiB-buffer';
    spare.fill(0);yield;const metrics={triangles:0,texels:0,overflow:0};
    for(const face of facesFor(world,request.x,request.z,profileCache,diagnostics)){
      if(!face){yield;continue;}
      if(diagnostics)diagnostics.phase='raster-8rows-maximum';
      for(let i=1;i<face.length-1;i++)yield* rasterRoadTriangle(spare,request.origin,face[0],face[i],face[i+1],metrics);
      yield;
    }
    return metrics;
  }
  function update(position,force=false){
    if(disposed)return;
    const x=Math.round(position.x/WET_ROAD_MASK.step)*WET_ROAD_MASK.step,z=Math.round(position.z/WET_ROAD_MASK.step)*WET_ROAD_MASK.step,key=`${x},${z}`;
    if(job&&Math.hypot(job.request.x-x,job.request.z-z)>64){job.task.return();job=null;stats.cancelled++;}
    if(!job&&key!==lastKey){const request={x,z,key,origin:[x-metres/2,z-metres/2]};job={request,task:build(request)};}
    const start=performance.now(),deadline=force?Infinity:start+WET_ROAD_MASK.budgetMs;
    while(job&&performance.now()<deadline){
      const mark=diagnostics?.begin?.(),next=job.task.next();diagnostics?.end?.(mark,diagnostics.phase);if(!next.done)continue;
      const completed=job;job=null;[buffer,spare]=[spare,buffer];texture.image.data=buffer;texture.needsUpdate=true;
      origin=completed.request.origin;range.set(origin[0],origin[1],metres,scale);lastKey=completed.request.key;
      Object.assign(stats,next.value);stats.updates++;
    }
    if(!force)stats.maxSliceMs=Math.max(stats.maxSliceMs,performance.now()-start);
  }
  return {texture,range,update,
    async settle(position){update(position);while(job){await new Promise(resolve=>setTimeout(resolve,0));update(position);}},
    get state(){return{...stats,pending:!!job,resolution:[side,side*layers],layers,metres,bytes:buffer.byteLength,stagingBytes:spare.byteLength,origin:origin.slice(),budgetMs:WET_ROAD_MASK.budgetMs,cachedCells:profileCache.size,maximumCachedCells:WET_ROAD_MASK.cachedCells};},
    dispose(){disposed=true;job?.task.return();job=null;profileCache.clear();texture.dispose();},
  };
}

export const wetRoadMaskGLSL=/* glsl */`
 uniform sampler2D roadMask;
 uniform vec4 roadMaskRange;
 uniform float useRoadMask;
 float roadMaskMatch(vec3 world,vec2 cell,float layer){
  vec2 uv=(cell+.5)/${side}.;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 0.;
  vec4 plane=texture2D(roadMask,vec2(uv.x,(uv.y+layer)*.5));
  vec2 center=roadMaskRange.xy+(cell+.5)*roadMaskRange.w;
  float y=plane.x+dot(plane.yz,world.xz-center);
  return plane.w*(1.-step(.13,abs(world.y-y)));
 }
 float countyReflectionSurface(vec3 world){
  vec2 grid=(world.xz-roadMaskRange.xy)/roadMaskRange.w-.5,cell=floor(grid);
  float coverage=0.;
  for(int layer=0;layer<2;layer++){
   float k=float(layer);
   // Four agreeing neighbours conservatively erode a sub-metre border. This
   // prevents the one-metre mask grid from reflecting grass beside the asphalt.
   float a=roadMaskMatch(world,cell,k)*roadMaskMatch(world,cell+vec2(1.,0.),k);
   a*=roadMaskMatch(world,cell+vec2(0.,1.),k)*roadMaskMatch(world,cell+vec2(1.),k);
   coverage=max(coverage,a);
  }
  return coverage;
 }
`;
