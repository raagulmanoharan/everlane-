import {Tree} from './vendor/ez-tree/tree.js';

// Native EZ Tree skeleton/meshing API: no DOM, materials, or flattened normals.
export function generateBotanical(options,detail='full'){
 const tree=new Tree();tree.options.copy(options);
 const full=tree.createGeometry();
 let height=.01;
 for(const g of Object.values(full))for(let i=1;i<g.attributes.position.array.length;i+=3)height=Math.max(height,g.attributes.position.array[i]);
 // Normalize both detail levels against the COMPLETE crown so their roots,
 // branches and surviving leaf placements remain exactly aligned.
 // Keep half the native sprays with the library's natural-size compensation.
 // The old third-of-leaves/1.15 scale kept only ~44% of projected leaf area.
 const unit=10/height,geometry=detail==='full'?full:tree.createGeometry({sectionStride:6,segmentFactor:.4,leafStride:2,leafScale:1.3});
 const pack=(g,bark=false)=>{
  const position=Float32Array.from(g.attributes.position.array,v=>v*unit);
  const normal=Int16Array.from(g.attributes.normal.array,n=>Math.round(Math.max(-1,Math.min(1,n))*32767));
  const uv=Float32Array.from(g.attributes.uv.array,(v,i)=>bark&&i%2?v/options.bark.textureScale.y:v);
  // Bounds travel with the worker result; the render thread must not rescan
  // every vertex twice when a completed tree is installed.
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<position.length;i++) {const axis=i%3;min[axis]=Math.min(min[axis],position[i]);max[axis]=Math.max(max[axis],position[i]);}
  if(!position.length){min.fill(0);max.fill(0);}
  const center=min.map((v,i)=>(v+max[i])*.5);let radiusSq=0;
  for(let i=0;i<position.length;i+=3)radiusSq=Math.max(radiusSq,(position[i]-center[0])**2+(position[i+1]-center[1])**2+(position[i+2]-center[2])**2);
  const radius=Math.sqrt(radiusSq)+.8;
  return {position,normal,uv,index:g.index.array.slice(),bounds:{min,max,center,radius}};
 };
 const leafCount=tree.skeleton.leaves.length;
 const packLevel=g=>({bark:pack(g.branches,true),foliage:pack(g.leaves),barkType:options.bark.type,leafType:options.leaves.type,barkScale:options.bark.textureScale,leafCount,height:10});
 // Both levels use the same seeded skeleton and normalization. Returning them
 // together avoids regenerating the complete crown for the lower-detail mesh.
 const result=detail==='both'?{full:packLevel(full),far:packLevel(geometry)}:packLevel(geometry);
 for(const g of new Set([...Object.values(full),...Object.values(geometry)]))g.dispose();
 for(const mesh of [tree.branchesMesh,tree.leavesMesh]){mesh.geometry.dispose();mesh.material.dispose();}
 return result;
}
