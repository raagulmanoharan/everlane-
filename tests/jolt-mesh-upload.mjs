import assert from 'node:assert/strict';
import loadJolt from '../src/jolt-runtime.js';
import {uploadJoltMesh} from '../src/jolt-mesh-upload.js';

const J=await loadJolt();
const n=45,positions=[],triangles=[];
for(let z=0;z<=n;z++)for(let x=0;x<=n;x++)positions.push(-30400+x,32+Math.sin(x)*.25,-43100+z);
for(let z=0;z<n;z++)for(let x=0;x<n;x++){
  const i=z*(n+1)+x,j=i+n+1;
  triangles.push(i,j,i+1,j,j+1,i+1);
}
const verts=new Float32Array(positions),indices=new Uint32Array(triangles);
const contacts=Uint32Array.from({length:indices.length/3},(_,i)=>i%15);

function check(api,fast,tags){
  const mesh=new J.MeshShapeSettings();
  try{
    const slices=[...uploadJoltMesh(api,mesh,verts,indices,tags)].length;
    if(fast)assert.equal(slices,Math.ceil(indices.length/3072));
    else assert(slices>8);
    const v=mesh.mTriangleVertices,t=mesh.mIndexedTriangles;
    for(let i=0;i<verts.length;i+=3){
      const p=v.at(i/3);
      assert.equal(p.x,verts[i]);assert.equal(p.y,verts[i+1]);assert.equal(p.z,verts[i+2]);
    }
    for(let i=0;i<t.size();i++){
      const tri=t.at(i);
      for(let j=0;j<3;j++)assert.equal(tri.get_mIdx(j),indices[i*3+j]);
      assert.equal(tri.mMaterialIndex,0);
      assert.equal(tri.mUserData,tags?.[i]||0);
    }
    assert.throws(()=>uploadJoltMesh(api,mesh,verts,indices.subarray(1)).next(),RangeError);
  }finally{J.destroy(mesh);}
}
check(J,true,contacts);
check(J,true,null);
check({},false,contacts);
check({getPointer:()=>0,HEAPF32:J.HEAPF32,HEAPU32:J.HEAPU32},false,contacts);
console.log('Jolt road mesh coordinates, triangle winding, material indices and surface tags match across streamed slices and both fallback paths.');
