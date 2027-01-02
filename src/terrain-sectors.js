import {streetVisibility} from './render/street-occlusion.js';
import {markDirtyPrefix} from './render/upload-ranges.js';
import {fitStaticBounds} from './render/static-bounds.js';
import * as THREE from 'three';

// One vertex grid and one canonical index per LOD, reused for the lifetime of
// the terrain pool. Reorder whole rows of cells once. Disjoint draw ranges
// let Three test each sector separately for the player and each mirror.
// Use two-row strips on regular grids and compact diagonal groups
// on adaptive grids, without splitting the draw or index buffer.
const divisions=4,stripRows=2;

// A large sector can just touch the edge of a mirror or wrap behind
// the car. Trim only whole index strips outside this camera's frustum.
// Keep one draw, with its original winding, holes and LOD transitions.
function installStripCull(mesh,strips,cutout,source){
  const view=mesh.geometry,clip=new THREE.Matrix4(),frustum=new THREE.Frustum();
  let start,count,version=-1,packed=0,occluded;
  // One persistent index buffer per sector, shared vertices. A frustum
  // can cut through the middle of many strips. Keep disjoint visible runs
  // in winding order and upload only when that set or the LOD changes.
  if(source){
    const capacity=source.count/(divisions*divisions);
    view.setIndex(new THREE.BufferAttribute(new source.array.constructor(capacity),1));
  }
  const hidden=({box})=>{
    if(!frustum.intersectsBox(box))return true;
    if(occluded?.(box,mesh.matrixWorld.elements))return true;
    // The three axis-aligned rings translate independently on publication.
    // Read the current finer rectangle, including the shader's seam margin.
    if(!cutout)return false;
    const m=mesh.matrixWorld.elements;
    return box.min.x+m[12]>cutout.x&&box.max.x+m[12]<cutout.z&&
      box.min.z+m[14]>cutout.y&&box.max.z+m[14]<cutout.w;
  };
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    occluded=streetVisibility(camera);
    start=view.drawRange.start;count=view.drawRange.count;
    if(camera.isArrayCamera&&!source)return;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    if(source){
      let dirty=version!==source.version;
      version=source.version;
      for(const strip of strips){
        const draw=camera.isArrayCamera||!hidden(strip);
        if(strip.draw!==draw){strip.draw=draw;dirty=true;}
      }
      if(dirty){
        packed=0;
        for(const strip of strips)if(strip.draw){
          view.index.array.set(source.array.subarray(strip.start,strip.end),packed);
          packed+=strip.end-strip.start;
        }
        markDirtyPrefix(view.index,packed);
      }
      view.setDrawRange(0,packed);
      return;
    }
    let first=0,last=strips.length-1;
    while(first<=last&&hidden(strips[first]))first++;
    if(first>last){view.setDrawRange(start,0);return;}
    while(last>first&&hidden(strips[last]))last--;
    const begin=strips[first].start;
    view.setDrawRange(begin,strips[last].end-begin);
  };
  mesh.onAfterRender=()=>view.setDrawRange(start,count);
}
export function terrainSectors(grid, material, reduction=null, cutout=null, compact=false) {
  const {widthSegments:n}=grid.parameters;
  if (n%divisions) throw Error('Terrain grid must divide evenly into sectors');
  const cells=n/divisions, src=grid.index.array, ordered=reduction?null:new src.constructor(src.length);
  const group=new THREE.Group(), sectors=[];
  group.geometry=grid;
  let cursor=0;
  for(let z=0;z<n;z+=cells)for(let x=0;x<n;x+=cells){
    const view=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(grid.attributes))view.setAttribute(name,attribute);
    view.setIndex(grid.index);
    const start=cursor;
    if(ordered)for(let row=z;row<z+cells;row++){
      const offset=(row*n+x)*6;
      ordered.set(src.subarray(offset,offset+cells*6),cursor);
      cursor+=cells*6;
    }
    view.setDrawRange(start,cursor-start);
    view.boundingSphere=new THREE.Sphere();
    view.boundingBox=new THREE.Box3();
    const mesh=new THREE.Mesh(view,material);
    group.add(fitStaticBounds(mesh));
    const strips=reduction?mountainBlocks(x,z,cells,n):Array.from({length:Math.ceil(cells/stripRows)},(_,i)=>({
      box:new THREE.Box3(),start:start+i*stripRows*cells*6,end:start+Math.min((i+1)*stripRows,cells)*6*cells
    }));
    installStripCull(mesh,strips,cutout,compact&&reduction?grid.index:null);
    sectors.push({x,z,view,strips});
  }
  if(ordered)src.set(ordered);
  const rebuild=reduction?adaptiveIndices(grid,sectors,cells,reduction):null;
  // The views and their shared attributes always retire together.
  grid.addEventListener('dispose',()=>{for(const sector of sectors)sector.view.dispose();});
  function* updateBounds(){
    if(rebuild)yield* rebuild();
    const p=grid.attributes.position;
    for(const {x,z,view,strips} of sectors){
      let low=Infinity,high=-Infinity;
      if(rebuild){
        // Bounds were accumulated during index emission.
        const bounds=view.boundingBox.makeEmpty();
        for(const block of strips)bounds.union(block.box);
        bounds.getBoundingSphere(view.boundingSphere);
        continue;
      }
      let stripLow=Infinity,stripHigh=-Infinity;
      for(let row=z;row<=z+cells;row++){
        if(row%16===0)yield;
        const offset=row*(n+1)+x;
        let rowLow=Infinity,rowHigh=-Infinity;
        for(let i=offset;i<=offset+cells;i++){
          const y=p.getY(i);
          if(y<rowLow)rowLow=y;
          if(y>rowHigh)rowHigh=y;
        }
        stripLow=Math.min(stripLow,rowLow);stripHigh=Math.max(stripHigh,rowHigh);
        if(row>z&&((row-z)%stripRows===0||row===z+cells)){
          const index=Math.floor((row-z-1)/stripRows),box=strips[index].box;
          box.min.set(p.getX(offset),stripLow,p.getZ((z+index*stripRows)*(n+1)+x));
          box.max.set(p.getX(offset+cells),stripHigh,p.getZ(offset));
          box.expandByScalar(1); // match the sphere margin for world-coordinate rounding
          low=Math.min(low,stripLow);high=Math.max(high,stripHigh);
          stripLow=rowLow;stripHigh=rowHigh; // common edge belongs to both
        }
      }
      const first=z*(n+1)+x,last=(z+cells)*(n+1)+x+cells;
      const x0=p.getX(first),z0=p.getZ(first),x1=p.getX(last),z1=p.getZ(last);
      view.boundingBox.min.set(x0,low,z0);
      view.boundingBox.max.set(x1,high,z1);
      view.boundingSphere.center.set((x0+x1)/2,(high+low)/2,(z0+z1)/2);
      view.boundingSphere.radius=Math.hypot(x1-x0,high-low,z1-z0)/2+1;
    }
  }
  return {group, updateBounds};
}

