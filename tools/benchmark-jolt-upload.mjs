// node tools/benchmark-jolt-upload.mjs
// Measure the upload alone. Both paths write the same native Jolt lists.
// Alternate the order of each pair so neither path always inherits cold data.
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import loadJolt from '../src/jolt-runtime.js';
import {uploadJoltMesh} from '../src/jolt-mesh-upload.js';

const J=await loadJolt();
function compare(side){
  const positions=[],faces=[];
  for(let z=0;z<=side;z++)for(let x=0;x<=side;x++)positions.push(x-30500,35+.1*Math.sin(x),z-43000);
  for(let z=0;z<side;z++)for(let x=0;x<side;x++){
    const i=z*(side+1)+x,j=i+side+1;
    faces.push(i,j,i+1,j,j+1,i+1);
  }
  const vertices=new Float32Array(positions),indices=new Uint32Array(faces);
  const tags=Uint32Array.from({length:indices.length/3},(_,i)=>i%8);
  const mesh=new J.MeshShapeSettings();
  const setters={},repeats=Math.ceil(32768/tags.length);
  function measure(api){
    const t0=performance.now();
    for(let i=0;i<repeats;i++){
      const stages=uploadJoltMesh(api,mesh,vertices,indices,tags);
      while(!stages.next().done){/* drain without a frame scheduler */}
    }
    const wallMs=(performance.now()-t0)/repeats;
    const last=mesh.mIndexedTriangles.at(tags.length-1);
    assert.equal(last.get_mIdx(2),indices.at(-1));
    assert.equal(last.mUserData,tags.at(-1));
    return {wallMs};
  }
  function stats(rows){
    function rank(k,q){return rows.map(r=>r[k]).sort((a,b)=>a-b)[Math.ceil(q*rows.length)-1];}
    return {medianWallMs:rank('wallMs',.5),p95WallMs:rank('wallMs',.95)};
  }
  try{
    const perField=[],packed=[];
    for(let i=0;i<6;i++){measure(setters);measure(J);}
    for(let i=0;i<31;i++){
      if(i%2){perField.push(measure(setters));packed.push(measure(J));}
      else{packed.push(measure(J));perField.push(measure(setters));}
    }
    return {vertices:vertices.length/3,triangles:tags.length,repeats,pairs:packed.length,perField:stats(perField),packed:stats(packed)};
  }finally{J.destroy(mesh);}
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,
  scope:'Reused Jolt lists, upload only. Excludes mesh creation, publication, collision solving and rendering.',
  sizes:[16,32,64].map(compare)},null,2));
