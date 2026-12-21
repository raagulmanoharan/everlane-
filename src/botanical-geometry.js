import {simplifyTwigs} from './branch-rings.js';
import {Vector3,Quaternion} from 'three';
import {Tree} from './vendor/ez-tree/tree.js';
import {canopyExposure} from './canopy-exposure.js';

// Grow lateral branches out of the shaped leader. Bending a finished
// mesh instead would distort the sprays and separate branch junctions.
class WindTree extends Tree {
 generateChildBranches(count,level,sections){
   if(level!==1)return super.generateChildBranches(count,level,sections);
   const {dx,dz,sweep,crook}=this.habit,L=this.options.branch.length[0];
   const n=sections.length-1,phase=this.options.seed%19;
   const axis=new Vector3(),direction=new Vector3(),turn=new Quaternion(),frame=new Quaternion();
   for(let i=0;i<=n;i++){
     const s=sections[i],t=i/n;
     const kink=Math.sin(t*11+phase)-Math.sin(phase);
     const bend=L*sweep*t*(.55+.45*t),bow=L*crook*(Math.sin(t*Math.PI*1.55)*(.54+.46*t)+kink*.23);
     s.origin.x+=dx*bend-dz*bow;
     s.origin.z+=dz*bend+dx*bow;
     s.radius*=1+.22*Math.max(0,1-7*t)**2+.08*kink*Math.min(1,t*6);
   }
   // Tilt each intervening ring towards the new tangent, retaining its
   // original radial twist and leaving the root and terminal frames sealed.
   for(let i=1;i<n;i++){
     const s=sections[i];
     axis.set(0,1,0).applyEuler(s.orientation);
     direction.subVectors(sections[i+1].origin,sections[i-1].origin).normalize();
     turn.setFromUnitVectors(axis,direction);
     s.orientation.setFromQuaternion(frame.setFromEuler(s.orientation).premultiply(turn));
   }
   // EZ Tree enqueues the deciduous terminal shoot before the laterals.
   if(this.branchQueue.length)this.branchQueue[0].origin.copy(sections[n].origin);
   super.generateChildBranches(count,level,sections);
   if(this.options.type!=='evergreen')return;
   let stubs=0;
   this.snags=new Set();
   for(const b of this.branchQueue){
     axis.set(0,1,0).applyEuler(b.orientation);
     const h=b.origin.y/L,lee=dx*axis.x+dz*axis.z;
     const whorl=Math.sin(h*31+phase);
     // Short windward growth, coarse gaps between whorls and broken
     // lower stubs. Leave the terminal growth on the leader intact.
     const shelter=Math.min(.42,Math.max(-.52,lee*sweep*3.2));
     if(h<.76&&whorl+shelter*2<-.91){
       // Wind-snapped limbs begin at real rings below the live crown.
       // Reuse a few suppressed shoots instead of uploading extra wood.
       if(stubs<3){
         const t=(.16+.067*(phase%3)+stubs*.092)*n;
         const ring=Math.floor(t);
         b.origin.lerpVectors(sections[ring].origin,sections[ring+1].origin,t-ring);
         b.radius*=1.37;
         b.length=L*(.031+.023*stubs++);
       }else b.length*=.24;
       this.snags.add(b.origin.y);
     }else b.length*=Math.min(1.39,1.04+whorl*.18+shelter*.84);
   }
 }
 generateLeaves(sections){
   if(!this.snags?.has(sections[0].origin.y))super.generateLeaves(sections);
 }
}

