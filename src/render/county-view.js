import {Box3,BufferAttribute,Frustum,Matrix4,Vector3} from 'three';
import {markDirtyPrefix} from './upload-ranges.js';

// Keep the concatenated material draw and its exact triangle order. Most
// skyline tiles are behind the camera. Change only the index prefix when
// the set of potentially visible tiles changes. A turn in place, a mirror
// or a photo view can all select different tiles without a world rebuild.
export function indexCountyView(mesh,pieces,fadeEnd,pad){
 const geometry=mesh.geometry,n=geometry.attributes.position.count;
 if(n<4096||pieces.length<3)return 0;
 const index=new BufferAttribute(n<65535?new Uint16Array(n):new Uint32Array(n),1);
 const clip=new Matrix4(),frustum=new Frustum(),eye=new Vector3();
 let offset=0;
 const origin=new Vector3();
 const tiles=pieces.map(({data,x,z})=>{
  const first=offset;
  offset+=data.positions.length/3;
  const box=new Box3(new Vector3().fromArray(data.min),new Vector3().fromArray(data.max));
  box.translate(new Vector3(x,0,z)).expandByScalar(pad+.05);
  return {box,first,end:offset,visible:true};
 });
 for(let i=0;i<n;i++)index.array[i]=i;
 geometry.setIndex(index);
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
  frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
  // County roots translate without rotation or scale. The material already
  // discards every fragment at and beyond fadeEnd in world space.
  eye.setFromMatrixPosition(camera.matrixWorld).sub(origin.setFromMatrixPosition(mesh.matrixWorld));
  let dirty=false;
  for(const tile of tiles){
   const visible=camera.isArrayCamera||frustum.intersectsBox(tile.box)&&tile.box.distanceToPoint(eye)<=fadeEnd+1;
   if(visible!==tile.visible){tile.visible=visible;dirty=true;}
  }
  if(!dirty)return;
  let count=0;
  for(const tile of tiles)if(tile.visible){
   for(let i=tile.first;i<tile.end;i++)index.array[count++]=i;
  }
  markDirtyPrefix(index,count);
  geometry.setDrawRange(0,count);
 };
 return index.array.byteLength;
}
