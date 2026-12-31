import * as THREE from 'three';

// One vertex grid and one index buffer per LOD, reused for the lifetime of
// the terrain pool. Reorder whole rows of cells once. Disjoint draw ranges
// let Three test each sector separately for the player and each mirror.
// One adaptive patch is two rows high. Trim at that granularity even
// on a grazing mirror view, without splitting the draw or the index buffer.
const divisions=4,stripRows=2;

// A large sector can just touch the edge of a mirror or wrap behind
// the car. Trim only whole index strips outside this camera's frustum.
// Keep one draw, with its original winding, holes and LOD transitions.
function installStripCull(mesh,strips){
  const view=mesh.geometry,clip=new THREE.Matrix4(),frustum=new THREE.Frustum();
  let start,count;
  mesh.onBeforeRender=(_renderer,_scene,camera)=>{
    start=view.drawRange.start;count=view.drawRange.count;
    if(camera.isArrayCamera)return;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
    let first=0,last=strips.length-1;
    while(first<=last&&!frustum.intersectsBox(strips[first].box))first++;
    if(first>last){view.setDrawRange(start,0);return;}
    while(last>first&&!frustum.intersectsBox(strips[last].box))last--;
    const begin=strips[first].start;
    view.setDrawRange(begin,strips[last].end-begin);
  };
  mesh.onAfterRender=()=>view.setDrawRange(start,count);
}
export function terrainSectors(grid, material, reduction=null) {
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
    const mesh=new THREE.Mesh(view,material);
    group.add(mesh);
    const strips=Array.from({length:Math.ceil(cells/stripRows)},(_,i)=>({
      box:new THREE.Box3(),start:start+i*stripRows*cells*6,end:start+Math.min((i+1)*stripRows,cells)*6*cells
    }));
    installStripCull(mesh,strips);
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
      view.boundingSphere.center.set((x0+x1)/2,(high+low)/2,(z0+z1)/2);
      view.boundingSphere.radius=Math.hypot(x1-x0,high-low,z1-z0)/2+1;
    }
  }
  return {group, updateBounds};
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
    for(const {x,z,view,strips} of sectors){
      const start=cursor;
      for(let j=z;j<z+cells;j+=2){
        if(j%8===0)yield;
        const strip=strips[Math.floor((j-z)/stripRows)];
        if((j-z)%stripRows===0)strip.start=cursor;
        for(let i=x;i<x+cells;i+=2){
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
