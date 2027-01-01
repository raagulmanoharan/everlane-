import {Frustum,Matrix4,Vector3} from 'three';
import {markDirtyPrefix} from './upload-ranges.js';

// World-space, non-shadow-casting groundcover pools only. The renderer
// normally submits every blade on all sides of the camera because these
// batches surround the viewer. Put the guarded visible set first
// when a new set of roots is uploaded, retaining *all* roots for turns.
const travel=2.5,turn=.12;
function exchange(a,i,j,size){
 for(let k=0;k<size;k++){
  const x=a[i*size+k];a[i*size+k]=a[j*size+k];a[j*size+k]=x;
 }
}

export function installPlantVisibility(mesh,{partial=false,viewer=null,range=Infinity,guard=travel}={}){
 const matrix=mesh.instanceMatrix,colour=mesh.instanceColor;
 const clip=new Matrix4(),origin=new Vector3(),eye=new Vector3();
 const saved=new Frustum(),current=new Frustum();
 if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
 const sphere=mesh.geometry.boundingSphere;
 // Bound off-centre meshes about the root, allowing for wind, snow and
 // contact with the car. The instance matrices are orthogonal TRS.
 const limit2=(range+guard+.04)**2;
 const anchor=new Vector3();
 const radius=(sphere.radius+sphere.center.length())*1.5+.15;
 // Sparse writers compare stable slots across streaming updates. Remember
 // only the swaps, so an unchanged pool needs no copy or GPU update.
 const swaps=partial?new Uint32Array(matrix.count*2):null;
 let version=-1,visible=0,all=0,packed=-1,used=0;
 function swap(i,j){
  exchange(matrix.array,i,j,16);
  if(colour)exchange(colour.array,i,j,3);
 }
 function dirty(count){
  markDirtyPrefix(matrix,count*16);
  if(colour)markDirtyPrefix(colour,count*3);
 }
 function restoreSlots(){
  if(!used)return;
  while(used){used-=2;swap(swaps[used],swaps[used+1]);}
  dirty(mesh.count);
 }
 function partition(){
  const a=matrix.array,planes=saved.planes;
  if(viewer)anchor.copy(viewer.value);
  let count=0;
  for(let i=0;i<all;i++){
   const j=i*16,x=a[j+12],y=a[j+13],z=a[j+14];
   // The grass shader rejects entire plants by horizontal root distance.
   // Reserve roots remain resident for the next upload or a camera change.
   if(viewer&&(x-anchor.x)**2+(z-anchor.z)**2>limit2)continue;
   const scale2=Math.max(a[j]**2+a[j+1]**2+a[j+2]**2,
    a[j+4]**2+a[j+5]**2+a[j+6]**2,a[j+8]**2+a[j+9]**2+a[j+10]**2);
   const margin=guard+radius*Math.sqrt(scale2)+turn*Math.sqrt((x-origin.x)**2+(y-origin.y)**2+(z-origin.z)**2);
   let k=0;
   for(;k<4;k++){
    const {normal:n,constant:c}=planes[k];
    if(x*n.x+y*n.y+z*n.z+c < -margin)break;
   }
   if(k!==4)continue;
   if(count!==i){
    if(swaps){swaps[used++]=i;swaps[used++]=count;}
    swap(i,count);
   }
   count++;
  }
  return count;
 }
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{
  all=mesh.count;
  if(!camera.isPerspectiveCamera||camera.isArrayCamera||mesh.castShadow||all<12)return;
  eye.setFromMatrixPosition(camera.matrixWorld);
  current.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  // A static pool can survive hundreds of metres of driving with no
  // uploads. Its old partition then falls back to the entire reserve.
  // Refit after translation only, never in response to a head turn.
  const moved=partial&&origin.distanceToSquared(eye)>guard*guard;
  if(moved||version!==matrix.version||packed!==all){
   if(moved)restoreSlots();
   origin.copy(eye);saved.copy(current);
   packed=all;visible=partition();
   if(visible!==all)dirty(all);
   version=matrix.version;
  }else{
   // A perspective side plane passes through its eye. The change in signed
   // distance to any root is at most |delta eye| + |delta normal| * range.
   // Outside that guarantee draw the original pool immediately, with no
   // reorder or extra upload during free look, a lens change or a cut.
   if(viewer&&anchor.distanceToSquared(viewer.value)>guard*guard)return;
   if(origin.distanceToSquared(eye)>guard*guard)return;
   for(let k=0;k<4;k++)
    if(current.planes[k].normal.distanceToSquared(saved.planes[k].normal)>turn*turn)return;
  }
  mesh.count=visible;
 };
 mesh.onAfterRender=()=>{mesh.count=all;};
 if(partial)return restoreSlots;
}