// Native EZ Tree skeleton/meshing API: no DOM, materials, or flattened normals.
export function generateBotanical(options,detail='full',{webgpu=false}={}){
 const {habit,...growth}=options,tree=habit?new WindTree():new Tree();
 tree.habit=habit;
 tree.options.copy(growth);
 const full=tree.createGeometry();
 let height=.01;
 for(const g of Object.values(full))for(let i=1;i<g.attributes.position.array.length;i+=3)height=Math.max(height,g.attributes.position.array[i]);
 // Normalize both detail levels against the COMPLETE crown so their roots,
 // branches and surviving leaf placements remain exactly aligned.
 // In dense crowns, preserve projected leaf area (scale² / stride) while
 // sending one fewer spray per six to the distant mesh. Sparse crowns
 // retain the finer sampling, as do all trees close enough to drive under.
 // Phones keep a single native mesh per tree. EZ Tree's middle ring
 // sampling keeps the bent leader and forks, with the same projected
 // spray coverage as the existing reduced crown. UV sampling must agree.
 const dense=tree.skeleton.leaves.length>=700;
 const sectionStride=detail==='mobile'?3:6,segmentFactor=detail==='mobile'?.75:.4;
 const unit=10/height,geometry=detail==='full'?full:tree.createGeometry({
  sectionStride,segmentFactor,leafStride:detail==='understory'?6:dense?3:2,
  leafScale:detail==='understory'?2.25:dense?1.3*Math.sqrt(1.5):1.3
 });
 const exposure=canopyExposure(full.leaves);
 // Native ring UVs alternate 0/1; dividing those by textureScale stretched one
 // narrow bark strip over every section. Use actual branch arc length instead,
 // with matching values at surviving rings in the reduced mesh.
 function barkUVs(g){
  const uv=g.attributes.uv.array.slice(),far=g!==full.branches,stride=far?sectionStride:1,factor=far?segmentFactor:1;let vertex=0;
  const pitch=unit*(habit ? .59+(options.seed%31)*.009 : .85);
  const offset=habit?(options.seed%251)/251:0;
  for(const branch of tree.skeleton.branches){
   const sections=branch.sections,segments=Math.max(3,Math.round(branch.segmentCount*factor)),distance=new Float32Array(sections.length);
   for(let i=1;i<sections.length;i++)distance[i]=distance[i-1]+sections[i].origin.distanceTo(sections[i-1].origin);
   const sampled=[];for(let i=0;i<sections.length;i+=stride)sampled.push(i);if(sampled.at(-1)!==sections.length-1)sampled.push(sections.length-1);
   const o=sections[0].origin,phase=(o.x+o.y+o.z)*pitch+offset;
   for(const i of sampled)for(let j=0;j<=segments;j++)uv[(vertex++)*2+1]=phase+distance[i]*pitch;
  }
  return uv;
 }
 const pack=(g,bark=false)=>{
  // TypedArray.from with a callback materializes an intermediate list for
  // every mesh in the worker. Pack while collecting the final float bounds.
  const input=g.attributes.position.array,normals=g.attributes.normal.array;
  // Write the final vertex layout once in the worker. WebGPU packs both
  // normalized XYZ attributes into four lanes and needs a float canopy.
  const lanes=webgpu?4:3;
  const position=new Float32Array(input.length),normal=new Int16Array(normals.length/3*lanes);
  const uv=bark?barkUVs(g):g.attributes.uv.array.slice();
  // Bounds travel with the worker result; the render thread must not rescan
  // every vertex twice when a completed tree is installed.
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<input.length;i++){
   position[i]=input[i]*unit;
   normal[webgpu?i+Math.floor(i/3):i]=Math.round(Math.max(-1,Math.min(1,normals[i]))*32767);
   const axis=i%3;
   min[axis]=Math.min(min[axis],position[i]);
   max[axis]=Math.max(max[axis],position[i]);
  }
  if(!position.length){min.fill(0);max.fill(0);}
  const center=min.map((v,i)=>(v+max[i])*.5);let radiusSq=0;
  for(let i=0;i<position.length;i+=3)radiusSq=Math.max(radiusSq,(position[i]-center[0])**2+(position[i+1]-center[1])**2+(position[i+2]-center[2])**2);
  const radius=Math.sqrt(radiusSq)+.8;
  const canopy=bark?null:new (webgpu?Float32Array:Uint8Array)(position.length/3),snowNormal=bark?null:new Int8Array(normal.length);
  if(canopy){
   for(let i=0;i<canopy.length;i++){
    const sample=Math.round(exposure(g.attributes.position.getX(i),g.attributes.position.getY(i),g.attributes.position.getZ(i))*255);
    canopy[i]=webgpu?sample/255:sample;
   }
   // Rounded lighting normals describe the crown volume. Snow needs the real
   // leaf plane, including its underside, not that rounded outward direction.
   // EZ leaves are independent four-vertex sprays with a stable winding.
   for(let i=0;i<position.length;i+=12){
    const ax=position[i+3]-position[i],ay=position[i+4]-position[i+1],az=position[i+5]-position[i+2];
    const bx=position[i+6]-position[i],by=position[i+7]-position[i+1],bz=position[i+8]-position[i+2];
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,length=Math.hypot(nx,ny,nz)||1;
    for(let v=0;v<4;v++){
     const j=(i/3+v)*lanes;
     snowNormal[j]=Math.round(nx/length*127);snowNormal[j+1]=Math.round(ny/length*127);snowNormal[j+2]=Math.round(nz/length*127);
    }
   }
  }
  return {position,normal,uv,...(webgpu?{webgpu:true}:{}),...(canopy?{canopy,snowNormal}:{}),index:g.index.array.slice(),bounds:{min,max,center,radius}};
 };
 const leafCount=tree.skeleton.leaves.length;
 const packLevel=(g,branches=g.branches)=>({bark:pack(branches,true),foliage:pack(g.leaves),barkType:options.bark.type,leafType:options.leaves.type,barkScale:options.bark.textureScale,leafCount,height:10});
 // Both levels use the same seeded skeleton and normalization. Returning them
 // together avoids regenerating the complete crown for the lower-detail mesh.
 // Sub-metre shrubs keep every close leaf. Simplify the hidden twig skeleton,
 // and use compensated leaf sprays at distance. Trees retain near crowns.
 const result=detail==='understory'?{full:packLevel(full,geometry.branches),far:packLevel(geometry)}:detail==='both'?{full:packLevel(full),far:packLevel(geometry)}:packLevel(geometry);
 if(detail==='both'||detail==='full')simplifyTwigs(detail==='both'?result.full.bark:result.bark,tree.skeleton.branches,unit);
 for(const g of new Set([...Object.values(full),...Object.values(geometry)]))g.dispose();
 for(const mesh of [tree.branchesMesh,tree.leavesMesh]){mesh.geometry.dispose();mesh.material.dispose();}
 return result;
}