// The common clipped areas are the inner corner (a finer ring) and
// either side of the view. Walk diagonally across the viewing cone,
// preserving locality in both axes, with one draw per sector as before.
function mountainBlocks(x,z,cells,n){
  const size=cells%8===0?8:2,blocks=[];
  for(let j=0;j<cells;j+=size)for(let i=0;i<cells;i+=size){
    const a=x<n/2?cells-i-size:i,b=z<n/2?cells-j-size:j;
    blocks.push({x:x+i,z:z+j,size,order:a-b,box:new THREE.Box3()});
  }
  return blocks.sort((a,b)=>a.order-b.order);
}

// Thin only the distant display mesh, using the original elevations, normals
// and coarse-grid joins. Classification depends on terrain, never on a frame
// or a view angle. Each two-by-two patch keeps the original eight triangles
// when a ridge or hollow would move too far. A transition patch keeps every
// edge midpoint shared with a detailed neighbour, including across sectors.
function adaptiveIndices(grid,sectors,cells,{error,seam}){
  const n=grid.parameters.widthSegments,row=n+1,blocks=n/2;
  if(cells%2||!(seam>0)||seam%2||n%seam||!(error>0))throw Error('Invalid mountain reduction grid');
  const detail=new Uint8Array(blocks*blocks);
  const p=grid.attributes.position,out=grid.index.array;
  const bent=(a,b,c)=>Math.abs(p.getY(b)-(p.getY(a)+p.getY(c))*.5)>error;
  let cursor;
  function face(a,b,c){out[cursor++]=a;out[cursor++]=b;out[cursor++]=c;}
  function cell(a){
    face(a,a+row,a+1);
    face(a+row,a+row+1,a+1);
  }
  function side(center,a,b,c,split){
    if(split){face(center,a,b);face(center,b,c);}
    else face(center,a,c);
  }
  return function* rebuild(){
    for(let z=0;z<n;z+=2){
      yield;
      for(let x=0;x<n;x+=2){
        const a=z*row+x,b=a+row*2,c=b+2,d=a+2;
        detail[(z/2)*blocks+x/2]=Number(bent(a,a+row,b)||bent(b,b+1,c)||
          bent(d,d+row,c)||bent(a,a+1,d)||bent(b,a+row+1,d));
      }
    }
    cursor=0;
    for(const {view,strips} of sectors){
      const start=cursor;
      let blockIndex=0;
      for(const strip of strips){
        const {x,z,size,box}=strip;
        if(blockIndex++%6===0)yield;
        strip.start=cursor;
        let low=Infinity,high=-Infinity;
        for(let j=z;j<=z+size;j++)for(let i=x;i<=x+size;i++){
          const y=p.getY(j*row+i);
          if(y<low)low=y;
          if(y>high)high=y;
        }
        const first=z*row+x,last=(z+size)*row+x+size;
        box.min.set(p.getX(first),low,p.getZ(first));
        box.max.set(p.getX(last),high,p.getZ(last));
        box.expandByScalar(1);
        for(let j=z;j<z+size;j+=2)for(let i=x;i<x+size;i+=2){
          const a=j*row+i,b=a+row*2,c=b+2,d=a+2,k=j/2*blocks+i/2;
          if(detail[k]){
            cell(a);cell(a+1);cell(a+row);cell(a+row+1);
            continue;
          }
          // Pin outer edges and every possible cutout of the next finer
          // ring. An independently streaming neighbour may snap here.
          const left=i%seam===0||detail[k-1],right=(i+2)%seam===0||detail[k+1];
          const top=j%seam===0||detail[k-blocks],bottom=(j+2)%seam===0||detail[k+blocks];
          if(!(left||right||top||bottom)){face(a,b,d);face(b,c,d);continue;}
          const m=a+row+1;
          side(m,a,a+row,b,left);side(m,b,b+1,c,bottom);
          side(m,c,c-row,d,right);side(m,d,a+1,a,top);
        }
        strip.end=cursor;
      }
      view.setDrawRange(start,cursor-start);
    }
    grid.index.clearUpdateRanges();
    grid.index.addUpdateRange(0,cursor);
    grid.index.needsUpdate=true;
  };
}
