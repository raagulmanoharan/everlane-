import {streetVisibility} from './street-occlusion.js';
import {Box3,BufferAttribute,Frustum,Matrix4,Vector3} from 'three';
import {markDirtyPrefix} from './upload-ranges.js';

// Keep the concatenated material draw and its exact triangle order. Most
// skyline tiles are behind the camera. Change only the index prefix when
// the set of potentially visible tiles changes. A turn in place, a mirror
// or a photo view can all select different tiles without a world rebuild.
export function indexCountyView(mesh,pieces,fadeEnd,pad,world){
 const geometry=mesh.geometry,n=geometry.attributes.position.count;
 if(n<1024||pieces.length<2)return 0;
 const index=new BufferAttribute(n<65535?new Uint16Array(n):new Uint32Array(n),1);
 const clip=new Matrix4(),frustum=new Frustum(),eye=new Vector3();
 // All three corners carry the same tile address. Skip proxies already
 // rejected by the coverage texture, retaining the fragment mask as well.
 const owners=geometry.attributes.proxyOwner?.array;
 const coverage=owners&&world?.nearCoverage;
 let version=-1;
 let offset=0;
 const origin=new Vector3();
 const tiles=[];
 for(const {data,x,z} of pieces){
  const count=data.positions.length/3;
  // Long road faces and dense street fronts often wrap around the eye.
  // Keep small original pieces intact. For large ones use the tight
  // local bounds recorded during tile construction.
  if(data.ranges){
   for(const {min,max,length} of data.ranges){
    const box=new Box3(new Vector3().fromArray(min),new Vector3().fromArray(max));
    box.translate(new Vector3(x,0,z)).expandByScalar(pad+.05);
    tiles.push({box,first:offset,end:offset+length,visible:true});
    offset+=length;
   }
  }else{
   const box=new Box3(new Vector3().fromArray(data.min),new Vector3().fromArray(data.max));
   box.translate(new Vector3(x,0,z)).expandByScalar(pad+.05);
   tiles.push({box,first:offset,end:offset+count,visible:true});
   offset+=count;
  }
 }
 for(let i=0;i<n;i++)index.array[i]=i;
 geometry.setIndex(index);
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
  frustum.setFromProjectionMatrix(clip,camera.coordinateSystem,camera.reversedDepth);
  // County roots translate without rotation or scale. The material already
  // discards every fragment at and beyond fadeEnd in world space.
  eye.setFromMatrixPosition(camera.matrixWorld).sub(origin.setFromMatrixPosition(mesh.matrixWorld));
  let dirty=coverage&&version!==coverage.version;
  if(coverage)version=coverage.version;
  const occluded=streetVisibility(camera);
  for(const tile of tiles){
   const visible=camera.isArrayCamera||frustum.intersectsBox(tile.box)&&tile.box.distanceToPoint(eye)<=fadeEnd+1&&!occluded?.(tile.box,mesh.matrixWorld.elements);
   if(visible!==tile.visible){tile.visible=visible;dirty=true;}
  }
  if(!dirty)return;
  let count=0;
  for(const tile of tiles)if(tile.visible){
   if(!coverage){
    for(let i=tile.first;i<tile.end;i++)index.array[count++]=i;
    continue;
   }
   const {nearCoverageOrigin:base,nearCoverageData:mask,gridSize:size}=world;
   for(let i=tile.first;i<tile.end;i+=3){
    const x=owners[i*2]-base.x,z=owners[i*2+1]-base.y;
    if(x>=0&&z>=0&&x<size&&z<size&&mask[(z*size+x)*4]>127)continue;
    index.array[count++]=i;index.array[count++]=i+1;index.array[count++]=i+2;
   }
  }
  markDirtyPrefix(index,count);
  geometry.setDrawRange(0,count);
 };
 return index.array.byteLength;
}
