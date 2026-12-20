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

export function installPlantVisibility(mesh){
 const matrix=mesh.instanceMatrix,colour=mesh.instanceColor;
 const clip=new Matrix4(),origin=new Vector3(),eye=new Vector3();
 const saved=new Frustum(),current=new Frustum();
 if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
 const sphere=mesh.geometry.boundingSphere;
 // Bound off-centre meshes about the root, allowing for wind, snow and
 // contact with the car. The instance matrices are orthogonal TRS.
 const radius=(sphere.radius+sphere.center.length())*1.5+.15;
 let version=-1,visible=0,all=0;
 function partition(){
  const a=matrix.array,planes=saved.planes;
  let count=0;
  for(let i=0;i<all;i++){
   const j=i*16,x=a[j+12],y=a[j+13],z=a[j+14];
   const scale2=Math.max(a[j]**2+a[j+1]**2+a[j+2]**2,
    a[j+4]**2+a[j+5]**2+a[j+6]**2,a[j+8]**2+a[j+9]**2+a[j+10]**2);
   const margin=travel+radius*Math.sqrt(scale2)+turn*Math.sqrt((x-origin.x)**2+(y-origin.y)**2+(z-origin.z)**2);
   let k=0;
   for(;k<4;k++){
    const {normal:n,constant:c}=planes[k];
    if(x*n.x+y*n.y+z*n.z+c < -margin)break;
   }
   if(k!==4)continue;
   if(count!==i){
    exchange(a,i,count,16);
    if(colour)exchange(colour.array,i,count,3);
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
  if(version!==matrix.version){
   origin.copy(eye);saved.copy(current);
   visible=partition();
   if(visible!==all){
    markDirtyPrefix(matrix,all*16);
    if(colour)markDirtyPrefix(colour,all*3);
   }
   version=matrix.version;
  }else{
   // A perspective side plane passes through its eye. The change in signed
   // distance to any root is at most |delta eye| + |delta normal| * range.
   // Outside that guarantee draw the original pool immediately, with no
   // reorder or extra upload during free look, a lens change or a cut.
   if(origin.distanceToSquared(eye)>travel*travel)return;
   for(let k=0;k<4;k++)
    if(current.planes[k].normal.distanceToSquared(saved.planes[k].normal)>turn*turn)return;
  }
  mesh.count=visible;
 };
 mesh.onAfterRender=()=>{mesh.count=all;};
}
