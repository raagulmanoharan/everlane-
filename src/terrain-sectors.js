import * as THREE from 'three';

// One vertex grid and one index buffer per LOD, reused for the lifetime of
// the terrain pool. Reorder whole rows of cells once. Disjoint draw ranges
// let Three test each sector separately for the player and each mirror.
const divisions=4;
export function terrainSectors(grid, material) {
  const {widthSegments:n}=grid.parameters;
  if (n%divisions) throw Error('Terrain grid must divide evenly into sectors');
  const cells=n/divisions, src=grid.index.array, ordered=new src.constructor(src.length);
  const group=new THREE.Group(), sectors=[];
  group.geometry=grid;
  let cursor=0;
  for(let z=0;z<n;z+=cells)for(let x=0;x<n;x+=cells){
    const view=new THREE.BufferGeometry();
    for(const [name,attribute] of Object.entries(grid.attributes))view.setAttribute(name,attribute);
    view.setIndex(grid.index);
    const start=cursor;
    for(let row=z;row<z+cells;row++){
      const offset=(row*n+x)*6;
      ordered.set(src.subarray(offset,offset+cells*6),cursor);
      cursor+=cells*6;
    }
    view.setDrawRange(start,cursor-start);
    view.boundingSphere=new THREE.Sphere();
    const mesh=new THREE.Mesh(view,material);
    group.add(mesh);
    sectors.push({x,z,view});
  }
  src.set(ordered);
  // The views and their shared attributes always retire together.
  grid.addEventListener('dispose',()=>{for(const sector of sectors)sector.view.dispose();});
  function* updateBounds(){
    const p=grid.attributes.position;
    for(const {x,z,view} of sectors){
      let low=Infinity,high=-Infinity;
      for(let row=z;row<=z+cells;row++){
        if(row%16===0)yield;
        const offset=row*(n+1)+x;
        for(let i=offset;i<=offset+cells;i++){
          const y=p.getY(i);
          if(y<low)low=y;
          if(y>high)high=y;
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
