// A perspective eye and one opaque quad form a convex shadow volume.
// Reject only bounds entirely beyond one wall and inside all four sides.
// Do not close gaps between houses, shop doors or separate wall panels.
import {BackSide,Plane,Vector3} from 'three';

const blocks=new WeakMap();
// The walls come from Batch.quad. Its bottom edge runs right to left
// when viewed from the outside. Precompute the plane basis once per tile.
export function registerWalls(group,mesh,faces,ox,oz){
  const walls=[];
  for(const [ax,y,az,bx,top,bz] of faces){
    const width=Math.hypot(ax-bx,az-bz);
    if(width>.2&&top-y>.2)walls.push({
      x:ox+(ax+bx)*.5,y,z:oz+(az+bz)*.5,width,height:top-y,
      rightX:(ax-bx)/width,rightZ:(az-bz)/width
    });
  }
  if(!blocks.has(group))blocks.set(group,[]);
  blocks.get(group).push({mesh,walls,ox,oz});
}

const eyes=new WeakMap();
export function streetVisibility(camera){
  return eyes.get(camera);
}

export function streetOcclusion(){
  const eye=new Vector3(),planes=[],v=Array.from({length:4},()=>new Vector3());
  const center=new Vector3();
  let count=0,tests=0,culled=0;
  function wall({x,y,z,rightX,rightZ,width,height},near){
    if((x-eye.x)**2+(z-eye.z)**2>115**2)return;
    const distance=rightZ*(eye.x-x)-rightX*(eye.z-z);
    if(distance<near)return; // inward side, or too close to the near plane
    center.set(x,y+height*.5,z);
    const half=width*.5-.08;
    for(let i=0;i<4;i++){
      const t=i===1||i===2?half:-half;
      v[i].set(x+t*rightX,y+(i>=2?height-.08:.08),z+t*rightZ);
    }
    const cone=planes[count++]??=Array.from({length:5},()=>new Plane());
    cone[0].setComponents(-rightZ,0,rightX,rightZ*x-rightX*z);
    for(let i=0;i<4;i++){
      const p=cone[i+1].setFromCoplanarPoints(eye,v[i],v[(i+1)%4]);
      if(p.distanceToPoint(center)<0)p.negate();
    }
  }
  function update(camera,chunks){
    eyes.delete(camera);
    count=tests=culled=0;
    if(!chunks||!camera.isPerspectiveCamera||camera.isArrayCamera||camera.near>.3)return;
    const p=camera.projectionMatrix.elements;
    const near=.2+camera.near*Math.hypot(1,(1+Math.abs(p[8]))/p[0],(1+Math.abs(p[9]))/p[5]);
    if(!Number.isFinite(near))return;
    eye.setFromMatrixPosition(camera.matrixWorld);
    for(const {group} of chunks.values()){
      const batch=blocks.get(group);
      if(!batch||!group.visible||!group.parent?.visible||!group.parent.isScene)continue;
      for(const {mesh,walls,ox,oz} of batch){
        if(!mesh.visible||mesh.parent!==group||!camera.layers.test(mesh.layers))continue;
        if(mesh.position.lengthSq()!==0||mesh.quaternion.w!==1||
          mesh.scale.x!==1||mesh.scale.y!==1||mesh.scale.z!==1)continue;
        const m=mesh.material;
        if(!m.visible||m.transparent||!m.depthWrite||m.alphaTest||m.maskNode||
          m.wireframe||m.side===BackSide||m.clippingPlanes?.length||group.parent.overrideMaterial)continue;
        if(group.position.x!==ox||group.position.z!==oz||group.position.y!==0)continue;
        // Only the fixed, axis-aligned chunk transform is registered.
        if(group.quaternion.w!==1||group.scale.x!==1||group.scale.y!==1||group.scale.z!==1)continue;
        for(const face of walls)wall(face,near);
      }
    }
    if(count)eyes.set(camera,hidden);
  }
  function hidden(box,m){
    if(m[0]!==1||m[5]!==1||m[10]!==1||m[1]||m[2]||m[4]||m[6]||m[8]||m[9])return false;
    tests++;
    const x0=box.min.x+m[12],x1=box.max.x+m[12];
    const y0=box.min.y+m[13],y1=box.max.y+m[13];
    const z0=box.min.z+m[14],z1=box.max.z+m[14];
    for(let i=0;i<count;i++){
      const cone=planes[i];
      let k=0;
      for(;k<5;k++){
        const p=cone[k],n=p.normal;
        const min=n.x*(n.x<0?x1:x0)+n.y*(n.y<0?y1:y0)+n.z*(n.z<0?z1:z0)+p.constant;
        if(!(min>.12))break;
      }
      if(k===5){culled++;return true;}
    }
    return false;
  }
  return {update,get state(){return {walls:count,tests,culled};},clear(camera){eyes.delete(camera);}};
}
